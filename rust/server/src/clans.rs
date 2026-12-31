//! Clanes, primer bloque (port parcial de `services/clans.js`): listar, ver, crear, unirse y salir.
//! Orden de candados: perfil → clan → miembro.
use crate::{league::CYCLE_DAYS, profile::CreateError as Error};
use bibliocode_server_lib::{errors::HttpError, text::{like_escape, name_key}, time::cycle_of};
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

const MAX_MEMBERS: i32 = 50;

pub struct NewClan { pub name: String, pub description: String, pub emoji: String, pub color: String }

fn fail(status: u16, code: &str, message: &str) -> Error { Error::Http(HttpError::new(status, code, message)) }

// Las reglas duras las garantiza la base de datos; aquí solo se traducen a mensajes claros.
fn map_db(e: Error) -> Error {
    let constraint = match &e {
        Error::Db(sqlx::Error::Database(db)) => db.constraint().map(String::from),
        _ => None,
    };
    match constraint.as_deref() {
        Some("clans_name_key") => fail(409, "clan_name_taken", "Ya existe un clan con ese nombre."),
        Some("clan_members_pkey") => fail(409, "already_in_clan", "Ya estás en un clan. Sal de él para continuar."),
        Some("clans_max_members") => fail(409, "clan_full", "El clan está lleno."),
        _ => e,
    }
}

// Reintenta hasta 3 veces ante interbloqueos o fallos de serialización.
macro_rules! retry {
    ($op:expr) => {{
        let mut attempt = 0;
        loop {
            match $op {
                Err(Error::Db(sqlx::Error::Database(e))) if attempt < 3 && matches!(e.code().as_deref(), Some("40001" | "40P01")) => {
                    tokio::time::sleep(std::time::Duration::from_millis(15 << attempt)).await;
                    attempt += 1;
                }
                other => break other.map_err(map_db),
            }
        }
    }};
}

async fn current_cycle(pool: &PgPool) -> sqlx::Result<i64> {
    let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint").fetch_one(pool).await?;
    Ok(cycle_of(now, CYCLE_DAYS))
}

async fn lock_profile(c: &mut PgConnection, user: Uuid) -> Result<(), Error> {
    let found: Option<Uuid> = sqlx::query_scalar("SELECT user_id FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE")
        .bind(user).fetch_optional(&mut *c).await?;
    found.map(|_| ()).ok_or_else(|| fail(403, "profile_required", "Primero crea tu perfil."))
}

async fn in_clan(c: &mut PgConnection, user: Uuid) -> sqlx::Result<bool> {
    let found: Option<i32> = sqlx::query_scalar("SELECT 1 FROM clan_members WHERE user_id = $1").bind(user).fetch_optional(c).await?;
    Ok(found.is_some())
}

pub async fn mine_id(pool: &PgPool, user: Uuid) -> sqlx::Result<Option<Uuid>> {
    sqlx::query_scalar("SELECT clan_id FROM clan_members WHERE user_id = $1").bind(user).fetch_optional(pool).await
}

async fn create_once(pool: &PgPool, user: Uuid, n: &NewClan) -> Result<Value, Error> {
    let cur = current_cycle(pool).await?;
    let mut tx = pool.begin().await?;
    lock_profile(&mut tx, user).await?;
    if in_clan(&mut tx, user).await? { return Err(fail(409, "already_in_clan", "Ya estás en un clan. Sal de él para crear otro.")); }
    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO clans (name, name_key, description, emoji, color, leader_id, cycle_id) VALUES ($1, $2, $3, $4, $5, $6, $7::int) RETURNING id")
        .bind(&n.name).bind(name_key(&n.name)).bind(&n.description).bind(&n.emoji).bind(&n.color).bind(user).bind(cur)
        .fetch_one(&mut *tx).await?;
    sqlx::query("INSERT INTO clan_members (user_id, clan_id, cycle_id) VALUES ($1, $2, $3::int)")
        .bind(user).bind(id).bind(cur).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(json!({ "id": id.to_string() }))
}

pub async fn create(pool: &PgPool, user: Uuid, n: &NewClan) -> Result<Value, Error> {
    retry!(create_once(pool, user, n).await)
}

async fn join_once(pool: &PgPool, user: Uuid, clan: Uuid) -> Result<(), Error> {
    let mut tx = pool.begin().await?;
    lock_profile(&mut tx, user).await?;
    if in_clan(&mut tx, user).await? { return Err(fail(409, "already_in_clan", "Ya estás en un clan. Sal de él para unirte a otro.")); }
    let found: Option<(i32, Uuid)> = sqlx::query_as("SELECT member_count::int, leader_id FROM clans WHERE id = $1 FOR NO KEY UPDATE")
        .bind(clan).fetch_optional(&mut *tx).await?;
    let Some((members, leader)) = found else { return Err(fail(404, "not_found", "Ese clan ya no existe.")) };
    if members >= MAX_MEMBERS { return Err(fail(409, "clan_full", "El clan está lleno (50/50).")); }
    let blocked: Option<i32> = sqlx::query_scalar(
        "SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1")
        .bind(user).bind(leader).fetch_optional(&mut *tx).await?;
    if blocked.is_some() { return Err(fail(403, "blocked", "No puedes unirte a este clan.")); }
    sqlx::query("INSERT INTO clan_members (user_id, clan_id) VALUES ($1, $2)").bind(user).bind(clan).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(())
}

pub async fn join(pool: &PgPool, user: Uuid, clan: Uuid) -> Result<(), Error> {
    retry!(join_once(pool, user, clan).await)
}

// Sale del clan; si es el fundador, el clan se disuelve para todos.
async fn leave_once(pool: &PgPool, user: Uuid) -> Result<Value, Error> {
    let none = json!({ "dissolved": false, "clanId": null });
    let mut tx = pool.begin().await?;
    lock_profile(&mut tx, user).await?;
    let Some(clan) = sqlx::query_scalar::<_, Uuid>("SELECT clan_id FROM clan_members WHERE user_id = $1")
        .bind(user).fetch_optional(&mut *tx).await? else { return Ok(none) };
    let found: Option<(Uuid, i32)> = sqlx::query_as("SELECT leader_id, cycle_id::int FROM clans WHERE id = $1 FOR NO KEY UPDATE")
        .bind(clan).fetch_optional(&mut *tx).await?;
    let Some((leader, clan_cycle)) = found else { return Ok(none) };
    let member: Option<(i32, i32)> = sqlx::query_as("SELECT cycle_id::int, cycle_xp::int FROM clan_members WHERE user_id = $1 AND clan_id = $2 FOR UPDATE")
        .bind(user).bind(clan).fetch_optional(&mut *tx).await?;
    let Some((cycle, xp)) = member else { return Ok(none) };
    let dissolved = leader == user;
    if dissolved {
        sqlx::query("DELETE FROM clans WHERE id = $1").bind(clan).execute(&mut *tx).await?;
    } else {
        sqlx::query("DELETE FROM clan_members WHERE user_id = $1").bind(user).execute(&mut *tx).await?;
        if cycle == clan_cycle {
            sqlx::query("UPDATE clans SET cycle_xp = GREATEST(0, cycle_xp - $2) WHERE id = $1").bind(clan).bind(xp).execute(&mut *tx).await?;
        }
    }
    tx.commit().await?;
    Ok(json!({ "dissolved": dissolved, "clanId": clan.to_string() }))
}

pub async fn leave(pool: &PgPool, user: Uuid) -> Result<Value, Error> {
    retry!(leave_once(pool, user).await)
}

// $1 ciclo, $2 máximo de miembros, $3 clan de quien mira.
const CARD: &str = "jsonb_build_object(
    'id', cl.id, 'name', cl.name, 'emoji', cl.emoji, 'color', cl.color, 'desc', cl.description,
    'n', cl.member_count, 'full', cl.member_count >= $2::int,
    'xp', CASE WHEN cl.cycle_id = $1::int THEN cl.cycle_xp ELSE 0 END,
    'created', (extract(epoch FROM cl.created_at) * 1000)::bigint,
    'mine', COALESCE(cl.id = $3::uuid, false))";

fn parse(s: String) -> Value { serde_json::from_str(&s).unwrap_or(Value::Null) }

/// Primero los clanes con EXP en este ciclo; después el resto, por tamaño.
pub async fn list(pool: &PgPool, viewer: Uuid, q: &str, open: bool, offset: i64, limit: i64) -> sqlx::Result<Value> {
    let (offset, limit) = (offset.clamp(0, 2000), limit.clamp(1, 60));
    let cur = current_cycle(pool).await?;
    let mine = mine_id(pool, viewer).await?;
    let key = name_key(q);
    let len = key.chars().count();
    // Con 2 letras, solo prefijo (el índice trigram necesita 3).
    let like = (len >= 2).then(|| format!("{}{}%", if len >= 3 { "%" } else { "" }, like_escape(&key)));
    const WHERE: &str = "($4::text IS NULL OR cl.name_key LIKE $4) AND (NOT $5::boolean OR cl.member_count < $2::int)";

    let first = format!("SELECT {CARD}::text FROM clans cl WHERE cl.cycle_id = $1::int AND {WHERE} ORDER BY cl.cycle_xp DESC, cl.id OFFSET $6 LIMIT $7");
    let mut rows: Vec<String> = sqlx::query_scalar(&first)
        .bind(cur).bind(MAX_MEMBERS).bind(mine).bind(&like).bind(open).bind(offset).bind(limit)
        .fetch_all(pool).await?;
    let found = rows.len() as i64;
    if found < limit {
        let mut ranked = offset + found;
        if found == 0 && offset > 0 {
            ranked = sqlx::query_scalar(
                "SELECT count(*) FROM clans cl WHERE cl.cycle_id = $1::int AND ($2::text IS NULL OR cl.name_key LIKE $2) AND (NOT $3::boolean OR cl.member_count < $4::int)")
                .bind(cur).bind(&like).bind(open).bind(MAX_MEMBERS).fetch_one(pool).await?;
        }
        let rest = format!("SELECT {CARD}::text FROM clans cl WHERE cl.cycle_id <> $1::int AND {WHERE} ORDER BY cl.member_count DESC, cl.created_at, cl.id OFFSET $6 LIMIT $7");
        let more: Vec<String> = sqlx::query_scalar(&rest)
            .bind(cur).bind(MAX_MEMBERS).bind(mine).bind(&like).bind(open).bind((offset - ranked).max(0)).bind(limit - found)
            .fetch_all(pool).await?;
        rows.extend(more);
    }
    let has_more = rows.len() as i64 == limit;
    Ok(json!({ "clans": rows.into_iter().map(parse).collect::<Vec<_>>(), "hasMore": has_more }))
}

pub async fn detail(pool: &PgPool, viewer: Uuid, clan: Uuid) -> sqlx::Result<Option<Value>> {
    let cur = current_cycle(pool).await?;
    let mine = mine_id(pool, viewer).await?;
    let sql = format!("SELECT ({CARD} || jsonb_build_object(
        'leader', cl.leader_id,
        'leaderName', (SELECT display_name FROM profiles WHERE user_id = cl.leader_id),
        'members', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'id', p.user_id, 'name', p.display_name, 'username', p.username, 'country', trim(p.country), 'avatar', p.avatar,
                'xp', CASE WHEN m.cycle_id = $1::int THEN m.cycle_xp ELSE 0 END,
                'leader', p.user_id = cl.leader_id,
                'role', CASE WHEN p.user_id = cl.leader_id THEN 'leader' ELSE m.role END,
                'me', p.user_id = $5)
              ORDER BY CASE WHEN m.cycle_id = $1::int THEN m.cycle_xp ELSE 0 END DESC, m.joined_at, m.user_id), '[]'::jsonb)
            FROM clan_members m JOIN profiles p ON p.user_id = m.user_id WHERE m.clan_id = cl.id),
        'viewerRole', (SELECT CASE WHEN cl.leader_id = $5 THEN 'leader' ELSE m.role END FROM clan_members m WHERE m.user_id = $5 AND m.clan_id = cl.id)
      ))::text FROM clans cl WHERE cl.id = $4");
    let row: Option<String> = sqlx::query_scalar(&sql)
        .bind(cur).bind(MAX_MEMBERS).bind(mine).bind(clan).bind(viewer)
        .fetch_optional(pool).await?;
    Ok(row.map(parse))
}
