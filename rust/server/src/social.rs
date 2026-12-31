//! Social (port de `services/social.js`): amigos, bloqueos, reportes, perfiles ajenos, rankings, búsqueda y sugerencias.
use crate::{league::CYCLE_DAYS, profile::CreateError as Error, xp};
use bibliocode_server_lib::{
    errors::HttpError,
    text::{like_escape, name_key},
    time::cycle_of,
};
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

const MAX_FOLLOWING: i64 = 500;
const REPORTS_PER_DAY: i64 = 10;
const BOARD_MAX: i64 = 1000;
const RANK_CAP: i64 = 100_000;

const COLS: &str = "p.user_id AS id, p.display_name AS name, p.username, trim(p.country) AS country, p.avatar::text AS avatar";

fn fail(status: u16, code: &str, message: &str) -> Error {
    Error::Http(HttpError::new(status, code, message))
}
fn no_person() -> Error {
    fail(404, "not_found", "Esa persona no existe.")
}

// `me` y `other` son siempre columnas o parámetros escritos aquí, nunca datos de la petición.
fn not_blocked(me: &str, other: &str) -> String {
    format!("NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = {me} AND b.blocked_id = {other}) OR (b.blocker_id = {other} AND b.blocked_id = {me}))")
}

#[derive(sqlx::FromRow)]
struct Person {
    id: Uuid,
    name: String,
    username: String,
    country: String,
    avatar: String,
    xp: i64,
}

fn parse(s: &str) -> Value {
    serde_json::from_str(s).unwrap_or(Value::Null)
}

fn person(p: &Person) -> Value {
    json!({ "id": p.id.to_string(), "name": p.name, "username": p.username, "country": p.country, "avatar": parse(&p.avatar), "xp": p.xp })
}

async fn current_cycle(pool: &PgPool) -> sqlx::Result<i64> {
    let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint")
        .fetch_one(pool)
        .await?;
    Ok(cycle_of(now, CYCLE_DAYS))
}

// El candado del perfil serializa los topes por persona.
async fn require_profile(c: &mut PgConnection, user: Uuid) -> Result<(), Error> {
    let found: Option<i32> =
        sqlx::query_scalar("SELECT 1 FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE")
            .bind(user)
            .fetch_optional(c)
            .await?;
    found
        .map(|_| ())
        .ok_or_else(|| fail(403, "profile_required", "Primero crea tu perfil."))
}

async fn username_of(c: &mut PgConnection, user: Uuid) -> Result<String, Error> {
    sqlx::query_scalar("SELECT username FROM profiles WHERE user_id = $1")
        .bind(user)
        .fetch_optional(c)
        .await?
        .ok_or_else(no_person)
}

async fn is_blocked(pool: &PgPool, a: Uuid, b: Uuid) -> sqlx::Result<bool> {
    sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1))")
        .bind(a).bind(b).fetch_one(pool).await
}

// ───────────── amigos ─────────────
pub async fn follow(pool: &PgPool, user: Uuid, target: Uuid) -> Result<Value, Error> {
    if user == target {
        return Err(fail(
            409,
            "invalid_target",
            "No puedes agregarte a ti mismo.",
        ));
    }
    let mut tx = pool.begin().await?;
    require_profile(&mut tx, user).await?;
    username_of(&mut tx, target).await?;
    let blocker: Option<Uuid> = sqlx::query_scalar(
        "SELECT blocker_id FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) ORDER BY (blocker_id = $1) DESC LIMIT 1")
        .bind(user).bind(target).fetch_optional(&mut *tx).await?;
    if let Some(who) = blocker {
        // No se revela quién bloqueó.
        return Err(if who == user {
            fail(403, "blocked", "Desbloquea a esta persona para agregarla.")
        } else {
            no_person()
        });
    }
    let n: i64 = sqlx::query_scalar("SELECT count(*) FROM follows WHERE follower_id = $1")
        .bind(user)
        .fetch_one(&mut *tx)
        .await?;
    if n >= MAX_FOLLOWING {
        return Err(fail(
            409,
            "following_limit",
            &format!("Puedes tener hasta {MAX_FOLLOWING} amigos."),
        ));
    }
    let done = sqlx::query(
        "INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    )
    .bind(user)
    .bind(target)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(json!({ "added": done.rows_affected() == 1 }))
}

pub async fn unfollow(pool: &PgPool, user: Uuid, target: Uuid) -> sqlx::Result<()> {
    sqlx::query("DELETE FROM follows WHERE follower_id = $1 AND followee_id = $2")
        .bind(user)
        .bind(target)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn friends(pool: &PgPool, user: Uuid, limit: i64, offset: i64) -> sqlx::Result<Value> {
    let cur = current_cycle(pool).await?;
    let sql = format!(
        "SELECT {COLS}, (CASE WHEN p.league_cycle = $2::int THEN p.cycle_xp ELSE 0 END)::bigint AS xp
           FROM follows f JOIN profiles p ON p.user_id = f.followee_id
          WHERE f.follower_id = $1 AND {} ORDER BY f.created_at DESC, p.user_id LIMIT $3 OFFSET $4",
        not_blocked("$1", "p.user_id"));
    let rows: Vec<Person> = sqlx::query_as(&sql)
        .bind(user)
        .bind(cur)
        .bind(limit)
        .bind(offset)
        .fetch_all(pool)
        .await?;
    Ok(json!({ "friends": rows.iter().map(person).collect::<Vec<_>>() }))
}

// ───────────── bloquear / reportar ─────────────
async fn block_once(pool: &PgPool, user: Uuid, target: Uuid) -> Result<(), Error> {
    let mut tx = pool.begin().await?;
    require_profile(&mut tx, user).await?;
    username_of(&mut tx, target).await?;
    for sql in [
        "INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        "DELETE FROM follows WHERE (follower_id = $1 AND followee_id = $2) OR (follower_id = $2 AND followee_id = $1)",
        "DELETE FROM clan_invites WHERE (inviter_id = $1 AND invitee_id = $2) OR (inviter_id = $2 AND invitee_id = $1)",
    ] {
        sqlx::query(sql).bind(user).bind(target).execute(&mut *tx).await?;
    }
    // Si eres fundador y la persona bloqueada está en tu clan, sale del clan y se descuenta su aporte.
    let clan: Option<(Uuid, i64)> = sqlx::query_as(
        "SELECT id, cycle_id::bigint FROM clans WHERE leader_id = $1 FOR NO KEY UPDATE",
    )
    .bind(user)
    .fetch_optional(&mut *tx)
    .await?;
    if let Some((clan, cycle)) = clan {
        let gone: Option<(i64, i64)> = sqlx::query_as("DELETE FROM clan_members WHERE user_id = $2 AND clan_id = $1 RETURNING cycle_id::bigint, cycle_xp::bigint")
            .bind(clan).bind(target).fetch_optional(&mut *tx).await?;
        if let Some((_, xp)) = gone.filter(|g| g.0 == cycle) {
            sqlx::query(
                "UPDATE clans SET cycle_xp = GREATEST(0, cycle_xp - $2::int) WHERE id = $1",
            )
            .bind(clan)
            .bind(xp)
            .execute(&mut *tx)
            .await?;
        }
    }
    tx.commit().await?;
    Ok(())
}

pub async fn block(pool: &PgPool, user: Uuid, target: Uuid) -> Result<(), Error> {
    if user == target {
        return Err(fail(
            409,
            "invalid_target",
            "No puedes bloquearte a ti mismo.",
        ));
    }
    let mut attempt = 0;
    loop {
        match block_once(pool, user, target).await {
            Err(Error::Db(sqlx::Error::Database(e)))
                if attempt < 3 && matches!(e.code().as_deref(), Some("40001" | "40P01")) =>
            {
                tokio::time::sleep(std::time::Duration::from_millis(15 << attempt)).await;
                attempt += 1;
            }
            other => return other,
        }
    }
}

pub async fn unblock(pool: &PgPool, user: Uuid, target: Uuid) -> sqlx::Result<()> {
    sqlx::query("DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2")
        .bind(user)
        .bind(target)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn blocked(pool: &PgPool, user: Uuid) -> sqlx::Result<Value> {
    let sql = format!("SELECT {COLS}, 0::bigint AS xp FROM blocks b JOIN profiles p ON p.user_id = b.blocked_id WHERE b.blocker_id = $1 ORDER BY b.created_at DESC LIMIT 200");
    let rows: Vec<Person> = sqlx::query_as(&sql).bind(user).fetch_all(pool).await?;
    Ok(json!({ "blocked": rows.iter().map(person).collect::<Vec<_>>() }))
}

pub async fn report(
    pool: &PgPool,
    user: Uuid,
    target: Uuid,
    reason: &str,
    note: &str,
) -> Result<(), Error> {
    if user == target {
        return Err(fail(
            409,
            "invalid_target",
            "No puedes reportarte a ti mismo.",
        ));
    }
    let mut tx = pool.begin().await?;
    require_profile(&mut tx, user).await?;
    let username = username_of(&mut tx, target).await?;
    let recent: i64 = sqlx::query_scalar("SELECT count(*) FROM reports WHERE reporter_id = $1 AND created_at > now() - interval '1 day'")
        .bind(user).fetch_one(&mut *tx).await?;
    if recent >= REPORTS_PER_DAY {
        return Err(fail(
            429,
            "report_limit",
            "Llegaste al máximo de reportes por hoy.",
        ));
    }
    sqlx::query("INSERT INTO reports (reporter_id, target_id, target_username, reason, note) VALUES ($1, $2, $3, $4, $5)")
        .bind(user).bind(target).bind(username).bind(reason).bind(note).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(())
}

// ───────────── perfil de otra persona ─────────────

// Puesto dentro de la liga por EXP total (mundial o de un país), contando con tope a quienes van delante.
// Con `cycle`, cuenta EXP de ese ciclo.
async fn rank(
    pool: &PgPool,
    li: i32,
    xp: i64,
    user: Uuid,
    country: Option<&str>,
    cycle: Option<i64>,
) -> sqlx::Result<(i64, bool)> {
    let col = if cycle.is_some() {
        "cycle_xp"
    } else {
        "xp_total"
    };
    let mut extra = String::new();
    if cycle.is_some() {
        extra.push_str(" AND league_cycle = $4::int");
    }
    if country.is_some() {
        extra.push_str(if cycle.is_some() {
            " AND country = $5::char(2)"
        } else {
            " AND country = $4::char(2)"
        });
    }
    // $3 solo se usa en los empates; la primera consulta lo incluye para numerar igual los parámetros.
    let ahead = format!("SELECT count(*) FROM (SELECT 1 FROM profiles WHERE league_idx = $1 AND {col} > $2 AND $3::uuid IS NOT NULL{extra} LIMIT {RANK_CAP}) t");
    let tied = format!("SELECT count(*) FROM (SELECT 1 FROM profiles WHERE league_idx = $1 AND {col} = $2 AND user_id < $3{extra} LIMIT {RANK_CAP}) t");
    let mut counts = [0i64; 2];
    for (i, sql) in [ahead, tied].iter().enumerate() {
        let mut q = sqlx::query_scalar::<_, i64>(sql)
            .bind(li)
            .bind(xp)
            .bind(user);
        if let Some(c) = cycle {
            q = q.bind(c);
        }
        if let Some(c) = country {
            q = q.bind(c);
        }
        counts[i] = q.fetch_one(pool).await?;
        if counts[0] >= RANK_CAP {
            return Ok((RANK_CAP + 1, true));
        }
    }
    let n = counts[0] + counts[1];
    Ok((n + 1, n >= RANK_CAP))
}

#[derive(sqlx::FromRow)]
struct Target {
    name: String,
    username: String,
    country: String,
    avatar: String,
    created: i64,
    total: i64,
    cycle_xp: i64,
    cycle: i64,
    level: i32,
    li: i32,
    stats: String,
}

/// `None` si no existe o hay un bloqueo entre ambos.
pub async fn player(pool: &PgPool, viewer: Uuid, target: Uuid) -> sqlx::Result<Option<Value>> {
    let found: Option<Target> = sqlx::query_as(
        "SELECT display_name AS name, username, trim(country) AS country, avatar::text AS avatar,
                (extract(epoch FROM created_at) * 1000)::bigint AS created, xp_total::bigint AS total, cycle_xp::bigint AS cycle_xp,
                league_cycle::bigint AS cycle, league_level::int AS level, league_idx::int AS li, stats::text AS stats
           FROM profiles WHERE user_id = $1")
        .bind(target).fetch_optional(pool).await?;
    let Some(p) = found else { return Ok(None) };
    let me = viewer == target;
    if !me && is_blocked(pool, viewer, target).await? {
        return Ok(None);
    }
    let world = rank(pool, p.li, p.total, target, None, None).await?;
    let national = rank(pool, p.li, p.total, target, Some(&p.country), None).await?;
    let following: i64 = sqlx::query_scalar(&format!(
        "SELECT count(*) FROM (SELECT 1 FROM follows WHERE follower_id = $1 LIMIT {RANK_CAP}) t"
    ))
    .bind(target)
    .fetch_one(pool)
    .await?;
    let followers: i64 = sqlx::query_scalar(&format!(
        "SELECT count(*) FROM (SELECT 1 FROM follows WHERE followee_id = $1 LIMIT {RANK_CAP}) t"
    ))
    .bind(target)
    .fetch_one(pool)
    .await?;
    let (i_follow, i_block): (bool, bool) = sqlx::query_as(
        "SELECT EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND followee_id = $2),
                EXISTS (SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2)",
    )
    .bind(viewer)
    .bind(target)
    .fetch_one(pool)
    .await?;
    let clan: Option<String> = sqlx::query_scalar(
        "SELECT jsonb_build_object('id', cl.id, 'name', cl.name, 'emoji', cl.emoji, 'color', cl.color, 'n', cl.member_count)::text
           FROM clan_members m JOIN clans cl ON cl.id = m.clan_id WHERE m.user_id = $1")
        .bind(target).fetch_optional(pool).await?;
    let stats = parse(&p.stats);
    let stat = |k: &str| {
        if stats[k].is_null() {
            json!(0)
        } else {
            stats[k].clone()
        }
    };
    let courses = if stats["courses"].is_null() {
        json!({})
    } else {
        stats["courses"].clone()
    };
    Ok(Some(json!({
        "id": target.to_string(), "me": me, "name": p.name, "username": p.username, "country": p.country, "avatar": parse(&p.avatar),
        "createdAt": p.created, "xpTotal": p.total, "cycleXp": if p.cycle == current_cycle(pool).await? { p.cycle_xp } else { 0 },
        "streak": stat("streak"), "best": stat("best"), "top3": stat("top3"), "lessons": stat("lessons"), "courses": courses,
        "league": { "level": p.level, "idx": p.li, "div": (["III", "II", "I"][(p.level % 3) as usize]) },
        "ranks": { "world": world.0, "country": national.0, "capped": world.1 || national.1 },
        "friends": following, "followers": followers, "countsCapped": following >= RANK_CAP || followers >= RANK_CAP,
        "following": i_follow, "blockedByMe": i_block,
        "clan": clan.map(|c| parse(&c)),
    })))
}

/// Series de EXP de otra persona. `None` si no existe o hay un bloqueo.
pub async fn player_xp(pool: &PgPool, viewer: Uuid, target: Uuid) -> sqlx::Result<Option<Value>> {
    if viewer != target && is_blocked(pool, viewer, target).await? {
        return Ok(None);
    }
    xp::series(pool, target).await
}

// ───────────── rankings ─────────────
pub struct Board {
    pub country: Option<String>,
    pub li: i32,
    pub total: bool,
    pub offset: i64,
    pub limit: i64,
}

/// `country` presente = clasificación nacional; `total` = EXP de por vida (si no, la del ciclo).
pub async fn board(pool: &PgPool, viewer: Uuid, b: Board) -> sqlx::Result<Value> {
    let cur = current_cycle(pool).await?;
    let offset = b.offset.min((BOARD_MAX - b.limit).max(0));
    let col = if b.total { "p.xp_total" } else { "p.cycle_xp" };
    let mut filter = format!(
        "p.league_idx = $1 AND {col} > 0 AND {}",
        not_blocked("$2", "p.user_id")
    );
    let mut n = 2;
    if !b.total {
        n += 1;
        filter.push_str(&format!(" AND p.league_cycle = ${n}::int"));
    }
    if b.country.is_some() {
        n += 1;
        filter.push_str(&format!(" AND p.country = ${n}::char(2)"));
    }
    let sql = format!("SELECT {COLS}, {col}::bigint AS xp FROM profiles p WHERE {filter} ORDER BY {col} DESC, p.user_id LIMIT ${} OFFSET ${}", n + 1, n + 2);
    let mut q = sqlx::query_as::<_, Person>(&sql).bind(b.li).bind(viewer);
    if !b.total {
        q = q.bind(cur);
    }
    if let Some(c) = &b.country {
        q = q.bind(c);
    }
    let rows = q.bind(b.limit + 1).bind(offset).fetch_all(pool).await?;
    let more = rows.len() as i64 > b.limit;
    let list: Vec<Value> = rows
        .iter()
        .take(b.limit as usize)
        .enumerate()
        .map(|(i, r)| {
            let mut v = person(r);
            v["rank"] = (offset + i as i64 + 1).into();
            v["me"] = (r.id == viewer).into();
            v
        })
        .collect();

    // Tu puesto, si estás en esta liga y, en la nacional, en este país.
    let mine: Option<(i32, String, i64, i64, i64)> = sqlx::query_as(
        "SELECT league_idx::int, trim(country), xp_total::bigint, cycle_xp::bigint, league_cycle::bigint FROM profiles WHERE user_id = $1")
        .bind(viewer).fetch_optional(pool).await?;
    let mut me = Value::Null;
    if let Some((li, country, total, cycle_xp, cycle)) = mine {
        if li == b.li && b.country.as_ref().is_none_or(|c| *c == country) {
            let points = if b.total {
                total
            } else if cycle == cur {
                cycle_xp
            } else {
                0
            };
            me = if points > 0 {
                let (place, capped) = rank(
                    pool,
                    li,
                    points,
                    viewer,
                    b.country.as_deref(),
                    (!b.total).then_some(cur),
                )
                .await?;
                json!({ "rank": place, "xp": points, "capped": capped })
            } else {
                json!({ "rank": null, "xp": 0, "capped": false })
            };
        }
    }
    Ok(json!({ "rows": list, "hasMore": more && offset + b.limit < BOARD_MAX, "me": me }))
}

// ───────────── búsqueda y sugerencias ─────────────
// Por prefijo: devuelve los primeros resultados sin leer todas las coincidencias.
pub async fn search(pool: &PgPool, viewer: Uuid, raw: &str) -> sqlx::Result<Value> {
    let q = name_key(raw);
    let mut out: Vec<Person> = Vec::new();
    if q.encode_utf16().count() >= 2 {
        let like = format!("{}%", like_escape(&q));
        for (filter, value) in [
            ("p.username = $2", &q),
            ("p.username LIKE $2", &like),
            ("p.name_key LIKE $2", &like),
        ] {
            if out.len() >= 8 {
                break;
            }
            let sql = format!("SELECT {COLS}, 0::bigint AS xp FROM profiles p WHERE p.user_id <> $1 AND {filter} AND {} LIMIT 12", not_blocked("$1", "p.user_id"));
            let rows: Vec<Person> = sqlx::query_as(&sql)
                .bind(viewer)
                .bind(value)
                .fetch_all(pool)
                .await?;
            for r in rows {
                if out.len() < 8 && !out.iter().any(|p| p.id == r.id) {
                    out.push(r);
                }
            }
        }
    }
    Ok(json!({ "people": out.iter().map(person).collect::<Vec<_>>() }))
}

/// Gente de tu país y de ligas cercanas que aún no es tu amiga, desde un punto de partida aleatorio.
pub async fn suggestions(pool: &PgPool, viewer: Uuid, n: i64) -> sqlx::Result<Value> {
    let me: Option<(String, i32)> =
        sqlx::query_as("SELECT trim(country), league_idx::int FROM profiles WHERE user_id = $1")
            .bind(viewer)
            .fetch_optional(pool)
            .await?;
    let mut out: Vec<Person> = Vec::new();
    if let Some((country, li)) = me {
        let pivot: Uuid = sqlx::query_scalar("SELECT gen_random_uuid()")
            .fetch_one(pool)
            .await?;
        for cmp in [">", "<="] {
            let missing = n - out.len() as i64;
            if missing <= 0 {
                break;
            }
            let sql = format!(
                "SELECT {COLS}, 0::bigint AS xp FROM profiles p
                  WHERE p.country = $2::char(2) AND p.league_idx BETWEEN $3 AND $4 AND p.user_id {cmp} $5 AND p.user_id <> $1 AND p.xp_total > 0
                    AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followee_id = p.user_id) AND {}
                  ORDER BY p.league_idx, p.user_id LIMIT $6", not_blocked("$1", "p.user_id"));
            let rows: Vec<Person> = sqlx::query_as(&sql)
                .bind(viewer)
                .bind(&country)
                .bind((li - 1).max(0))
                .bind(li + 1)
                .bind(pivot)
                .bind(missing)
                .fetch_all(pool)
                .await?;
            out.extend(rows);
        }
    }
    Ok(json!({ "people": out.iter().map(person).collect::<Vec<_>>() }))
}

/// Marca como visto el resultado de un ciclo de liga. Devuelve cuántos se borraron.
pub async fn ack_result(pool: &PgPool, user: Uuid, cycle: i64) -> sqlx::Result<u64> {
    let done = sqlx::query("UPDATE profiles SET last_result = NULL WHERE user_id = $1 AND (last_result->>'cycle')::bigint = $2")
        .bind(user).bind(cycle).execute(pool).await?;
    Ok(done.rows_affected())
}
