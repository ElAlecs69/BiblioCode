use bibliocode_duel_expr::problems::{make_problem, Check, Problem};
use bibliocode_server_lib::errors::HttpError;
use rand::{rngs::OsRng, RngCore};
use serde_json::{json, Value};
use sqlx::{FromRow, PgConnection, PgPool};
use uuid::Uuid;

const COURSES: [&str; 2] = ["ingenieria-computacion", "preescolar"];

#[derive(Clone, Copy)]
pub struct Rules {
    pub rounds: i16,
    pub max_rounds: i16,
    pub countdown_sec: i64,
    pub gap_sec: i64,
    pub lockout_sec: i64,
    pub max_attempts: i64,
    pub invite_ttl_min: i64,
    pub queue_ttl_min: i64,
}

#[derive(Debug)]
pub enum Error {
    Http(HttpError),
    Db(sqlx::Error),
}

impl From<sqlx::Error> for Error {
    fn from(value: sqlx::Error) -> Self {
        Self::Db(value)
    }
}

fn bad(code: &str, message: &str) -> Error {
    Error::Http(HttpError::bad(code, message))
}
fn conflict(code: &str, message: &str) -> Error {
    Error::Http(HttpError::conflict(code, message))
}
fn forbidden(code: &str, message: &str) -> Error {
    Error::Http(HttpError::forbidden(code, message))
}
fn not_found(message: &str) -> Error {
    Error::Http(HttpError::new(404, "not_found", message))
}

#[derive(Debug, FromRow)]
struct Duel {
    id: Uuid,
    course_id: String,
    tier: i16,
    seed: String,
    state: String,
    p1: Option<Uuid>,
    p1_name: String,
    p2: Option<Uuid>,
    p2_name: String,
    score1: i16,
    score2: i16,
    round: i16,
    result: Option<String>,
    start_ms: Option<i64>,
    end_ms: Option<i64>,
    resolved_ms: Option<i64>,
    expires_ms: i64,
    ended_ms: Option<i64>,
    started_ms: Option<i64>,
}

const COLS: &str =
    "id, course_id, tier, seed, state, p1, p1_name, p2, p2_name, score1, score2, round, result, \
    floor(extract(epoch FROM round_start) * 1000)::bigint AS start_ms, \
    floor(extract(epoch FROM round_end) * 1000)::bigint AS end_ms, \
    floor(extract(epoch FROM resolved_at) * 1000)::bigint AS resolved_ms, \
    floor(extract(epoch FROM expires_at) * 1000)::bigint AS expires_ms, \
    floor(extract(epoch FROM ended_at) * 1000)::bigint AS ended_ms, \
    floor(extract(epoch FROM started_at) * 1000)::bigint AS started_ms";

async fn now(c: &mut PgConnection) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar("SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint")
        .fetch_one(&mut *c)
        .await
}

async fn lock_duel(c: &mut PgConnection, id: Uuid) -> Result<Option<Duel>, sqlx::Error> {
    sqlx::query_as::<_, Duel>(&format!(
        "SELECT {COLS} FROM duels WHERE id = $1 FOR UPDATE"
    ))
    .bind(id)
    .fetch_optional(&mut *c)
    .await
}

fn must_play(d: &Duel, user: Uuid) -> Result<(), Error> {
    if d.p1 != Some(user) && d.p2 != Some(user) {
        return Err(not_found("Ese duelo no existe."));
    }
    Ok(())
}

async fn lock_users(c: &mut PgConnection, ids: &[Uuid]) -> Result<(), sqlx::Error> {
    let mut users = ids.to_vec();
    users.sort_unstable();
    users.dedup();
    for id in users {
        sqlx::query("SELECT pg_advisory_xact_lock(727302, hashtext($1))")
            .bind(id.to_string())
            .execute(&mut *c)
            .await?;
    }
    Ok(())
}

async fn busy(c: &mut PgConnection, user: Uuid, except: Option<Uuid>) -> Result<bool, sqlx::Error> {
    Ok(sqlx::query("SELECT 1 FROM duels WHERE state IN ('pending','active') AND (p1 = $1 OR p2 = $1) AND ($2::uuid IS NULL OR id <> $2) LIMIT 1")
        .bind(user).bind(except).fetch_optional(&mut *c).await?.is_some())
}

async fn blocked(c: &mut PgConnection, a: Uuid, b: Uuid) -> Result<bool, sqlx::Error> {
    Ok(sqlx::query("SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)")
        .bind(a).bind(b).fetch_optional(&mut *c).await?.is_some())
}

fn check_setup(course: &str, tier: i16) -> Result<(), Error> {
    if !COURSES.contains(&course) {
        return Err(bad(
            "invalid_course",
            "Ese programa todavía no tiene duelos.",
        ));
    }
    if !(1..=3).contains(&tier) {
        return Err(bad("invalid_tier", "Nivel no válido."));
    }
    Ok(())
}

fn limit_sec(course: &str, tier: i16) -> i64 {
    match (course, tier) {
        ("ingenieria-computacion", 1) => 75,
        ("ingenieria-computacion", 2) => 120,
        ("ingenieria-computacion", 3) => 180,
        ("preescolar", 1) => 20,
        ("preescolar", 2) => 25,
        ("preescolar", 3) => 30,
        _ => 0,
    }
}

fn problem(d: &Duel, index: i16) -> Result<Problem, Error> {
    make_problem(&d.course_id, d.tier as u8, &d.seed, index as usize).ok_or_else(|| {
        Error::Http(HttpError::new(
            500,
            "internal",
            "No se pudo generar el problema.",
        ))
    })
}

fn public_problem(d: &Duel, index: i16) -> Result<Value, Error> {
    let p = problem(d, index)?;
    let hint = match &p.check {
        Check::Anti(_) | Check::Same(_) => "Escribe con ^ para potencias, por ejemplo x^3/3 + x. Usa paréntesis: sin(x), e^(2x), ln(x).",
        Check::Number(_) => "Escribe un número (puedes usar fracciones como 3/4 o e-1). Con decimales, al menos 3.",
        Check::Int(_) => "Escribe solo el número.",
    };
    Ok(json!({
        "id": format!("{}:{}:{}", d.course_id, d.tier, index),
        "index": index,
        "prompt": p.prompt,
        "hint": hint,
        "kind": if matches!(&p.check, Check::Anti(_) | Check::Same(_)) { "expr" } else { "number" },
        "timeLimitSec": limit_sec(&d.course_id, d.tier),
    }))
}

async fn persist(c: &mut PgConnection, d: &Duel) -> Result<(), sqlx::Error> {
    sqlx::query(
        "UPDATE duels SET state = $2, round = $3, score1 = $4, score2 = $5, result = $6, \
         round_start = to_timestamp($7 / 1000.0), round_end = to_timestamp($8 / 1000.0), \
         resolved_at = to_timestamp($9 / 1000.0), ended_at = to_timestamp($10 / 1000.0), \
         started_at = to_timestamp($11 / 1000.0) WHERE id = $1",
    )
    .bind(d.id)
    .bind(&d.state)
    .bind(d.round)
    .bind(d.score1)
    .bind(d.score2)
    .bind(&d.result)
    .bind(d.start_ms)
    .bind(d.end_ms)
    .bind(d.resolved_ms)
    .bind(d.ended_ms)
    .bind(d.started_ms)
    .execute(&mut *c)
    .await?;
    Ok(())
}

async fn record_round(
    c: &mut PgConnection,
    d: &Duel,
    winner: Option<i16>,
    solved_ms: Option<i32>,
) -> Result<(), sqlx::Error> {
    sqlx::query("INSERT INTO duel_rounds (duel_id, n, winner, solved_ms) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING")
        .bind(d.id).bind(d.round).bind(winner).bind(solved_ms).execute(&mut *c).await?;
    Ok(())
}

fn finish_result(rules: Rules, d: &Duel) -> Option<&'static str> {
    let diff = d.score1 - d.score2;
    if d.round < rules.rounds {
        return (diff.abs() > rules.rounds - d.round).then_some(if diff > 0 { "p1" } else { "p2" });
    }
    if diff != 0 {
        return Some(if diff > 0 { "p1" } else { "p2" });
    }
    (d.round >= rules.max_rounds).then_some("draw")
}

async fn advance(
    c: &mut PgConnection,
    rules: Rules,
    d: &mut Duel,
    time: i64,
) -> Result<(), sqlx::Error> {
    let mut changed = false;
    if d.state == "pending" && time >= d.expires_ms {
        d.state = "expired".into();
        changed = true;
    } else if d.state == "active" {
        for _ in 0..10 {
            if d.resolved_ms.is_none() && time >= d.end_ms.unwrap_or(i64::MAX) {
                d.resolved_ms = d.end_ms;
                record_round(c, d, None, None).await?;
                changed = true;
            }
            let Some(resolved) = d.resolved_ms else { break };
            if let Some(result) = finish_result(rules, d) {
                d.state = "finished".into();
                d.result = Some(result.into());
                d.ended_ms = Some(resolved);
                changed = true;
                break;
            }
            let next = resolved + rules.gap_sec * 1000;
            if time < next {
                break;
            }
            d.round += 1;
            d.start_ms = Some(next);
            d.end_ms = Some(next + limit_sec(&d.course_id, d.tier) * 1000);
            d.resolved_ms = None;
            changed = true;
        }
    }
    if changed {
        persist(c, d).await?;
    }
    Ok(())
}

fn start_duel(rules: Rules, d: &mut Duel, time: i64) {
    d.state = "active".into();
    d.round = 1;
    d.started_ms = Some(time);
    let start = time + rules.countdown_sec * 1000;
    d.start_ms = Some(start);
    d.end_ms = Some(start + limit_sec(&d.course_id, d.tier) * 1000);
    d.resolved_ms = None;
}

fn new_seed() -> String {
    let mut bytes = [0u8; 8];
    OsRng.fill_bytes(&mut bytes);
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

async fn insert_duel(
    c: &mut PgConnection,
    rules: Rules,
    time: i64,
    course: &str,
    tier: i16,
    p1: Uuid,
    p1_name: &str,
    p2: Uuid,
    p2_name: &str,
    active: bool,
) -> Result<Duel, sqlx::Error> {
    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO duels (course_id, tier, seed, state, p1, p1_name, p2, p2_name, expires_at) \
         VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7, to_timestamp($8 / 1000.0)) RETURNING id",
    )
    .bind(course)
    .bind(tier)
    .bind(new_seed())
    .bind(p1)
    .bind(p1_name)
    .bind(p2)
    .bind(p2_name)
    .bind(time + rules.invite_ttl_min * 60_000)
    .fetch_one(&mut *c)
    .await?;
    let mut d = lock_duel(c, id).await?.ok_or(sqlx::Error::RowNotFound)?;
    if active {
        start_duel(rules, &mut d, time);
        persist(c, &d).await?;
    }
    Ok(d)
}

async fn names(c: &mut PgConnection, a: Uuid, b: Uuid) -> Result<Vec<(Uuid, String)>, sqlx::Error> {
    sqlx::query_as("SELECT user_id, display_name FROM profiles WHERE user_id = ANY($1::uuid[])")
        .bind(vec![a, b])
        .fetch_all(&mut *c)
        .await
}

async fn view(
    c: &mut PgConnection,
    rules: Rules,
    d: &Duel,
    user: Uuid,
    time: i64,
) -> Result<Value, Error> {
    let you = if d.p1 == Some(user) { 1 } else { 2 };
    let (mine, theirs, opponent_id, opponent_name) = if you == 1 {
        (d.score1, d.score2, d.p2, &d.p2_name)
    } else {
        (d.score2, d.score1, d.p1, &d.p1_name)
    };
    let history: Vec<(i16, Option<i16>, Option<i32>)> = sqlx::query_as(
        "SELECT n, winner, solved_ms FROM duel_rounds WHERE duel_id = $1 ORDER BY n",
    )
    .bind(d.id)
    .fetch_all(&mut *c)
    .await?;
    let history: Vec<Value> = history
        .into_iter()
        .map(|(n, winner, ms)| {
            json!({
                "n": n,
                "winner": winner.map(|w| if w == you { "you" } else { "opponent" }),
                "ms": ms,
            })
        })
        .collect();

    let result = match d.result.as_deref() {
        None => Value::Null,
        Some("draw") => json!("draw"),
        Some("p1") if you == 1 => json!("win"),
        Some("p2") if you == 2 => json!("win"),
        Some(_) => json!("lose"),
    };
    let mut out = json!({
        "id": d.id,
        "courseId": d.course_id,
        "tier": d.tier,
        "state": d.state,
        "serverNow": time,
        "youAreChallenger": you == 1,
        "you": { "id": user, "score": mine },
        "opponent": { "id": opponent_id, "name": opponent_name, "score": theirs },
        "rounds": { "base": rules.rounds, "max": rules.max_rounds, "history": history },
        "round": d.round,
        "phase": "over",
        "result": result,
        "expiresAt": d.expires_ms,
    });
    if d.state == "pending" {
        out["phase"] = json!("pending");
    }
    if d.state == "active" {
        if let Some(resolved) = d.resolved_ms {
            out["phase"] = json!("between");
            out["nextStartsAt"] = json!(resolved + rules.gap_sec * 1000);
        } else if time < d.start_ms.unwrap_or(i64::MAX) {
            out["phase"] = json!("countdown");
            out["startsAt"] = json!(d.start_ms);
        } else {
            out["phase"] = json!("play");
            out["startsAt"] = json!(d.start_ms);
            out["endsAt"] = json!(d.end_ms);
            out["problem"] = public_problem(d, d.round - 1)?;
            let (count, last_wrong): (i32, Option<i64>) = sqlx::query_as(
                "SELECT count(*)::int, max(CASE WHEN NOT correct THEN floor(extract(epoch FROM made_at) * 1000)::bigint END) \
                 FROM duel_attempts WHERE duel_id = $1 AND round = $2 AND user_id = $3",
            ).bind(d.id).bind(d.round).bind(user).fetch_one(&mut *c).await?;
            out["attemptsLeft"] = json!((rules.max_attempts - i64::from(count)).max(0));
            if let Some(last_wrong) = last_wrong {
                let locked_until = last_wrong + rules.lockout_sec * 1000;
                if time < locked_until {
                    out["lockedUntil"] = json!(locked_until);
                }
            }
        }
    }
    Ok(out)
}

async fn advance_pending_for(
    c: &mut PgConnection,
    rules: Rules,
    users: &[Uuid],
    time: i64,
) -> Result<(), Error> {
    for user in users {
        let ids: Vec<Uuid> = sqlx::query_scalar(
            "SELECT id FROM duels WHERE state = 'pending' AND (p1 = $1 OR p2 = $1)",
        )
        .bind(user)
        .fetch_all(&mut *c)
        .await?;
        for id in ids {
            if let Some(mut d) = lock_duel(c, id).await? {
                advance(c, rules, &mut d, time).await?;
            }
        }
    }
    Ok(())
}

pub fn catalog() -> Value {
    json!({ "programs": [
        {
            "id": "ingenieria-computacion", "name": "Cálculo (Ingeniería en Computación)", "badge": "∫",
            "tiers": [
                { "tier": 1, "label": "Básico: polinomios", "seconds": 75 },
                { "tier": 2, "label": "Medio: trigonometría, exponenciales y regla del producto", "seconds": 120 },
                { "tier": 3, "label": "Avanzado: sustitución y por partes", "seconds": 180 }
            ]
        },
        {
            "id": "preescolar", "name": "Conteo (Preescolar)", "badge": "🧸",
            "tiers": [
                { "tier": 1, "label": "Básico: contar y sumar hasta 10", "seconds": 20 },
                { "tier": 2, "label": "Medio: sumar y restar hasta 20", "seconds": 25 },
                { "tier": 3, "label": "Avanzado: faltantes, comparar y grupos", "seconds": 30 }
            ]
        }
    ]})
}

pub async fn challenge(
    pool: &PgPool,
    rules: Rules,
    user: Uuid,
    opponent: Uuid,
    course: &str,
    tier: i16,
) -> Result<Value, Error> {
    check_setup(course, tier)?;
    if user == opponent {
        return Err(conflict("invalid_target", "No puedes retarte a ti mismo."));
    }
    let mut tx = pool.begin().await?;
    lock_users(&mut tx, &[user, opponent]).await?;
    let rows = names(&mut tx, user, opponent).await?;
    let me = rows.iter().find(|r| r.0 == user).map(|r| r.1.as_str());
    let other = rows.iter().find(|r| r.0 == opponent).map(|r| r.1.as_str());
    let me = me.ok_or_else(|| forbidden("profile_required", "Primero crea tu perfil."))?;
    let other = other.ok_or_else(|| not_found("Esa persona no existe."))?;
    if blocked(&mut tx, user, opponent).await? {
        return Err(forbidden("blocked", "No puedes retar a esta persona."));
    }
    let time = now(&mut tx).await?;
    advance_pending_for(&mut tx, rules, &[user, opponent], time).await?;
    if busy(&mut tx, user, None).await? {
        return Err(conflict(
            "already_in_duel",
            "Ya tienes un duelo en curso o un reto pendiente.",
        ));
    }
    if busy(&mut tx, opponent, None).await? {
        return Err(conflict(
            "opponent_busy",
            "Esa persona está en otro duelo. Inténtalo en un momento.",
        ));
    }
    sqlx::query("DELETE FROM duel_queue WHERE user_id = ANY($1::uuid[])")
        .bind(vec![user, opponent])
        .execute(&mut *tx)
        .await?;
    let d = insert_duel(
        &mut tx, rules, time, course, tier, user, me, opponent, other, false,
    )
    .await?;
    let out = view(&mut tx, rules, &d, user, time).await?;
    tx.commit().await?;
    Ok(out)
}

async fn load_for_user(
    c: &mut PgConnection,
    rules: Rules,
    user: Uuid,
    id: Uuid,
) -> Result<(Duel, i64), Error> {
    let mut d = lock_duel(c, id)
        .await?
        .ok_or_else(|| not_found("Ese duelo no existe."))?;
    must_play(&d, user)?;
    let time = now(c).await?;
    advance(c, rules, &mut d, time).await?;
    Ok((d, time))
}

pub async fn get(pool: &PgPool, rules: Rules, user: Uuid, id: Uuid) -> Result<Value, Error> {
    let mut tx = pool.begin().await?;
    let (d, time) = load_for_user(&mut tx, rules, user, id).await?;
    let out = view(&mut tx, rules, &d, user, time).await?;
    tx.commit().await?;
    Ok(out)
}

pub async fn accept(pool: &PgPool, rules: Rules, user: Uuid, id: Uuid) -> Result<Value, Error> {
    let mut tx = pool.begin().await?;
    lock_users(&mut tx, &[user]).await?;
    let (mut d, time) = load_for_user(&mut tx, rules, user, id).await?;
    if d.state != "pending" || d.p2 != Some(user) {
        return Err(conflict("not_pending", "Ese reto ya no está disponible."));
    }
    if busy(&mut tx, user, Some(id)).await? {
        return Err(conflict("already_in_duel", "Ya estás en otro duelo."));
    }
    sqlx::query("DELETE FROM duel_queue WHERE user_id = $1")
        .bind(user)
        .execute(&mut *tx)
        .await?;
    start_duel(rules, &mut d, time);
    persist(&mut tx, &d).await?;
    let out = view(&mut tx, rules, &d, user, time).await?;
    tx.commit().await?;
    Ok(out)
}

pub async fn decline(pool: &PgPool, rules: Rules, user: Uuid, id: Uuid) -> Result<Value, Error> {
    let mut tx = pool.begin().await?;
    let (mut d, _) = load_for_user(&mut tx, rules, user, id).await?;
    if d.state != "pending" || d.p2 != Some(user) {
        return Err(conflict("not_pending", "Ese reto ya no está disponible."));
    }
    d.state = "declined".into();
    persist(&mut tx, &d).await?;
    tx.commit().await?;
    Ok(json!({ "ok": true }))
}

pub async fn cancel(pool: &PgPool, rules: Rules, user: Uuid, id: Uuid) -> Result<Value, Error> {
    let mut tx = pool.begin().await?;
    let (mut d, _) = load_for_user(&mut tx, rules, user, id).await?;
    if d.state != "pending" || d.p1 != Some(user) {
        return Err(conflict("not_pending", "Ese reto ya no se puede cancelar."));
    }
    d.state = "cancelled".into();
    persist(&mut tx, &d).await?;
    tx.commit().await?;
    Ok(json!({ "ok": true }))
}

pub async fn forfeit(pool: &PgPool, rules: Rules, user: Uuid, id: Uuid) -> Result<Value, Error> {
    let mut tx = pool.begin().await?;
    let (mut d, time) = load_for_user(&mut tx, rules, user, id).await?;
    if d.state == "pending" {
        d.state = if d.p1 == Some(user) {
            "cancelled"
        } else {
            "declined"
        }
        .into();
        persist(&mut tx, &d).await?;
    } else if d.state == "active" {
        d.state = "finished".into();
        d.result = Some(if d.p1 == Some(user) { "p2" } else { "p1" }.into());
        d.ended_ms = Some(time);
        persist(&mut tx, &d).await?;
    }
    let out = view(&mut tx, rules, &d, user, time).await?;
    tx.commit().await?;
    Ok(out)
}

pub async fn queue_join(
    pool: &PgPool,
    rules: Rules,
    user: Uuid,
    course: &str,
    tier: i16,
) -> Result<Value, Error> {
    check_setup(course, tier)?;
    let mut tx = pool.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock(727303, hashtext($1))")
        .bind(format!("{course}:{tier}"))
        .execute(&mut *tx)
        .await?;
    lock_users(&mut tx, &[user]).await?;
    let name: Option<String> =
        sqlx::query_scalar("SELECT display_name FROM profiles WHERE user_id = $1")
            .bind(user)
            .fetch_optional(&mut *tx)
            .await?;
    let name = name.ok_or_else(|| forbidden("profile_required", "Primero crea tu perfil."))?;
    let time = now(&mut tx).await?;
    advance_pending_for(&mut tx, rules, &[user], time).await?;
    if busy(&mut tx, user, None).await? {
        return Err(conflict(
            "already_in_duel",
            "Ya tienes un duelo en curso o un reto pendiente.",
        ));
    }
    sqlx::query("DELETE FROM duel_queue WHERE course_id = $1 AND tier = $2 AND created_at < to_timestamp($3 / 1000.0)")
        .bind(course).bind(tier).bind(time - rules.queue_ttl_min * 60_000).execute(&mut *tx).await?;

    for _ in 0..5 {
        let opponent: Option<(Uuid, String)> = sqlx::query_as(
            "SELECT q.user_id, p.display_name FROM duel_queue q JOIN profiles p ON p.user_id = q.user_id \
             WHERE q.course_id = $1 AND q.tier = $2 AND q.user_id <> $3 \
             AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = $3 AND b.blocked_id = q.user_id) \
             OR (b.blocker_id = q.user_id AND b.blocked_id = $3)) \
             ORDER BY q.created_at LIMIT 1",
        ).bind(course).bind(tier).bind(user).fetch_optional(&mut *tx).await?;
        let Some((opponent, opponent_name)) = opponent else {
            break;
        };
        lock_users(&mut tx, &[user, opponent]).await?;
        if busy(&mut tx, opponent, None).await? {
            sqlx::query("DELETE FROM duel_queue WHERE user_id = $1")
                .bind(opponent)
                .execute(&mut *tx)
                .await?;
            continue;
        }
        sqlx::query("DELETE FROM duel_queue WHERE user_id = ANY($1::uuid[])")
            .bind(vec![user, opponent])
            .execute(&mut *tx)
            .await?;
        let d = insert_duel(
            &mut tx,
            rules,
            time,
            course,
            tier,
            opponent,
            &opponent_name,
            user,
            &name,
            true,
        )
        .await?;
        let duel = view(&mut tx, rules, &d, user, time).await?;
        tx.commit().await?;
        return Ok(json!({ "matched": true, "duel": duel }));
    }

    sqlx::query(
        "INSERT INTO duel_queue (user_id, course_id, tier, created_at) \
         VALUES ($1, $2, $3, to_timestamp($4 / 1000.0)) \
         ON CONFLICT (user_id) DO UPDATE SET course_id = EXCLUDED.course_id, tier = EXCLUDED.tier, created_at = EXCLUDED.created_at",
    ).bind(user).bind(course).bind(tier).bind(time).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(json!({ "matched": false }))
}

pub async fn queue_leave(pool: &PgPool, user: Uuid) -> Result<Value, sqlx::Error> {
    sqlx::query("DELETE FROM duel_queue WHERE user_id = $1")
        .bind(user)
        .execute(pool)
        .await?;
    Ok(json!({ "ok": true }))
}

pub async fn current(pool: &PgPool, rules: Rules, user: Uuid) -> Result<Value, Error> {
    let mut tx = pool.begin().await?;
    let time = now(&mut tx).await?;
    let ids: Vec<Uuid> = sqlx::query_scalar(
        "SELECT id FROM duels WHERE state IN ('pending','active') AND (p1 = $1 OR p2 = $1) \
         ORDER BY created_at DESC LIMIT 5",
    )
    .bind(user)
    .fetch_all(&mut *tx)
    .await?;
    let mut mine = Value::Null;
    let mut incoming = Vec::new();
    for id in ids {
        let Some(mut d) = lock_duel(&mut tx, id).await? else {
            continue;
        };
        advance(&mut tx, rules, &mut d, time).await?;
        if d.state == "active" || (d.state == "pending" && d.p1 == Some(user)) {
            if mine.is_null() {
                mine = view(&mut tx, rules, &d, user, time).await?;
            }
        } else if d.state == "pending" {
            incoming.push(json!({
                "id": d.id,
                "from": d.p1_name,
                "courseId": d.course_id,
                "tier": d.tier,
                "expiresAt": d.expires_ms,
            }));
        }
    }
    if mine.is_null() {
        let previous: Option<Uuid> = sqlx::query_scalar(
            "SELECT id FROM duels WHERE state = 'finished' AND (p1 = $1 OR p2 = $1) \
             AND ended_at > to_timestamp($2 / 1000.0) ORDER BY ended_at DESC LIMIT 1",
        )
        .bind(user)
        .bind(time - 120_000)
        .fetch_optional(&mut *tx)
        .await?;
        if let Some(id) = previous {
            if let Some(d) = lock_duel(&mut tx, id).await? {
                mine = view(&mut tx, rules, &d, user, time).await?;
            }
        }
    }
    let queue: Option<(String, i16, i64)> = sqlx::query_as(
        "SELECT course_id, tier, floor(extract(epoch FROM created_at) * 1000)::bigint \
         FROM duel_queue WHERE user_id = $1",
    )
    .bind(user)
    .fetch_optional(&mut *tx)
    .await?;
    let queue = queue.map(|(course_id, tier, since)| {
        json!({
            "courseId": course_id, "tier": tier, "since": since,
        })
    });
    tx.commit().await?;
    Ok(json!({ "serverNow": time, "duel": mine, "incoming": incoming, "queue": queue }))
}

pub async fn history(pool: &PgPool, user: Uuid) -> Result<Value, sqlx::Error> {
    let rows: Vec<(
        Uuid,
        String,
        i16,
        Option<Uuid>,
        String,
        String,
        i16,
        i16,
        String,
        i64,
    )> = sqlx::query_as(
        "SELECT id, course_id, tier, p1, p1_name, p2_name, score1, score2, result, \
         floor(extract(epoch FROM ended_at) * 1000)::bigint \
         FROM duels WHERE state = 'finished' AND (p1 = $1 OR p2 = $1) \
         ORDER BY ended_at DESC LIMIT 10",
    )
    .bind(user)
    .fetch_all(pool)
    .await?;
    let mut wins = 0;
    let mut losses = 0;
    let mut draws = 0;
    let mut recent = Vec::new();
    for (id, course, tier, p1, p1_name, p2_name, score1, score2, result, ended) in rows {
        let is_p1 = p1 == Some(user);
        let result = if result == "draw" {
            "draw"
        } else if (result == "p1") == is_p1 {
            "win"
        } else {
            "lose"
        };
        match result {
            "win" => wins += 1,
            "lose" => losses += 1,
            _ => draws += 1,
        }
        recent.push(json!({
            "id": id,
            "courseId": course,
            "tier": tier,
            "opponent": if is_p1 { p2_name } else { p1_name },
            "you": if is_p1 { score1 } else { score2 },
            "them": if is_p1 { score2 } else { score1 },
            "result": result,
            "endedAt": ended,
        }));
    }
    Ok(json!({ "wins": wins, "losses": losses, "draws": draws, "recent": recent }))
}

pub async fn answer(
    pool: &PgPool,
    rules: Rules,
    user: Uuid,
    id: Uuid,
    round: i16,
    text: &str,
) -> Result<Value, Error> {
    let mut tx = pool.begin().await?;
    let (mut d, time) = load_for_user(&mut tx, rules, user, id).await?;
    let reply = |outcome: &str, extra: Value, duel: Value| {
        let mut out = json!({ "outcome": outcome, "duel": duel });
        if let (Some(dst), Some(src)) = (out.as_object_mut(), extra.as_object()) {
            dst.extend(src.clone());
        }
        out
    };
    if d.state != "active" {
        let duel = view(&mut tx, rules, &d, user, time).await?;
        tx.commit().await?;
        return Ok(reply("over", json!({}), duel));
    }
    if round != d.round || d.resolved_ms.is_some() || time >= d.end_ms.unwrap_or(i64::MAX) {
        let duel = view(&mut tx, rules, &d, user, time).await?;
        tx.commit().await?;
        return Ok(reply("late", json!({}), duel));
    }
    if time < d.start_ms.unwrap_or(i64::MAX) {
        let duel = view(&mut tx, rules, &d, user, time).await?;
        tx.commit().await?;
        return Ok(reply("early", json!({}), duel));
    }
    let (count, last_wrong): (i32, Option<i64>) = sqlx::query_as(
        "SELECT count(*)::int, max(CASE WHEN NOT correct THEN floor(extract(epoch FROM made_at) * 1000)::bigint END) \
         FROM duel_attempts WHERE duel_id = $1 AND round = $2 AND user_id = $3",
    ).bind(d.id).bind(d.round).bind(user).fetch_one(&mut *tx).await?;
    if i64::from(count) >= rules.max_attempts {
        let duel = view(&mut tx, rules, &d, user, time).await?;
        tx.commit().await?;
        return Ok(reply(
            "locked",
            json!({ "message": "Ya no te quedan intentos en esta ronda.", "retryMs": null }),
            duel,
        ));
    }
    if let Some(last_wrong) = last_wrong {
        let until = last_wrong + rules.lockout_sec * 1000;
        if time < until {
            let duel = view(&mut tx, rules, &d, user, time).await?;
            tx.commit().await?;
            return Ok(reply(
                "locked",
                json!({
                    "message": "Espera un momento antes de volver a intentar.",
                    "retryMs": until - time,
                }),
                duel,
            ));
        }
    }

    let units: Vec<u16> = text.encode_utf16().take(200).collect();
    let text = String::from_utf16_lossy(&units);
    let p = problem(&d, d.round - 1)?;
    let correct = match p.check(&text) {
        Ok(correct) => correct,
        Err(message) => {
            let duel = view(&mut tx, rules, &d, user, time).await?;
            tx.commit().await?;
            return Ok(reply("invalid", json!({ "message": message }), duel));
        }
    };
    sqlx::query(
        "INSERT INTO duel_attempts (duel_id, round, user_id, correct, made_at) \
         VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0))",
    )
    .bind(d.id)
    .bind(d.round)
    .bind(user)
    .bind(correct)
    .bind(time)
    .execute(&mut *tx)
    .await?;
    if !correct {
        let duel = view(&mut tx, rules, &d, user, time).await?;
        tx.commit().await?;
        return Ok(reply("wrong", json!({}), duel));
    }
    let side = if d.p1 == Some(user) { 1 } else { 2 };
    if side == 1 {
        d.score1 += 1;
    } else {
        d.score2 += 1;
    }
    d.resolved_ms = Some(time);
    record_round(
        &mut tx,
        &d,
        Some(side),
        Some((time - d.start_ms.unwrap_or(time)) as i32),
    )
    .await?;
    persist(&mut tx, &d).await?;
    advance(&mut tx, rules, &mut d, time).await?;
    let duel = view(&mut tx, rules, &d, user, time).await?;
    tx.commit().await?;
    Ok(reply(
        "correct",
        json!({ "ms": time - d.start_ms.unwrap_or(time) }),
        duel,
    ))
}

pub async fn sweep(pool: &PgPool, rules: Rules) -> Result<u64, sqlx::Error> {
    let time = sqlx::query_scalar::<_, i64>(
        "SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint",
    )
    .fetch_one(pool)
    .await?;
    let expired = sqlx::query(
        "UPDATE duels SET state = 'expired' WHERE state = 'pending' AND expires_at <= to_timestamp($1 / 1000.0)",
    ).bind(time).execute(pool).await?.rows_affected();
    let queue = sqlx::query("DELETE FROM duel_queue WHERE created_at < to_timestamp($1 / 1000.0)")
        .bind(time - rules.queue_ttl_min * 60_000)
        .execute(pool)
        .await?
        .rows_affected();
    Ok(expired + queue)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rules() -> Rules {
        Rules {
            rounds: 3,
            max_rounds: 5,
            countdown_sec: 5,
            gap_sec: 4,
            lockout_sec: 5,
            max_attempts: 10,
            invite_ttl_min: 10,
            queue_ttl_min: 5,
        }
    }

    fn duel(round: i16, score1: i16, score2: i16) -> Duel {
        Duel {
            id: Uuid::nil(),
            course_id: "preescolar".into(),
            tier: 1,
            seed: "semilla".into(),
            state: "active".into(),
            p1: Some(Uuid::nil()),
            p1_name: "A".into(),
            p2: Some(Uuid::max()),
            p2_name: "B".into(),
            score1,
            score2,
            round,
            result: None,
            start_ms: Some(0),
            end_ms: Some(20_000),
            resolved_ms: None,
            expires_ms: 0,
            ended_ms: None,
            started_ms: Some(0),
        }
    }

    #[test]
    fn stops_early_when_the_lead_cannot_be_caught_and_draws_after_two_tiebreaks() {
        assert_eq!(finish_result(rules(), &duel(1, 3, 0)), Some("p1"));
        assert_eq!(finish_result(rules(), &duel(1, 2, 0)), None);
        assert_eq!(finish_result(rules(), &duel(3, 1, 1)), None);
        assert_eq!(finish_result(rules(), &duel(5, 2, 2)), Some("draw"));
    }

    #[test]
    fn public_problem_does_not_expose_the_answer() {
        let p = public_problem(&duel(1, 0, 0), 0).unwrap();
        assert_eq!(
            p.as_object()
                .unwrap()
                .keys()
                .map(String::as_str)
                .collect::<Vec<_>>(),
            ["hint", "id", "index", "kind", "prompt", "timeLimitSec"],
        );
        assert!(!p.to_string().contains("solution"));
    }
}
