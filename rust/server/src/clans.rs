//! Clanes (port de `services/clans.js`): listar, ver, crear, unirse, salir, invitaciones, roles y expulsiones.
//! Orden de candados: perfil → clan → miembro.
use crate::{league::CYCLE_DAYS, profile::CreateError as Error};
use bibliocode_server_lib::{
    errors::HttpError,
    text::{like_escape, name_key},
    time::cycle_of,
};
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

const MAX_MEMBERS: i32 = 50;

pub struct NewClan {
    pub name: String,
    pub description: String,
    pub emoji: String,
    pub color: String,
}

fn fail(status: u16, code: &str, message: &str) -> Error {
    Error::Http(HttpError::new(status, code, message))
}

// Las reglas duras las garantiza la base de datos; aquí solo se traducen a mensajes claros.
fn map_db(e: Error) -> Error {
    let constraint = match &e {
        Error::Db(sqlx::Error::Database(db)) => db.constraint().map(String::from),
        _ => None,
    };
    match constraint.as_deref() {
        Some("clans_name_key") => fail(409, "clan_name_taken", "Ya existe un clan con ese nombre."),
        Some("clan_members_pkey") => fail(
            409,
            "already_in_clan",
            "Ya estás en un clan. Sal de él para continuar.",
        ),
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
                Err(Error::Db(sqlx::Error::Database(e)))
                    if attempt < 3 && matches!(e.code().as_deref(), Some("40001" | "40P01")) =>
                {
                    tokio::time::sleep(std::time::Duration::from_millis(15 << attempt)).await;
                    attempt += 1;
                }
                other => break other.map_err(map_db),
            }
        }
    }};
}

async fn current_cycle(pool: &PgPool) -> sqlx::Result<i64> {
    let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint")
        .fetch_one(pool)
        .await?;
    Ok(cycle_of(now, CYCLE_DAYS))
}

async fn lock_profile(c: &mut PgConnection, user: Uuid) -> Result<(), Error> {
    let found: Option<Uuid> =
        sqlx::query_scalar("SELECT user_id FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE")
            .bind(user)
            .fetch_optional(&mut *c)
            .await?;
    found
        .map(|_| ())
        .ok_or_else(|| fail(403, "profile_required", "Primero crea tu perfil."))
}

async fn in_clan(c: &mut PgConnection, user: Uuid) -> sqlx::Result<bool> {
    let found: Option<i32> = sqlx::query_scalar("SELECT 1 FROM clan_members WHERE user_id = $1")
        .bind(user)
        .fetch_optional(c)
        .await?;
    Ok(found.is_some())
}

pub async fn mine_id(pool: &PgPool, user: Uuid) -> sqlx::Result<Option<Uuid>> {
    sqlx::query_scalar("SELECT clan_id FROM clan_members WHERE user_id = $1")
        .bind(user)
        .fetch_optional(pool)
        .await
}

async fn create_once(pool: &PgPool, user: Uuid, n: &NewClan) -> Result<Value, Error> {
    let cur = current_cycle(pool).await?;
    let mut tx = pool.begin().await?;
    lock_profile(&mut tx, user).await?;
    if in_clan(&mut tx, user).await? {
        return Err(fail(
            409,
            "already_in_clan",
            "Ya estás en un clan. Sal de él para crear otro.",
        ));
    }
    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO clans (name, name_key, description, emoji, color, leader_id, cycle_id) VALUES ($1, $2, $3, $4, $5, $6, $7::int) RETURNING id")
        .bind(&n.name).bind(name_key(&n.name)).bind(&n.description).bind(&n.emoji).bind(&n.color).bind(user).bind(cur)
        .fetch_one(&mut *tx).await?;
    sqlx::query("INSERT INTO clan_members (user_id, clan_id, cycle_id) VALUES ($1, $2, $3::int)")
        .bind(user)
        .bind(id)
        .bind(cur)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(json!({ "id": id.to_string() }))
}

pub async fn create(pool: &PgPool, user: Uuid, n: &NewClan) -> Result<Value, Error> {
    retry!(create_once(pool, user, n).await)
}

// La usan «unirse» y «aceptar invitación», dentro de una transacción con el perfil ya bloqueado.
async fn join_tx(tx: &mut PgConnection, user: Uuid, clan: Uuid) -> Result<(), Error> {
    if in_clan(&mut *tx, user).await? {
        return Err(fail(
            409,
            "already_in_clan",
            "Ya estás en un clan. Sal de él para unirte a otro.",
        ));
    }
    let found: Option<(i32, Uuid)> = sqlx::query_as(
        "SELECT member_count::int, leader_id FROM clans WHERE id = $1 FOR NO KEY UPDATE",
    )
    .bind(clan)
    .fetch_optional(&mut *tx)
    .await?;
    let Some((members, leader)) = found else {
        return Err(fail(404, "not_found", "Ese clan ya no existe."));
    };
    if members >= MAX_MEMBERS {
        return Err(fail(409, "clan_full", "El clan está lleno (50/50)."));
    }
    let blocked: Option<i32> = sqlx::query_scalar(
        "SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1")
        .bind(user).bind(leader).fetch_optional(&mut *tx).await?;
    if blocked.is_some() {
        return Err(fail(403, "blocked", "No puedes unirte a este clan."));
    }
    sqlx::query("INSERT INTO clan_members (user_id, clan_id) VALUES ($1, $2)")
        .bind(user)
        .bind(clan)
        .execute(&mut *tx)
        .await?;
    Ok(())
}

async fn join_once(pool: &PgPool, user: Uuid, clan: Uuid) -> Result<(), Error> {
    let mut tx = pool.begin().await?;
    lock_profile(&mut tx, user).await?;
    join_tx(&mut tx, user, clan).await?;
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
    let Some(clan) =
        sqlx::query_scalar::<_, Uuid>("SELECT clan_id FROM clan_members WHERE user_id = $1")
            .bind(user)
            .fetch_optional(&mut *tx)
            .await?
    else {
        return Ok(none);
    };
    let found: Option<(Uuid, i32)> = sqlx::query_as(
        "SELECT leader_id, cycle_id::int FROM clans WHERE id = $1 FOR NO KEY UPDATE",
    )
    .bind(clan)
    .fetch_optional(&mut *tx)
    .await?;
    let Some((leader, clan_cycle)) = found else {
        return Ok(none);
    };
    let member: Option<(i32, i32)> = sqlx::query_as("SELECT cycle_id::int, cycle_xp::int FROM clan_members WHERE user_id = $1 AND clan_id = $2 FOR UPDATE")
        .bind(user).bind(clan).fetch_optional(&mut *tx).await?;
    let Some((cycle, xp)) = member else {
        return Ok(none);
    };
    let dissolved = leader == user;
    if dissolved {
        sqlx::query("DELETE FROM clans WHERE id = $1")
            .bind(clan)
            .execute(&mut *tx)
            .await?;
    } else {
        sqlx::query("DELETE FROM clan_members WHERE user_id = $1")
            .bind(user)
            .execute(&mut *tx)
            .await?;
        if cycle == clan_cycle {
            sqlx::query("UPDATE clans SET cycle_xp = GREATEST(0, cycle_xp - $2) WHERE id = $1")
                .bind(clan)
                .bind(xp)
                .execute(&mut *tx)
                .await?;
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

fn parse(s: String) -> Value {
    serde_json::from_str(&s).unwrap_or(Value::Null)
}

/// Primero los clanes con EXP en este ciclo; después el resto, por tamaño.
pub async fn list(
    pool: &PgPool,
    viewer: Uuid,
    q: &str,
    open: bool,
    offset: i64,
    limit: i64,
) -> sqlx::Result<Value> {
    let (offset, limit) = (offset.clamp(0, 2000), limit.clamp(1, 60));
    let cur = current_cycle(pool).await?;
    let mine = mine_id(pool, viewer).await?;
    let key = name_key(q);
    let len = key.chars().count();
    // Con 2 letras, solo prefijo (el índice trigram necesita 3).
    let like =
        (len >= 2).then(|| format!("{}{}%", if len >= 3 { "%" } else { "" }, like_escape(&key)));
    const WHERE: &str = "($4::text IS NULL OR cl.name_key LIKE $4) AND (NOT $5::boolean OR cl.member_count < $2::int)";

    let first = format!("SELECT {CARD}::text FROM clans cl WHERE cl.cycle_id = $1::int AND {WHERE} ORDER BY cl.cycle_xp DESC, cl.id OFFSET $6 LIMIT $7");
    let mut rows: Vec<String> = sqlx::query_scalar(&first)
        .bind(cur)
        .bind(MAX_MEMBERS)
        .bind(mine)
        .bind(&like)
        .bind(open)
        .bind(offset)
        .bind(limit)
        .fetch_all(pool)
        .await?;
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
            .bind(cur)
            .bind(MAX_MEMBERS)
            .bind(mine)
            .bind(&like)
            .bind(open)
            .bind((offset - ranked).max(0))
            .bind(limit - found)
            .fetch_all(pool)
            .await?;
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
        .bind(cur)
        .bind(MAX_MEMBERS)
        .bind(mine)
        .bind(clan)
        .bind(viewer)
        .fetch_optional(pool)
        .await?;
    Ok(row.map(parse))
}

const INVITES_PER_DAY: i64 = 20;
const MAX_PENDING: i64 = 30;
const BLOCKED: &str = "SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1";

// Bloquea el clan que fundó `leader`.
async fn own_clan(
    c: &mut PgConnection,
    leader: Uuid,
    message: &str,
) -> Result<(Uuid, i32, i32), Error> {
    let found: Option<(Uuid, i32, i32)> = sqlx::query_as("SELECT id, member_count::int, cycle_id::int FROM clans WHERE leader_id = $1 FOR NO KEY UPDATE")
        .bind(leader).fetch_optional(c).await?;
    found.ok_or_else(|| fail(403, "not_leader", message))
}

async fn invite_once(pool: &PgPool, leader: Uuid, target: Uuid) -> Result<(), Error> {
    let mut tx = pool.begin().await?;
    lock_profile(&mut tx, leader).await?;
    let (clan, members, _) = own_clan(&mut tx, leader, "Solo el fundador puede invitar.").await?;
    if target == leader {
        return Err(fail(
            409,
            "invalid_target",
            "No puedes invitarte a ti mismo.",
        ));
    }
    if members >= MAX_MEMBERS {
        return Err(fail(409, "clan_full", "Tu clan está lleno (50/50)."));
    }
    let exists: Option<i32> = sqlx::query_scalar("SELECT 1 FROM profiles WHERE user_id = $1")
        .bind(target)
        .fetch_optional(&mut *tx)
        .await?;
    if exists.is_none() {
        return Err(fail(404, "not_found", "Esa persona no existe."));
    }
    let blocked: Option<i32> = sqlx::query_scalar(BLOCKED)
        .bind(leader)
        .bind(target)
        .fetch_optional(&mut *tx)
        .await?;
    if blocked.is_some() {
        return Err(fail(403, "blocked", "No puedes invitar a esta persona."));
    }
    if in_clan(&mut tx, target).await? {
        return Err(fail(
            409,
            "target_in_clan",
            "Esa persona ya está en un clan.",
        ));
    }
    let today: i64 = sqlx::query_scalar("SELECT count(*) FROM clan_invites WHERE inviter_id = $1 AND created_at > now() - interval '1 day'")
        .bind(leader).fetch_one(&mut *tx).await?;
    if today >= INVITES_PER_DAY {
        return Err(fail(
            429,
            "invite_limit",
            "Llegaste al máximo de invitaciones por hoy.",
        ));
    }
    let pending: i64 = sqlx::query_scalar(
        "SELECT count(*) FROM clan_invites WHERE clan_id = $1 AND expires_at > now()",
    )
    .bind(clan)
    .fetch_one(&mut *tx)
    .await?;
    if pending >= MAX_PENDING {
        return Err(fail(
            429,
            "too_many_pending",
            "Tu clan tiene demasiadas invitaciones pendientes.",
        ));
    }
    sqlx::query("INSERT INTO clan_invites (clan_id, inviter_id, invitee_id, expires_at) VALUES ($1, $2, $3, now() + interval '7 days')
                 ON CONFLICT (clan_id, invitee_id) DO UPDATE SET inviter_id = EXCLUDED.inviter_id, created_at = now(), expires_at = EXCLUDED.expires_at")
        .bind(clan).bind(leader).bind(target).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(())
}

pub async fn invite(pool: &PgPool, leader: Uuid, target: Uuid) -> Result<(), Error> {
    retry!(invite_once(pool, leader, target).await)
}

pub async fn my_invites(pool: &PgPool, user: Uuid) -> sqlx::Result<Value> {
    let rows: Vec<String> = sqlx::query_scalar(
        "SELECT jsonb_build_object('id', i.id,
                'clan', jsonb_build_object('id', cl.id, 'name', cl.name, 'emoji', cl.emoji, 'color', cl.color, 'n', cl.member_count),
                'inviter', p.display_name, 'expires', (extract(epoch FROM i.expires_at) * 1000)::bigint)::text
           FROM clan_invites i JOIN clans cl ON cl.id = i.clan_id JOIN profiles p ON p.user_id = i.inviter_id
          WHERE i.invitee_id = $1 AND i.expires_at > now() ORDER BY i.created_at DESC LIMIT 20")
        .bind(user).fetch_all(pool).await?;
    Ok(json!({ "invites": rows.into_iter().map(parse).collect::<Vec<_>>() }))
}

async fn accept_once(pool: &PgPool, user: Uuid, invite: Uuid) -> Result<Value, Error> {
    let mut tx = pool.begin().await?;
    lock_profile(&mut tx, user).await?;
    let clan: Option<Uuid> = sqlx::query_scalar("SELECT clan_id FROM clan_invites WHERE id = $1 AND invitee_id = $2 AND expires_at > now() FOR UPDATE")
        .bind(invite).bind(user).fetch_optional(&mut *tx).await?;
    let clan =
        clan.ok_or_else(|| fail(404, "not_found", "Esa invitación ya no está disponible."))?;
    join_tx(&mut tx, user, clan).await?; // vuelve a comprobar cupo y demás AL ACEPTAR
    sqlx::query("DELETE FROM clan_invites WHERE invitee_id = $1")
        .bind(user)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(json!({ "clanId": clan.to_string() }))
}

pub async fn accept_invite(pool: &PgPool, user: Uuid, invite: Uuid) -> Result<Value, Error> {
    retry!(accept_once(pool, user, invite).await)
}

pub async fn decline_invite(pool: &PgPool, user: Uuid, invite: Uuid) -> sqlx::Result<()> {
    sqlx::query("DELETE FROM clan_invites WHERE id = $1 AND invitee_id = $2")
        .bind(invite)
        .bind(user)
        .execute(pool)
        .await?;
    Ok(())
}

/// Sin búsqueda, los seguidos sin clan; con búsqueda (por prefijo), cualquiera sin clan.
pub async fn candidates(pool: &PgPool, leader: Uuid, q: &str) -> Result<Value, Error> {
    let clan: Option<Uuid> = sqlx::query_scalar("SELECT id FROM clans WHERE leader_id = $1")
        .bind(leader)
        .fetch_optional(pool)
        .await?;
    let clan = clan.ok_or_else(|| fail(403, "not_leader", "Solo el fundador puede invitar."))?;
    let q = name_key(q);
    let search = (q.chars().count() >= 2).then(|| format!("{}%", like_escape(&q)));
    let source = if search.is_some() {
        "((SELECT user_id FROM profiles WHERE username LIKE $3 ORDER BY username LIMIT 60) UNION (SELECT user_id FROM profiles WHERE name_key LIKE $3 ORDER BY name_key LIMIT 60))"
    } else {
        "(SELECT followee_id AS user_id FROM follows WHERE follower_id = $1)"
    };
    let sql = format!("SELECT jsonb_build_object('id', p.user_id, 'name', p.display_name, 'username', p.username, 'country', trim(p.country),
                'avatar', p.avatar, 'friend', f.follower_id IS NOT NULL)::text
           FROM {source} cand JOIN profiles p ON p.user_id = cand.user_id LEFT JOIN follows f ON f.follower_id = $1 AND f.followee_id = p.user_id
          WHERE p.user_id <> $1
            AND NOT EXISTS (SELECT 1 FROM clan_members cm WHERE cm.user_id = p.user_id)
            AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = $1 AND b.blocked_id = p.user_id) OR (b.blocker_id = p.user_id AND b.blocked_id = $1))
            AND NOT EXISTS (SELECT 1 FROM clan_invites i WHERE i.clan_id = $2 AND i.invitee_id = p.user_id AND i.expires_at > now())
          ORDER BY (f.follower_id IS NOT NULL) DESC, p.xp_total DESC, p.user_id LIMIT 12");
    let mut query = sqlx::query_scalar::<_, String>(&sql)
        .bind(leader)
        .bind(clan);
    if let Some(s) = &search {
        query = query.bind(s);
    }
    let rows = query.fetch_all(pool).await?;
    Ok(json!({ "people": rows.into_iter().map(parse).collect::<Vec<_>>() }))
}

async fn kick_once(pool: &PgPool, leader: Uuid, target: Uuid) -> Result<(), Error> {
    let mut tx = pool.begin().await?;
    lock_profile(&mut tx, leader).await?;
    let (clan, _, clan_cycle) =
        own_clan(&mut tx, leader, "Solo el fundador puede expulsar.").await?;
    if target == leader {
        return Err(fail(
            409,
            "cannot_kick_leader",
            "El fundador no puede expulsarse; disuelve el clan.",
        ));
    }
    let gone: Option<(i32, i32)> = sqlx::query_as("DELETE FROM clan_members WHERE user_id = $1 AND clan_id = $2 RETURNING cycle_id::int, cycle_xp::int")
        .bind(target).bind(clan).fetch_optional(&mut *tx).await?;
    let Some((cycle, xp)) = gone else {
        return Err(fail(404, "not_found", "Esa persona ya no está en tu clan."));
    };
    if cycle == clan_cycle {
        sqlx::query("UPDATE clans SET cycle_xp = GREATEST(0, cycle_xp - $2) WHERE id = $1")
            .bind(clan)
            .bind(xp)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    Ok(())
}

pub async fn kick(pool: &PgPool, leader: Uuid, target: Uuid) -> Result<(), Error> {
    retry!(kick_once(pool, leader, target).await)
}

async fn role_once(
    pool: &PgPool,
    leader: Uuid,
    target: Uuid,
    role: &str,
    max: i64,
) -> Result<(), Error> {
    let mut tx = pool.begin().await?;
    lock_profile(&mut tx, leader).await?;
    let (clan, _, _) =
        own_clan(&mut tx, leader, "Solo el fundador puede nombrar colíderes.").await?;
    if target == leader {
        return Err(fail(
            409,
            "invalid_target",
            "El fundador ya tiene todos los permisos.",
        ));
    }
    let current: Option<String> = sqlx::query_scalar(
        "SELECT role FROM clan_members WHERE user_id = $1 AND clan_id = $2 FOR UPDATE",
    )
    .bind(target)
    .bind(clan)
    .fetch_optional(&mut *tx)
    .await?;
    let current =
        current.ok_or_else(|| fail(404, "not_found", "Esa persona ya no está en tu clan."))?;
    if role == "coleader" && current != "coleader" {
        let n: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM clan_members WHERE clan_id = $1 AND role = 'coleader'",
        )
        .bind(clan)
        .fetch_one(&mut *tx)
        .await?;
        if n >= max {
            return Err(fail(
                409,
                "too_many_coleaders",
                &format!("Tu clan ya tiene {max} colíderes."),
            ));
        }
    }
    sqlx::query("UPDATE clan_members SET role = $3 WHERE user_id = $1 AND clan_id = $2")
        .bind(target)
        .bind(clan)
        .bind(role)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(())
}

pub async fn set_role(
    pool: &PgPool,
    leader: Uuid,
    target: Uuid,
    role: &str,
    max: i64,
) -> Result<(), Error> {
    if role != "member" && role != "coleader" {
        return Err(fail(400, "invalid_role", "Rol no válido."));
    }
    retry!(role_once(pool, leader, target, role, max).await)
}
