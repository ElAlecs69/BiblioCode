//! `meView`: todo lo que el cliente necesita al arrancar.
use crate::league::{ensure_current, place_in_group, view, CYCLE_DAYS};
use bibliocode_server_lib::{
    errors::HttpError,
    text::name_key,
    time::{cycle_of, DAY_MS},
};
use serde_json::Value;
use sqlx::PgPool;
use uuid::Uuid;

const USER: &str = "SELECT jsonb_build_object('id', id, 'email', email, 'name', name, 'picture', picture)::text FROM users WHERE id = $1";

const OWN: &str = "SELECT jsonb_build_object(
    'id', p.user_id, 'username', p.username, 'displayName', p.display_name, 'country', trim(p.country), 'tz', p.tz,
    'avatar', p.avatar, 'createdAt', (extract(epoch FROM p.created_at) * 1000)::bigint, 'xpTotal', p.xp_total,
    'stats', p.stats, 'importedXp', p.imported_at IS NOT NULL,
    'counts', jsonb_build_object(
        'following', (SELECT count(*) FROM follows WHERE follower_id = $1),
        'followers', (SELECT count(*) FROM follows WHERE followee_id = $1),
        'blocked', (SELECT count(*) FROM blocks WHERE blocker_id = $1)),
    'clan', (SELECT jsonb_build_object('id', cl.id, 'name', cl.name, 'emoji', cl.emoji, 'color', cl.color,
                    'n', cl.member_count, 'leader', cl.leader_id = $1)
               FROM clan_members m JOIN clans cl ON cl.id = m.clan_id WHERE m.user_id = $1)
  )::text FROM profiles p WHERE p.user_id = $1";

fn parse(s: &str) -> Value {
    serde_json::from_str(s).unwrap_or(Value::Null)
}

async fn once(pool: &PgPool, user: Uuid) -> sqlx::Result<Option<Value>> {
    let mut tx = pool.begin().await?;
    let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint")
        .fetch_one(&mut *tx)
        .await?;
    let Some(u) = sqlx::query_scalar::<_, String>(USER)
        .bind(user)
        .fetch_optional(&mut *tx)
        .await?
    else {
        return Ok(None);
    };
    let mut out = serde_json::json!({ "user": parse(&u), "profile": null, "serverTime": now });
    if let Some(row) = ensure_current(&mut tx, user, cycle_of(now, CYCLE_DAYS)).await? {
        let own: String = sqlx::query_scalar(OWN)
            .bind(user)
            .fetch_one(&mut *tx)
            .await?;
        out["profile"] = parse(&own);
        out["league"] = view(&mut tx, user, row).await?;
    }
    tx.commit().await?;
    Ok(Some(out))
}

/// Reintenta hasta 3 veces ante interbloqueos o fallos de serialización.
pub async fn me(pool: &PgPool, user: Uuid) -> sqlx::Result<Option<Value>> {
    let mut attempt = 0;
    loop {
        match once(pool, user).await {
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

pub struct NewProfile {
    pub username: String,
    pub display_name: String,
    pub country: String,
    pub tz: Option<String>,
    pub avatar: Value,
}

pub enum CreateError {
    Http(HttpError),
    Db(sqlx::Error),
}
impl From<sqlx::Error> for CreateError {
    fn from(e: sqlx::Error) -> Self {
        Self::Db(e)
    }
}

async fn check_tz(pool: &PgPool, tz: String) -> Result<String, CreateError> {
    let found: Option<i32> = sqlx::query_scalar("SELECT 1 FROM pg_timezone_names WHERE name = $1")
        .bind(&tz)
        .fetch_optional(pool)
        .await?;
    match found {
        Some(_) => Ok(tz),
        None => Err(CreateError::Http(HttpError::new(
            400,
            "invalid_tz",
            "Zona horaria no válida.",
        ))),
    }
}

/// Crear el perfil y entrar a la liga es una sola transacción.
pub async fn create(pool: &PgPool, user: Uuid, p: NewProfile) -> Result<(), CreateError> {
    let fail = |status: u16, code: &'static str, message: &'static str| {
        Err(CreateError::Http(HttpError::new(status, code, message)))
    };
    let tz = match p.tz {
        None => "UTC".to_string(),
        Some(tz) => check_tz(pool, tz).await?,
    };
    let mut tx = pool.begin().await?;
    let status: Option<String> =
        sqlx::query_scalar("SELECT status FROM users WHERE id = $1 FOR NO KEY UPDATE")
            .bind(user)
            .fetch_optional(&mut *tx)
            .await?;
    if status.as_deref() != Some("active") {
        return fail(403, "account_disabled", "Esta cuenta no está disponible.");
    }
    let exists: Option<i32> = sqlx::query_scalar("SELECT 1 FROM profiles WHERE user_id = $1")
        .bind(user)
        .fetch_optional(&mut *tx)
        .await?;
    if exists.is_some() {
        return fail(409, "profile_exists", "Ya tienes un perfil.");
    }
    let now: i64 = sqlx::query_scalar("SELECT (extract(epoch FROM now()) * 1000)::bigint")
        .fetch_one(&mut *tx)
        .await?;
    let cur = cycle_of(now, CYCLE_DAYS);
    let group = place_in_group(&mut tx, 0, cur).await?;
    let inserted = sqlx::query("INSERT INTO profiles (user_id, username, display_name, name_key, country, tz, avatar, league_cycle, league_group)
                                VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::int, $9)")
        .bind(user).bind(&p.username).bind(&p.display_name).bind(name_key(&p.display_name))
        .bind(&p.country).bind(&tz).bind(p.avatar.to_string()).bind(cur).bind(group)
        .execute(&mut *tx).await;
    match inserted {
        Err(sqlx::Error::Database(e)) if e.constraint() == Some("profiles_username_key") => fail(
            409,
            "username_taken",
            "Ese usuario ya está en uso. Prueba con otro.",
        ),
        Err(e) => Err(e.into()),
        Ok(_) => Ok(tx.commit().await?),
    }
}

/// Campos a cambiar; `None` deja el valor como está.
pub struct Patch {
    pub username: Option<String>,
    pub display_name: Option<String>,
    pub country: Option<String>,
    pub tz: Option<String>,
    pub avatar: Option<Value>,
}

pub async fn patch(pool: &PgPool, user: Uuid, p: Patch) -> Result<(), CreateError> {
    let fail = |status: u16, code: &'static str, message: &'static str| {
        Err(CreateError::Http(HttpError::new(status, code, message)))
    };
    let tz = match p.tz {
        None => None,
        Some(tz) => Some(check_tz(pool, tz).await?),
    };
    let mut tx = pool.begin().await?;
    let row: Option<(String, Option<i64>, i64)> = sqlx::query_as(
        "SELECT username::text, (extract(epoch FROM username_changed_at) * 1000)::bigint, (extract(epoch FROM now()) * 1000)::bigint
           FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE")
        .bind(user).fetch_optional(&mut *tx).await?;
    let Some((current, last, now)) = row else {
        return fail(403, "profile_required", "Primero crea tu perfil.");
    };
    let username = p.username.filter(|u| *u != current);
    if username.is_some() && last.is_some_and(|last| now - last < 7 * DAY_MS) {
        return fail(
            409,
            "username_cooldown",
            "Solo puedes cambiar tu usuario una vez cada 7 días.",
        );
    }
    let key = p.display_name.as_deref().map(name_key);
    let updated = sqlx::query(
        "UPDATE profiles SET
            username = COALESCE($2, username),
            username_changed_at = CASE WHEN $2::text IS NULL THEN username_changed_at ELSE now() END,
            display_name = COALESCE($3, display_name),
            name_key = COALESCE($4, name_key),
            country = COALESCE($5, country),
            tz = COALESCE($6, tz),
            avatar = COALESCE($7::jsonb, avatar)
          WHERE user_id = $1")
        .bind(user).bind(username).bind(p.display_name).bind(key).bind(p.country).bind(tz)
        .bind(p.avatar.map(|a| a.to_string()))
        .execute(&mut *tx).await;
    match updated {
        Err(sqlx::Error::Database(e)) if e.constraint() == Some("profiles_username_key") => fail(
            409,
            "username_taken",
            "Ese usuario ya está en uso. Prueba con otro.",
        ),
        Err(e) => Err(e.into()),
        Ok(_) => Ok(tx.commit().await?),
    }
}

/// Estadísticas cosméticas: las informa el cliente y NO afectan a ligas ni clanes. `false` si no hay perfil.
pub async fn put_stats(pool: &PgPool, user: Uuid, stats: &Value) -> sqlx::Result<bool> {
    let done = sqlx::query("UPDATE profiles SET stats = $2::jsonb WHERE user_id = $1")
        .bind(user)
        .bind(stats.to_string())
        .execute(pool)
        .await?;
    Ok(done.rows_affected() > 0)
}

async fn delete_once(pool: &PgPool, user: Uuid) -> sqlx::Result<Option<bool>> {
    let mut tx = pool.begin().await?;
    let group: Option<i64> =
        sqlx::query_scalar("SELECT league_group FROM profiles WHERE user_id = $1")
            .bind(user)
            .fetch_optional(&mut *tx)
            .await?;

    if let Some(group) = group {
        sqlx::query("SELECT id FROM league_groups WHERE id = $1 FOR UPDATE")
            .bind(group)
            .fetch_optional(&mut *tx)
            .await?;
        let locked_group: Option<i64> = sqlx::query_scalar(
            "SELECT league_group FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE",
        )
        .bind(user)
        .fetch_optional(&mut *tx)
        .await?;
        if locked_group != Some(group) {
            return Ok(None);
        }

        if let Some(clan) =
            sqlx::query_scalar::<_, Uuid>("SELECT clan_id FROM clan_members WHERE user_id = $1")
                .bind(user)
                .fetch_optional(&mut *tx)
                .await?
        {
            let leader: Option<Uuid> =
                sqlx::query_scalar("SELECT leader_id FROM clans WHERE id = $1 FOR NO KEY UPDATE")
                    .bind(clan)
                    .fetch_optional(&mut *tx)
                    .await?;
            if let Some(leader) = leader {
                let member: Option<(i32, i32)> = sqlx::query_as(
                    "SELECT cycle_id::int, cycle_xp::int FROM clan_members WHERE user_id = $1 AND clan_id = $2 FOR UPDATE",
                )
                .bind(user)
                .bind(clan)
                .fetch_optional(&mut *tx)
                .await?;
                if let Some((member_cycle, member_xp)) = member {
                    if leader == user {
                        sqlx::query("DELETE FROM clans WHERE id = $1")
                            .bind(clan)
                            .execute(&mut *tx)
                            .await?;
                    } else {
                        sqlx::query("DELETE FROM clan_members WHERE user_id = $1")
                            .bind(user)
                            .execute(&mut *tx)
                            .await?;
                        sqlx::query(
                            "UPDATE clans SET cycle_xp = GREATEST(0, cycle_xp - $2) WHERE id = $1 AND cycle_id = $3",
                        )
                        .bind(clan)
                        .bind(member_xp)
                        .bind(member_cycle)
                        .execute(&mut *tx)
                        .await?;
                    }
                }
            }
        }

        sqlx::query(
            "UPDATE league_groups SET size = size - 1 WHERE id = $1 AND settled_at IS NULL AND size > 0",
        )
        .bind(group)
        .execute(&mut *tx)
        .await?;
    }

    let deleted = sqlx::query("DELETE FROM users WHERE id = $1")
        .bind(user)
        .execute(&mut *tx)
        .await?
        .rows_affected()
        > 0;
    tx.commit().await?;
    Ok(Some(deleted))
}

/// Deletes the account and its dependent data, dissolving a clan when its founder leaves.
pub async fn delete_account(pool: &PgPool, user: Uuid) -> sqlx::Result<bool> {
    let mut attempt = 0;
    loop {
        match delete_once(pool, user).await {
            Ok(Some(deleted)) => return Ok(deleted),
            Ok(None) => {}
            Err(e) if matches!(&e, sqlx::Error::Database(db) if matches!(db.code().as_deref(), Some("40001" | "40P01"))) =>
                {}
            Err(e) => return Err(e),
        }
        if attempt >= 3 {
            return Err(sqlx::Error::Protocol(
                "account deletion exceeded its transaction retry limit".into(),
            ));
        }
        tokio::time::sleep(std::time::Duration::from_millis(15 << attempt)).await;
        attempt += 1;
    }
}
