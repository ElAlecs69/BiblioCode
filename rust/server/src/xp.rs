//! EXP (port parcial de `services/xp.js`): ganar EXP y series para las gráficas.
use crate::{
    league::{ensure_current, CYCLE_DAYS},
    profile::CreateError as Error,
};
use bibliocode_server_lib::{
    errors::HttpError,
    time::{add_days, cycle_of, cycle_start, is_ymd, ymd, DAY_MS},
};
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool};
use std::collections::{BTreeMap, BTreeSet, HashMap};
use uuid::Uuid;

/// Particiones del mes actual y los dos siguientes. Deben existir antes de guardar EXP:
/// si las filas caen en la partición por defecto, luego ya no se puede crear la del mes.
pub async fn ensure_partitions(pool: &PgPool) {
    for i in 0..3i32 {
        let done = sqlx::query("SELECT bc_ensure_xp_partition((date_trunc('month', now() AT TIME ZONE 'UTC') + make_interval(months => $1))::date)")
            .bind(i).execute(pool).await;
        if let Err(e) = done {
            eprintln!("[xp] partición: {e}");
        }
    }
}

// Aporte al clan. El candado del clan va ANTES que el del miembro.
async fn credit_clan(c: &mut PgConnection, user: Uuid, n: i64, cycle: i64) -> sqlx::Result<()> {
    let updated: Option<Uuid> = sqlx::query_scalar(
        "UPDATE clans SET cycle_xp = CASE WHEN cycle_id = $2::int THEN cycle_xp + $3::int ELSE $3::int END, cycle_id = $2::int
          WHERE id = (SELECT clan_id FROM clan_members WHERE user_id = $1) AND cycle_id <= $2::int RETURNING id")
        .bind(user).bind(cycle).bind(n).fetch_optional(&mut *c).await?;
    let Some(clan) = updated else { return Ok(()) };
    sqlx::query(
        "UPDATE clan_members SET cycle_xp = CASE WHEN cycle_id = $3::int THEN cycle_xp + $4::int ELSE $4::int END, cycle_id = $3::int
          WHERE user_id = $1 AND clan_id = $2")
        .bind(user).bind(clan).bind(cycle).bind(n).execute(&mut *c).await?;
    Ok(())
}

async fn once(
    pool: &PgPool,
    user: Uuid,
    device: &str,
    seq: i64,
    xp: i64,
    max_day: i64,
) -> sqlx::Result<Option<Value>> {
    let mut tx = pool.begin().await?;
    let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint")
        .fetch_one(&mut *tx)
        .await?;
    // Deja el perfil bloqueado y en el ciclo vigente.
    let Some(p) = ensure_current(&mut tx, user, cycle_of(now, CYCLE_DAYS)).await? else {
        return Ok(None);
    };
    let (total, cycle_xp, day): (i64, i64, String) = sqlx::query_as(
        "SELECT xp_total::bigint, cycle_xp::bigint, to_char(to_timestamp($2::bigint / 1000.0) AT TIME ZONE tz, 'YYYY-MM-DD')
           FROM profiles WHERE user_id = $1")
        .bind(user).bind(now).fetch_one(&mut *tx).await?;

    // Idempotencia: solo se acepta un lote MAYOR al último visto de ese dispositivo.
    let fresh: Option<i32> = sqlx::query_scalar(
        "INSERT INTO xp_cursors (user_id, device_id, last_seq) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, device_id) DO UPDATE SET last_seq = EXCLUDED.last_seq, updated_at = now()
         WHERE xp_cursors.last_seq < EXCLUDED.last_seq RETURNING 1")
        .bind(user).bind(device).bind(seq).fetch_optional(&mut *tx).await?;

    let before: i64 = sqlx::query_scalar::<_, i64>(
        "SELECT xp::bigint FROM xp_daily WHERE user_id = $1 AND day = $2::date",
    )
    .bind(user)
    .bind(&day)
    .fetch_optional(&mut *tx)
    .await?
    .unwrap_or(0);

    let duplicate = fresh.is_none();
    // Tope diario: el excedente se descarta.
    let credited = if duplicate {
        0
    } else {
        xp.min(max_day - before).max(0)
    };
    if credited > 0 {
        sqlx::query(
            "INSERT INTO xp_daily (user_id, day, xp) VALUES ($1, $2::date, $3::int)
                     ON CONFLICT (user_id, day) DO UPDATE SET xp = xp_daily.xp + EXCLUDED.xp",
        )
        .bind(user)
        .bind(&day)
        .bind(credited)
        .execute(&mut *tx)
        .await?;
        sqlx::query("UPDATE profiles SET xp_total = xp_total + $2::int, cycle_xp = cycle_xp + $2::int WHERE user_id = $1")
            .bind(user).bind(credited).execute(&mut *tx).await?;
        credit_clan(&mut tx, user, credited, p.cycle).await?;
    }
    tx.commit().await?;
    Ok(Some(json!({
        "xpTotal": total + credited, "cycleXp": cycle_xp + credited, "credited": credited,
        "duplicate": duplicate, "capped": !duplicate && credited < xp, "todayXp": before + credited,
    })))
}

/// `None` si no hay perfil. Reintenta hasta 3 veces ante interbloqueos o fallos de serialización.
pub async fn credit(
    pool: &PgPool,
    user: Uuid,
    device: &str,
    seq: i64,
    xp: i64,
    max_day: i64,
) -> sqlx::Result<Option<Value>> {
    let mut attempt = 0;
    loop {
        match once(pool, user, device, seq, xp, max_day).await {
            Err(sqlx::Error::Database(e))
                if attempt < 3 && matches!(e.code().as_deref(), Some("40001" | "40P01")) =>
            {
                tokio::time::sleep(std::time::Duration::from_millis(15 << attempt)).await;
                attempt += 1;
            }
            other => return other,
        }
    }
}

const SERIES: &str = "
WITH p AS (SELECT (now() AT TIME ZONE tz)::date AS today FROM profiles WHERE user_id = $1),
r AS (SELECT x.day, x.xp FROM xp_daily x, p
       WHERE x.user_id = $1 AND x.day BETWEEN make_date(extract(year FROM p.today)::int - 2, 1, 1) AND p.today),
d AS (SELECT p.today - i AS k, COALESCE(r.xp, 0) AS v
        FROM p CROSS JOIN generate_series(0, 6) i LEFT JOIN r ON r.day = p.today - i),
m AS (SELECT to_char(date_trunc('month', p.today::timestamp) - make_interval(months => i), 'YYYY-MM') AS k
        FROM p, generate_series(0, 11) i),
mv AS (SELECT m.k, COALESCE(sum(r.xp), 0) AS v FROM m LEFT JOIN r ON to_char(r.day, 'YYYY-MM') = m.k GROUP BY m.k),
y AS (SELECT (extract(year FROM p.today)::int - i)::text AS k FROM p, generate_series(0, 2) i),
yv AS (SELECT y.k, COALESCE(sum(r.xp), 0) AS v FROM y LEFT JOIN r ON to_char(r.day, 'YYYY') = y.k GROUP BY y.k)
SELECT jsonb_build_object(
  'today', to_char(p.today, 'YYYY-MM-DD'),
  'day', (SELECT jsonb_build_object('keys', jsonb_agg(to_char(k, 'YYYY-MM-DD') ORDER BY k), 'vals', jsonb_agg(v ORDER BY k)) FROM d),
  'month', (SELECT jsonb_build_object('keys', jsonb_agg(k ORDER BY k), 'vals', jsonb_agg(v ORDER BY k)) FROM mv),
  'year', (SELECT jsonb_build_object('keys', jsonb_agg(k ORDER BY k), 'vals', jsonb_agg(v ORDER BY k)) FROM yv),
  'periods', jsonb_build_object(
    'day', (SELECT COALESCE(sum(xp), 0) FROM r WHERE day = p.today),
    'month', (SELECT COALESCE(sum(xp), 0) FROM r WHERE to_char(day, 'YYYY-MM') = to_char(p.today, 'YYYY-MM')),
    'year', (SELECT COALESCE(sum(xp), 0) FROM r WHERE to_char(day, 'YYYY') = to_char(p.today, 'YYYY')))
)::text FROM p";

/// `None` si no hay perfil.
pub async fn series(pool: &PgPool, user: Uuid) -> sqlx::Result<Option<Value>> {
    let row: Option<String> = sqlx::query_scalar(SERIES)
        .bind(user)
        .fetch_optional(pool)
        .await?;
    Ok(row.and_then(|s| serde_json::from_str(&s).ok()))
}

const HISTORY_DAYS: i64 = 1100;
const MAX_IMPORT: i64 = 200_000;

fn fail(status: u16, code: &str, message: &str) -> Error {
    Error::Http(HttpError::new(status, code, message))
}
fn out_of_range() -> Error {
    fail(
        400,
        "invalid_history",
        "El historial tiene fechas fuera de rango.",
    )
}

// Las particiones de los meses importados deben existir antes de insertar.
async fn history_partitions(pool: &PgPool, history: &BTreeMap<String, i64>) -> Result<(), Error> {
    let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint")
        .fetch_one(pool)
        .await?;
    let (low, high) = (
        ymd(now - (HISTORY_DAYS + 62) * DAY_MS),
        ymd(now + 62 * DAY_MS),
    );
    if history.keys().any(|d| !is_ymd(d)) {
        return Err(out_of_range());
    }
    let months: BTreeSet<String> = history.keys().map(|d| format!("{}-01", &d[..7])).collect();
    for month in months {
        if month < low || month > high {
            return Err(out_of_range());
        }
        let done = sqlx::query("SELECT bc_ensure_xp_partition($1::date)")
            .bind(&month)
            .execute(pool)
            .await;
        match done {
            Err(sqlx::Error::Database(e)) if e.code().as_deref() == Some("42P07") => {} // otro proceso la creó
            Err(e) => return Err(e.into()),
            Ok(_) => {}
        }
    }
    Ok(())
}

async fn import_once(
    pool: &PgPool,
    user: Uuid,
    history: &BTreeMap<String, i64>,
    max_day: i64,
) -> Result<Value, Error> {
    let no_profile = || fail(403, "profile_required", "Primero crea tu perfil.");
    let mut tx = pool.begin().await?;
    let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint")
        .fetch_one(&mut *tx)
        .await?;
    let p = ensure_current(&mut tx, user, cycle_of(now, CYCLE_DAYS))
        .await?
        .ok_or_else(no_profile)?;
    let (imported, today): (bool, String) = sqlx::query_as(
        "SELECT imported_at IS NOT NULL, to_char(to_timestamp($2::bigint / 1000.0) AT TIME ZONE tz, 'YYYY-MM-DD')
           FROM profiles WHERE user_id = $1")
        .bind(user).bind(now).fetch_one(&mut *tx).await?;
    if imported {
        return Err(fail(
            409,
            "already_imported",
            "Tu progreso anterior ya se importó.",
        ));
    }
    let oldest = add_days(&today, -HISTORY_DAYS).ok_or_else(out_of_range)?;
    if history.keys().any(|d| *d > today || *d < oldest) {
        return Err(out_of_range());
    }

    let dates: Vec<String> = history.keys().cloned().collect();
    let have: HashMap<String, i64> = sqlx::query_as::<_, (String, i64)>(
        "SELECT to_char(day, 'YYYY-MM-DD'), xp::bigint FROM xp_daily WHERE user_id = $1 AND day = ANY($2::text[]::date[])")
        .bind(user).bind(&dates).fetch_all(&mut *tx).await?.into_iter().collect();

    let cycle_from = ymd(cycle_start(p.cycle, CYCLE_DAYS));
    let (mut days, mut amounts) = (Vec::new(), Vec::new());
    let (mut total, mut in_cycle) = (0i64, 0i64);
    for (day, &xp) in history {
        let give = xp.min(max_day - have.get(day).copied().unwrap_or(0)).max(0);
        if give == 0 {
            continue;
        }
        days.push(day.clone());
        amounts.push(give as i32);
        total += give;
        if *day >= cycle_from {
            in_cycle += give;
        }
    }
    if total > MAX_IMPORT {
        return Err(fail(
            400,
            "history_too_large",
            "El historial supera el máximo permitido.",
        ));
    }
    if !days.is_empty() {
        sqlx::query("INSERT INTO xp_daily (user_id, day, xp) SELECT $1, unnest($2::text[])::date, unnest($3::int[])
                     ON CONFLICT (user_id, day) DO UPDATE SET xp = xp_daily.xp + EXCLUDED.xp")
            .bind(user).bind(&days).bind(&amounts).execute(&mut *tx).await?;
    }
    let (xp_total, cycle_xp): (i64, i64) = sqlx::query_as(
        "UPDATE profiles SET xp_total = xp_total + $2::int, cycle_xp = cycle_xp + $3::int, imported_at = now()
          WHERE user_id = $1 RETURNING xp_total::bigint, cycle_xp::bigint")
        .bind(user).bind(total).bind(in_cycle).fetch_one(&mut *tx).await?;
    if in_cycle > 0 {
        credit_clan(&mut tx, user, in_cycle, p.cycle).await?;
    }
    tx.commit().await?;
    Ok(json!({ "xpTotal": xp_total, "cycleXp": cycle_xp, "credited": total }))
}

/// Una sola vez por perfil: convierte el progreso de invitado en EXP, con los mismos topes diarios.
pub async fn import(
    pool: &PgPool,
    user: Uuid,
    history: &BTreeMap<String, i64>,
    max_day: i64,
) -> Result<Value, Error> {
    history_partitions(pool, history).await?;
    let mut attempt = 0;
    loop {
        match import_once(pool, user, history, max_day).await {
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
