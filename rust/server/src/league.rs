//! Ligas por ciclos (port de `services/league.js`).
//! Orden de candados: league_groups y después profiles (por user_id).
use bibliocode_server_lib::time::{cycle_by_id, cycle_of};
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

pub(crate) const CYCLE_DAYS: i64 = 5;
const GROUP_SIZE: usize = 30;
const PROMOTE: usize = 5;
const DEMOTE: usize = 3;
const TOP_LEVEL: i32 = 17 * 3 - 1;

/// (ascensos, descensos) según el tamaño real del grupo.
pub fn rules(n: usize) -> (usize, usize) {
    (
        PROMOTE.min(n * PROMOTE / GROUP_SIZE),
        DEMOTE.min(n * DEMOTE / GROUP_SIZE),
    )
}

/// Nivel nuevo de quien quedó en el puesto `i` (desde 0) de `n`.
pub fn next_level(level: i32, xp: i64, i: usize, n: usize) -> i32 {
    let (up, down) = rules(n);
    // Sin EXP se baja siempre; con EXP decide el puesto.
    let step = if xp == 0 {
        -1
    } else if i < up {
        1
    } else if i + down >= n {
        -1
    } else {
        0
    };
    (level + step).clamp(0, TOP_LEVEL)
}

fn kind(from: i64, to: i64) -> &'static str {
    if to > from {
        "up"
    } else if to < from {
        "down"
    } else {
        "stay"
    }
}

pub(crate) async fn place_in_group(
    c: &mut PgConnection,
    level: i32,
    cycle: i64,
) -> sqlx::Result<i64> {
    let found: Option<i64> = sqlx::query_scalar(
        "SELECT id FROM league_groups WHERE cycle = $1::int AND level = $2::int AND size < capacity AND settled_at IS NULL
         ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED")
        .bind(cycle).bind(level).fetch_optional(&mut *c).await?;
    let id = match found {
        Some(id) => id,
        None => sqlx::query_scalar("INSERT INTO league_groups (cycle, level, capacity) VALUES ($1::int, $2::int, $3::int) RETURNING id")
            .bind(cycle).bind(level).bind(GROUP_SIZE as i32).fetch_one(&mut *c).await?,
    };
    sqlx::query("UPDATE league_groups SET size = size + 1 WHERE id = $1")
        .bind(id)
        .execute(&mut *c)
        .await?;
    Ok(id)
}

async fn settle_group(c: &mut PgConnection, group: i64, cur: i64) -> sqlx::Result<()> {
    let g: Option<(i64, bool)> = sqlx::query_as(
        "SELECT cycle::bigint, settled_at IS NOT NULL FROM league_groups WHERE id = $1 FOR UPDATE",
    )
    .bind(group)
    .fetch_optional(&mut *c)
    .await?;
    let Some((cycle, false)) = g else {
        return Ok(());
    };
    if cycle >= cur {
        return Ok(());
    }
    let mut rows: Vec<(Uuid, i64, i32, i64)> = sqlx::query_as(
        "SELECT user_id, cycle_xp::bigint, league_level::int, (extract(epoch FROM created_at) * 1000000)::bigint
           FROM profiles WHERE league_group = $1 ORDER BY user_id FOR NO KEY UPDATE")
        .bind(group).fetch_all(&mut *c).await?;
    rows.sort_by(|a, b| b.1.cmp(&a.1).then(a.3.cmp(&b.3)).then(a.0.cmp(&b.0)));
    let n = rows.len();
    for (i, &(user, xp, level, _)) in rows.iter().enumerate() {
        let to = next_level(level, xp, i, n);
        let result = json!({ "cycle": cycle, "from": level, "to": to, "kind": kind(level.into(), to.into()), "rank": i + 1, "xp": xp, "size": n, "missed": 0 });
        sqlx::query("UPDATE profiles SET league_level = $2::int, league_settled = true, last_result = $3::jsonb WHERE user_id = $1")
            .bind(user).bind(to).bind(result.to_string()).execute(&mut *c).await?;
    }
    sqlx::query("UPDATE league_groups SET settled_at = now() WHERE id = $1")
        .bind(group)
        .execute(&mut *c)
        .await?;
    Ok(())
}

#[derive(sqlx::FromRow)]
pub(crate) struct Profile {
    group: i64,
    pub(crate) cycle: i64,
    settled: bool,
    level: i32,
    xp: i64,
    result: Option<String>,
}

const PROFILE: &str = "SELECT league_group AS \"group\", league_cycle::bigint AS cycle, league_settled AS settled,
    league_level::int AS level, cycle_xp::bigint AS xp, last_result::text AS result FROM profiles WHERE user_id = $1";

/// Deja el perfil en un grupo del ciclo actual, liquidando antes el anterior.
pub(crate) async fn ensure_current(
    c: &mut PgConnection,
    user: Uuid,
    cur: i64,
) -> sqlx::Result<Option<Profile>> {
    let Some(peek) = sqlx::query_as::<_, Profile>(PROFILE)
        .bind(user)
        .fetch_optional(&mut *c)
        .await?
    else {
        return Ok(None);
    };
    if peek.cycle < cur || peek.settled {
        settle_group(c, peek.group, cur).await?;
    }
    let locked = format!("{PROFILE} FOR NO KEY UPDATE");
    let Some(row) = sqlx::query_as::<_, Profile>(&locked)
        .bind(user)
        .fetch_optional(&mut *c)
        .await?
    else {
        return Ok(None);
    };
    if row.cycle >= cur && !row.settled {
        return Ok(Some(row));
    }
    let target = cur.max(row.cycle + i64::from(row.settled));
    let missed = (target - (row.cycle + 1)).max(0);
    let level = (row.level - missed.min(3) as i32).max(0);
    let group = place_in_group(c, level, target).await?;
    let mut result: Option<Value> = row
        .result
        .as_deref()
        .and_then(|s| serde_json::from_str(s).ok());
    if let Some(r) = result.as_mut() {
        if missed > 0 && r["cycle"].as_i64() == Some(row.cycle) {
            r["to"] = level.into();
            r["missed"] = missed.min(3).into();
            r["kind"] = kind(r["from"].as_i64().unwrap_or(0), level.into()).into();
        }
    }
    let result = result.map(|r| r.to_string());
    sqlx::query("UPDATE profiles SET league_level = $2::int, league_cycle = $3::int, league_group = $4, league_settled = false, cycle_xp = 0, last_result = $5::jsonb WHERE user_id = $1")
        .bind(user).bind(level).bind(target).bind(group).bind(&result).execute(&mut *c).await?;
    Ok(Some(Profile {
        group,
        cycle: target,
        settled: false,
        level,
        xp: 0,
        result,
    }))
}

#[derive(sqlx::FromRow)]
struct Member {
    id: Uuid,
    name: String,
    username: String,
    country: String,
    avatar: String,
    xp: i64,
    blocked: bool,
}

pub(crate) async fn view(c: &mut PgConnection, user: Uuid, p: Profile) -> sqlx::Result<Value> {
    let members: Vec<Member> = sqlx::query_as(
        "SELECT p.user_id AS id, p.display_name AS name, p.username, p.country::text AS country, p.avatar::text AS avatar, p.cycle_xp::bigint AS xp,
                EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id = $2 AND b.blocked_id = p.user_id) AS blocked
           FROM profiles p WHERE p.league_group = $1 ORDER BY p.cycle_xp DESC, p.created_at, p.user_id")
        .bind(p.group).bind(user).fetch_all(&mut *c).await?;
    let n = members.len();
    let (up, down) = rules(n);
    let rank = members
        .iter()
        .position(|m| m.id == user)
        .map_or(0, |i| i + 1);
    let list: Vec<Value> = members.into_iter().enumerate().map(|(i, m)| json!({
        "id": m.id.to_string(), "name": m.name, "username": m.username, "country": m.country,
        "avatar": serde_json::from_str::<Value>(&m.avatar).unwrap_or(Value::Null),
        "xp": m.xp, "rank": i + 1, "me": m.id == user, "blocked": m.blocked,
    })).collect();
    let cycle = cycle_by_id(p.cycle, CYCLE_DAYS);
    let div = ["III", "II", "I"][(p.level % 3) as usize];
    Ok(json!({
        "level": p.level, "idx": p.level / 3, "div": div,
        "cycle": { "id": cycle.id, "days": cycle.days, "startsAt": cycle.starts_at, "endsAt": cycle.ends_at },
        "cycleXp": p.xp,
        "group": { "id": p.group.to_string(), "size": n, "promote": up, "demote": down, "rank": rank, "members": list },
        "result": p.result.and_then(|s| serde_json::from_str::<Value>(&s).ok()),
    }))
}

/// `None` si la persona aún no tiene perfil. La hora la pone la base de datos.
pub async fn mine(pool: &PgPool, user: Uuid) -> sqlx::Result<Option<Value>> {
    let mut tx = pool.begin().await?;
    let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint")
        .fetch_one(&mut *tx)
        .await?;
    let out = match ensure_current(&mut tx, user, cycle_of(now, CYCLE_DAYS)).await? {
        Some(p) => Some(view(&mut tx, user, p).await?),
        None => None,
    };
    tx.commit().await?;
    Ok(out)
}

/// Liquida grupos vencidos por lotes; varios workers pueden ejecutarlo sin duplicar trabajo.
pub async fn settle_due(pool: &PgPool, batch: i64) -> sqlx::Result<u64> {
    let batch = batch.clamp(1, 500);
    let mut total = 0;
    loop {
        let mut tx = pool.begin().await?;
        let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint")
            .fetch_one(&mut *tx)
            .await?;
        let current = cycle_of(now, CYCLE_DAYS);
        let groups: Vec<i64> = sqlx::query_scalar(
            "SELECT id FROM league_groups WHERE cycle < $1 AND settled_at IS NULL ORDER BY id LIMIT $2 FOR UPDATE SKIP LOCKED",
        )
        .bind(current)
        .bind(batch)
        .fetch_all(&mut *tx)
        .await?;
        let seen = groups.len() as u64;
        for group in groups {
            settle_group(&mut tx, group, current).await?;
        }
        tx.commit().await?;
        total += seen;
        if seen < batch as u64 {
            break;
        }
    }
    Ok(total)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reglas_de_ascenso() {
        assert_eq!(rules(30), (5, 3));
        assert_eq!(rules(1), (0, 0));
        assert_eq!(next_level(4, 100, 0, 30), 5);
        assert_eq!(next_level(4, 100, 29, 30), 3);
        assert_eq!(next_level(4, 100, 10, 30), 4);
        assert_eq!(next_level(4, 0, 0, 1), 3);
        assert_eq!(next_level(0, 0, 0, 1), 0);
    }
}
