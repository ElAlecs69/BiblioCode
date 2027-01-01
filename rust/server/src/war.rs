//! Guerras de clanes (port de `services/clan-war.js`). Gana el clan que termine más lecciones.
//! La guerra termina sola: la primera lectura o escritura tras `ends_at` la liquida, y `settle_due` barre las olvidadas.
//! Orden de candados: perfil → clan → (clan rival) → guerra/jugador.
use crate::{league::CYCLE_DAYS, profile::CreateError as Error};
use bibliocode_server_lib::{errors::HttpError, time::cycle_of};
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

pub const SIZES: [i64; 8] = [3, 5, 10, 15, 20, 30, 40, 50];
const QUEUE_TTL_MS: i64 = 6 * 3_600_000;

#[derive(Clone, Copy)]
pub struct Rules {
    pub hours: i64,
    pub max_lessons: i64,
    pub min_gap_sec: i64,
}

fn fail(status: u16, code: &str, message: &str) -> Error {
    Error::Http(HttpError::new(status, code, message))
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
                other => break other,
            }
        }
    }};
}

async fn now_ms(c: &mut PgConnection) -> sqlx::Result<i64> {
    sqlx::query_scalar("SELECT (extract(epoch FROM clock_timestamp()) * 1000)::bigint")
        .fetch_one(c)
        .await
}

async fn role(c: &mut PgConnection, user: Uuid) -> sqlx::Result<Option<(Uuid, String)>> {
    sqlx::query_as(
        "SELECT m.clan_id, CASE WHEN cl.leader_id = m.user_id THEN 'leader' ELSE m.role END
                      FROM clan_members m JOIN clans cl ON cl.id = m.clan_id WHERE m.user_id = $1",
    )
    .bind(user)
    .fetch_optional(c)
    .await
}

async fn post_system(c: &mut PgConnection, clan: Uuid, body: &str, now: i64) -> sqlx::Result<()> {
    let body: String = body.chars().take(500).collect();
    sqlx::query("INSERT INTO clan_messages (clan_id, kind, body, created_at) VALUES ($1, 'system', $2, to_timestamp($3::bigint / 1000.0))")
        .bind(clan).bind(body).bind(now).execute(c).await?;
    Ok(())
}

async fn settle_war(c: &mut PgConnection, war: Uuid, now: i64) -> sqlx::Result<bool> {
    let due: Option<Uuid> = sqlx::query_scalar("SELECT id FROM clan_wars WHERE id = $1 AND state = 'active' AND ends_at <= to_timestamp($2::bigint / 1000.0) FOR UPDATE")
        .bind(war).bind(now).fetch_optional(&mut *c).await?;
    if due.is_none() {
        return Ok(false);
    }
    let sides: Vec<(Option<Uuid>, String, i32)> = sqlx::query_as(
        "SELECT clan_id, clan_name, lessons FROM clan_war_sides WHERE war_id = $1 ORDER BY side",
    )
    .bind(war)
    .fetch_all(&mut *c)
    .await?;
    let winner: Option<i32> = match sides[0].2.cmp(&sides[1].2) {
        std::cmp::Ordering::Greater => Some(0),
        std::cmp::Ordering::Less => Some(1),
        std::cmp::Ordering::Equal => None,
    };
    sqlx::query("UPDATE clan_wars SET state = 'ended', settled_at = to_timestamp($2::bigint / 1000.0), winner_side = $3::int WHERE id = $1")
        .bind(war).bind(now).bind(winner).execute(&mut *c).await?;
    sqlx::query("UPDATE clan_war_sides SET active = false WHERE war_id = $1")
        .bind(war)
        .execute(&mut *c)
        .await?;
    for (side, (clan, _, lessons)) in sides.iter().enumerate() {
        let Some(clan) = *clan else { continue };
        let (_, other, theirs) = &sides[1 - side];
        let text = match winner {
            None => format!(
                "🤝 La guerra contra {other} terminó en empate: {lessons} a {theirs} lecciones."
            ),
            Some(w) if w as usize == side => {
                format!("🏆 ¡Ganamos la guerra contra {other}! {lessons} a {theirs} lecciones.")
            }
            Some(_) => format!(
                "🛡️ Perdimos la guerra contra {other}: {lessons} a {theirs} lecciones. ¡Revancha!"
            ),
        };
        post_system(&mut *c, clan, &text, now).await?;
    }
    Ok(true)
}

async fn settle_clan_if_due(c: &mut PgConnection, clan: Uuid, now: i64) -> sqlx::Result<()> {
    let war: Option<Uuid> =
        sqlx::query_scalar("SELECT war_id FROM clan_war_sides WHERE clan_id = $1 AND active")
            .bind(clan)
            .fetch_optional(&mut *c)
            .await?;
    if let Some(war) = war {
        settle_war(c, war, now).await?;
    }
    Ok(())
}

/// Liquida las guerras vencidas que nadie volvió a mirar.
pub async fn settle_due(pool: &PgPool) -> sqlx::Result<u64> {
    let due: Vec<Uuid> = sqlx::query_scalar("SELECT id FROM clan_wars WHERE state = 'active' AND ends_at <= now() ORDER BY ends_at LIMIT 50")
        .fetch_all(pool).await?;
    let mut settled = 0;
    for war in due {
        let mut tx = pool.begin().await?;
        let now = now_ms(&mut tx).await?;
        settled += u64::from(settle_war(&mut tx, war, now).await?);
        tx.commit().await?;
    }
    Ok(settled)
}

// Lado 0 = el clan que esperaba; lado 1 = el que buscó.
async fn create_war(
    c: &mut PgConnection,
    now: i64,
    size: i64,
    clans: [Uuid; 2],
    hours: i64,
) -> sqlx::Result<Uuid> {
    let war: Uuid = sqlx::query_scalar("INSERT INTO clan_wars (size, starts_at, ends_at) VALUES ($1::int, to_timestamp($2::bigint / 1000.0), to_timestamp($3::bigint / 1000.0)) RETURNING id")
        .bind(size).bind(now).bind(now + hours * 3_600_000).fetch_one(&mut *c).await?;
    let mut names = Vec::new();
    for (side, clan) in clans.into_iter().enumerate() {
        let (name, emoji, color): (String, String, String) =
            sqlx::query_as("SELECT name, emoji, color FROM clans WHERE id = $1")
                .bind(clan)
                .fetch_one(&mut *c)
                .await?;
        sqlx::query("INSERT INTO clan_war_sides (war_id, side, clan_id, clan_name, emoji, color) VALUES ($1, $2::int, $3, $4, $5, $6)")
            .bind(war).bind(side as i32).bind(clan).bind(&name).bind(emoji).bind(color).execute(&mut *c).await?;
        // Participan los `size` miembros con más EXP del ciclo.
        sqlx::query("INSERT INTO clan_war_players (war_id, side, user_id, display_name)
                     SELECT $1, $2::int, m.user_id, p.display_name FROM clan_members m JOIN profiles p ON p.user_id = m.user_id
                      WHERE m.clan_id = $3 ORDER BY (CASE WHEN m.cycle_id = $4::int THEN m.cycle_xp ELSE 0 END) DESC, m.joined_at, m.user_id LIMIT $5")
            .bind(war).bind(side as i32).bind(clan).bind(cycle_of(now, CYCLE_DAYS)).bind(size).execute(&mut *c).await?;
        names.push(name);
    }
    sqlx::query("DELETE FROM clan_war_queue WHERE clan_id = $1 OR clan_id = $2")
        .bind(clans[0])
        .bind(clans[1])
        .execute(&mut *c)
        .await?;
    for (side, clan) in clans.into_iter().enumerate() {
        let text = format!("⚔️ ¡Empezó la guerra contra {}! Gana quien termine más lecciones en {hours} h ({size} contra {size}).", names[1 - side]);
        post_system(&mut *c, clan, &text, now).await?;
    }
    Ok(war)
}

async fn search_once(pool: &PgPool, user: Uuid, size: i64, rules: Rules) -> Result<Value, Error> {
    let mut tx = pool.begin().await?;
    let profile: Option<Uuid> =
        sqlx::query_scalar("SELECT user_id FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE")
            .bind(user)
            .fetch_optional(&mut *tx)
            .await?;
    if profile.is_none() {
        return Err(fail(403, "profile_required", "Primero crea tu perfil."));
    }
    let Some((clan, my_role)) = role(&mut tx, user).await? else {
        return Err(fail(
            403,
            "no_clan",
            "Necesitas un clan para buscar guerra.",
        ));
    };
    if my_role == "member" {
        return Err(fail(
            403,
            "not_war_leader",
            "Solo el fundador y los colíderes pueden buscar guerra.",
        ));
    }
    let members: i32 =
        sqlx::query_scalar("SELECT member_count::int FROM clans WHERE id = $1 FOR NO KEY UPDATE")
            .bind(clan)
            .fetch_one(&mut *tx)
            .await?;
    let now = now_ms(&mut tx).await?;
    settle_clan_if_due(&mut tx, clan, now).await?;
    let at_war: Option<i32> =
        sqlx::query_scalar("SELECT 1 FROM clan_war_sides WHERE clan_id = $1 AND active")
            .bind(clan)
            .fetch_optional(&mut *tx)
            .await?;
    if at_war.is_some() {
        return Err(fail(
            409,
            "already_at_war",
            "Tu clan ya está en una guerra.",
        ));
    }
    if i64::from(members) < size {
        return Err(fail(409, "not_enough_members", &format!("Para una guerra de {size} contra {size} tu clan necesita al menos {size} miembros (tiene {members}).")));
    }
    // Un emparejamiento a la vez por tamaño.
    sqlx::query("SELECT pg_advisory_xact_lock(727310, $1::int)")
        .bind(size)
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM clan_war_queue WHERE size = $1::int AND created_at < to_timestamp($2::bigint / 1000.0)")
        .bind(size).bind(now - QUEUE_TTL_MS).execute(&mut *tx).await?;
    let searching = json!({ "state": "searching", "size": size });
    let waiting: Option<i32> =
        sqlx::query_scalar("SELECT 1 FROM clan_war_queue WHERE clan_id = $1")
            .bind(clan)
            .fetch_optional(&mut *tx)
            .await?;
    if waiting.is_some() {
        tx.commit().await?;
        return Ok(searching);
    }
    for _ in 0..5 {
        let rival: Option<Uuid> = sqlx::query_scalar(
            "SELECT q.clan_id FROM clan_war_queue q JOIN clans oc ON oc.id = q.clan_id
              WHERE q.size = $1::int AND q.clan_id <> $2 AND oc.member_count >= $1::int
                AND NOT EXISTS (SELECT 1 FROM clan_war_sides s WHERE s.clan_id = q.clan_id AND s.active)
              ORDER BY q.created_at LIMIT 1")
            .bind(size).bind(clan).fetch_optional(&mut *tx).await?;
        let Some(rival) = rival else { break };
        let still: Option<i32> = sqlx::query_scalar(
            "SELECT member_count::int FROM clans WHERE id = $1 FOR NO KEY UPDATE",
        )
        .bind(rival)
        .fetch_optional(&mut *tx)
        .await?;
        if !still.is_some_and(|n| i64::from(n) >= size) {
            sqlx::query("DELETE FROM clan_war_queue WHERE clan_id = $1")
                .bind(rival)
                .execute(&mut *tx)
                .await?;
            continue;
        }
        let war = create_war(&mut tx, now, size, [rival, clan], rules.hours).await?;
        tx.commit().await?;
        return Ok(json!({ "state": "active", "warId": war.to_string() }));
    }
    sqlx::query("INSERT INTO clan_war_queue (clan_id, size, queued_by, created_at) VALUES ($1, $2::int, $3, to_timestamp($4::bigint / 1000.0))")
        .bind(clan).bind(size).bind(user).bind(now).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(searching)
}

pub async fn search(pool: &PgPool, user: Uuid, size: i64, rules: Rules) -> Result<Value, Error> {
    if !SIZES.contains(&size) {
        return Err(fail(
            400,
            "invalid_size",
            "El tamaño debe ser uno de: 3, 5, 10, 15, 20, 30, 40, 50.",
        ));
    }
    let out = retry!(search_once(pool, user, size, rules).await);
    out.map_err(|e| {
        let taken = matches!(&e, Error::Db(sqlx::Error::Database(db)) if db.constraint() == Some("clan_war_sides_one_active"));
        if taken { fail(409, "already_at_war", "Tu clan ya está en una guerra.") } else { e }
    })
}

pub async fn cancel_search(pool: &PgPool, user: Uuid) -> Result<Value, Error> {
    let mut conn = pool.acquire().await?;
    let mine = role(&mut conn, user).await?.filter(|(_, r)| r != "member");
    let Some((clan, _)) = mine else {
        return Err(fail(
            403,
            "not_war_leader",
            "Solo el fundador y los colíderes pueden cancelar la búsqueda.",
        ));
    };
    sqlx::query("DELETE FROM clan_war_queue WHERE clan_id = $1")
        .bind(clan)
        .execute(&mut *conn)
        .await?;
    Ok(json!({ "state": "none" }))
}

async fn lesson_once(
    pool: &PgPool,
    user: Uuid,
    session: &str,
    lesson: &str,
    rules: Rules,
) -> Result<Value, Error> {
    let not = |reason: &str| Ok(json!({ "counted": false, "reason": reason }));
    let mut tx = pool.begin().await?;
    let player: Option<(i64, Uuid, i32, i32, Option<i64>)> = sqlx::query_as(
        "SELECT p.id, p.war_id, p.side::int, p.lessons, (extract(epoch FROM p.last_lesson_at) * 1000)::bigint
           FROM clan_war_players p JOIN clan_war_sides s ON s.war_id = p.war_id AND s.side = p.side
          WHERE p.user_id = $1 AND s.active FOR UPDATE OF p")
        .bind(user).fetch_optional(&mut *tx).await?;
    let Some((id, war, side, lessons, last)) = player else {
        return not("no_war");
    };
    let (state, ends): (String, i64) = sqlx::query_as("SELECT state, (extract(epoch FROM ends_at) * 1000)::bigint FROM clan_wars WHERE id = $1 FOR SHARE")
        .bind(war).fetch_one(&mut *tx).await?;
    let now = now_ms(&mut tx).await?;
    if state != "active" || now >= ends {
        return not("war_over");
    }
    if i64::from(lessons) >= rules.max_lessons {
        return not("cap");
    }
    if last.is_some_and(|at| now - at < rules.min_gap_sec * 1000) {
        return not("too_fast");
    }
    let inserted = sqlx::query("INSERT INTO clan_war_lessons (war_id, user_id, session_id, lesson_id, counted_at)
                                VALUES ($1, $2, $3, $4, to_timestamp($5::bigint / 1000.0)) ON CONFLICT DO NOTHING")
        .bind(war).bind(user).bind(session).bind(lesson).bind(now).execute(&mut *tx).await?;
    if inserted.rows_affected() == 0 {
        return not("duplicate");
    }
    sqlx::query("UPDATE clan_war_players SET lessons = lessons + 1, last_lesson_at = to_timestamp($2::bigint / 1000.0) WHERE id = $1")
        .bind(id).bind(now).execute(&mut *tx).await?;
    sqlx::query(
        "UPDATE clan_war_sides SET lessons = lessons + 1 WHERE war_id = $1 AND side = $2::int",
    )
    .bind(war)
    .bind(side)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(json!({ "counted": true, "mine": lessons + 1, "cap": rules.max_lessons }))
}

pub async fn lesson(
    pool: &PgPool,
    user: Uuid,
    session: &str,
    lesson_id: &str,
    rules: Rules,
) -> Result<Value, Error> {
    retry!(lesson_once(pool, user, session, lesson_id, rules).await)
}

async fn view(
    c: &mut PgConnection,
    war: Uuid,
    my_side: i32,
    viewer: Uuid,
    now: i64,
    cap: i64,
) -> sqlx::Result<Value> {
    let text: String = sqlx::query_scalar(
        "SELECT jsonb_build_object('id', w.id, 'size', w.size, 'state', w.state,
            'startsAt', (extract(epoch FROM w.starts_at) * 1000)::bigint, 'endsAt', (extract(epoch FROM w.ends_at) * 1000)::bigint,
            'now', $4::bigint,
            'winner', CASE WHEN w.state = 'active' THEN NULL WHEN w.winner_side IS NULL THEN 'draw' WHEN w.winner_side = $2::int THEN 'you' ELSE 'them' END,
            'you', (SELECT jsonb_build_object('clanId', clan_id, 'name', clan_name, 'emoji', emoji, 'color', color, 'lessons', lessons) FROM clan_war_sides WHERE war_id = w.id AND side = $2::int),
            'them', (SELECT jsonb_build_object('clanId', clan_id, 'name', clan_name, 'emoji', emoji, 'color', color, 'lessons', lessons) FROM clan_war_sides WHERE war_id = w.id AND side <> $2::int),
            'players', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', p.user_id, 'name', COALESCE(pr.display_name, p.display_name), 'lessons', p.lessons,
                            'mine', p.side = $2::int, 'me', COALESCE(p.user_id = $3, false)) ORDER BY p.lessons DESC, p.id), '[]'::jsonb)
                          FROM clan_war_players p LEFT JOIN profiles pr ON pr.user_id = p.user_id WHERE p.war_id = w.id),
            'mine', jsonb_build_object('cap', $5::bigint,
                'lessons', COALESCE((SELECT lessons FROM clan_war_players WHERE war_id = w.id AND user_id = $3), 0),
                'onRoster', EXISTS (SELECT 1 FROM clan_war_players WHERE war_id = w.id AND user_id = $3))
          )::text FROM clan_wars w WHERE w.id = $1")
        .bind(war).bind(my_side).bind(viewer).bind(now).bind(cap).fetch_one(c).await?;
    Ok(serde_json::from_str(&text).unwrap_or(Value::Null))
}

/// Estado de guerra de mi clan: búsqueda, guerra activa y última terminada.
pub async fn current(pool: &PgPool, user: Uuid, rules: Rules) -> sqlx::Result<Value> {
    let mut tx = pool.begin().await?;
    let Some((clan, my_role)) = role(&mut tx, user).await? else {
        return Ok(json!({ "clanId": null }));
    };
    let now = now_ms(&mut tx).await?;
    settle_clan_if_due(&mut tx, clan, now).await?;
    let queue: Option<(i32, i64)> = sqlx::query_as("SELECT size::int, (extract(epoch FROM created_at) * 1000)::bigint FROM clan_war_queue WHERE clan_id = $1")
        .bind(clan).fetch_optional(&mut *tx).await?;
    let active: Option<(Uuid, i32)> = sqlx::query_as(
        "SELECT war_id, side::int FROM clan_war_sides WHERE clan_id = $1 AND active",
    )
    .bind(clan)
    .fetch_optional(&mut *tx)
    .await?;
    let last: Option<(Uuid, i32)> = sqlx::query_as(
        "SELECT s.war_id, s.side::int FROM clan_war_sides s JOIN clan_wars w ON w.id = s.war_id
          WHERE s.clan_id = $1 AND w.state = 'ended' ORDER BY w.ends_at DESC LIMIT 1",
    )
    .bind(clan)
    .fetch_optional(&mut *tx)
    .await?;
    let war = match active {
        Some((id, side)) => view(&mut tx, id, side, user, now, rules.max_lessons).await?,
        None => Value::Null,
    };
    let last = match last {
        Some((id, side)) => view(&mut tx, id, side, user, now, rules.max_lessons).await?,
        None => Value::Null,
    };
    tx.commit().await?;
    Ok(json!({
        "clanId": clan.to_string(), "canSearch": my_role != "member", "role": my_role, "sizes": SIZES, "hours": rules.hours, "now": now,
        "queue": queue.map(|(size, since)| json!({ "size": size, "since": since })),
        "war": war, "last": last,
    }))
}

/// Historial público de un clan: récord y últimas guerras.
pub async fn history(pool: &PgPool, clan: Uuid) -> sqlx::Result<Value> {
    let text: String = sqlx::query_scalar(
        "WITH h AS (SELECT w.id, w.ends_at, w.size, w.winner_side, s.side, s.lessons AS mine, o.lessons AS theirs, o.clan_name AS opponent, o.emoji
                      FROM clan_war_sides s JOIN clan_wars w ON w.id = s.war_id JOIN clan_war_sides o ON o.war_id = w.id AND o.side <> s.side
                     WHERE s.clan_id = $1 AND w.state = 'ended')
         SELECT jsonb_build_object(
            'record', (SELECT jsonb_build_object('wins', count(*) FILTER (WHERE winner_side = side),
                          'losses', count(*) FILTER (WHERE winner_side IS NOT NULL AND winner_side <> side),
                          'draws', count(*) FILTER (WHERE winner_side IS NULL)) FROM h),
            'wars', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'endedAt', (extract(epoch FROM ends_at) * 1000)::bigint, 'size', size,
                          'mine', mine, 'theirs', theirs, 'opponent', opponent, 'emoji', emoji,
                          'result', CASE WHEN winner_side IS NULL THEN 'draw' WHEN winner_side = side THEN 'win' ELSE 'loss' END) ORDER BY ends_at DESC), '[]'::jsonb)
                       FROM (SELECT * FROM h ORDER BY ends_at DESC LIMIT 10) top))::text")
        .bind(clan).fetch_one(pool).await?;
    Ok(serde_json::from_str(&text).unwrap_or(Value::Null))
}
