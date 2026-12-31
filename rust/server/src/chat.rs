//! Chat del clan (port de `services/clan-chat.js`). Solo los miembros leen y escriben; el cliente sondea con `after`.
use crate::profile::CreateError as Error;
use bibliocode_server_lib::{errors::HttpError, text::clean_name};
use serde_json::{json, Value};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

const MAX_LEN: usize = 500;
const DUPLICATE_MS: i64 = 15_000;

fn fail(status: u16, code: &str, message: &str) -> Error {
    Error::Http(HttpError::new(status, code, message))
}
fn too_fast(code: &str, message: &str, retry: u64) -> Error {
    Error::Http(HttpError::too_many(code, message, Some(retry)))
}

// Devuelve el rol ('leader', 'coleader' o 'member') si pertenece a ese clan.
async fn require_member(c: &mut PgConnection, user: Uuid, clan: Uuid) -> Result<String, Error> {
    let role: Option<String> = sqlx::query_scalar(
        "SELECT CASE WHEN cl.leader_id = m.user_id THEN 'leader' ELSE m.role END
           FROM clan_members m JOIN clans cl ON cl.id = m.clan_id WHERE m.user_id = $1 AND m.clan_id = $2")
        .bind(user).bind(clan).fetch_optional(c).await?;
    role.ok_or_else(|| {
        fail(
            403,
            "not_member",
            "Solo los miembros del clan pueden ver su chat.",
        )
    })
}

/// `after`: mensajes nuevos · `before`: página anterior · sin nada: los más recientes. Siempre en orden cronológico.
pub async fn list(
    pool: &PgPool,
    user: Uuid,
    clan: Uuid,
    after: Option<i64>,
    before: Option<i64>,
    limit: Option<i64>,
) -> Result<Value, Error> {
    let mut conn = pool.acquire().await?;
    require_member(&mut conn, user, clan).await?;
    let limit = limit.filter(|&n| n != 0).unwrap_or(40).clamp(1, 100);
    let ascending = after.is_some();
    let before = if ascending { None } else { before };
    let sql = format!(
        "SELECT jsonb_build_object('id', m.id, 'user', m.user_id,
                'name', CASE WHEN m.kind = 'system' THEN '' ELSE COALESCE(p.display_name, m.author_name) END,
                'kind', m.kind, 'body', m.body, 'at', (extract(epoch FROM m.created_at) * 1000)::bigint,
                'mine', COALESCE(m.user_id = $2, false))::text
           FROM clan_messages m LEFT JOIN profiles p ON p.user_id = m.user_id
          WHERE m.clan_id = $1
            AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = $2 AND b.blocked_id = m.user_id) OR (b.blocker_id = m.user_id AND b.blocked_id = $2))
            AND ($3::bigint IS NULL OR m.id > $3) AND ($4::bigint IS NULL OR m.id < $4)
          ORDER BY m.id {} LIMIT $5", if ascending { "ASC" } else { "DESC" });
    let mut rows: Vec<String> = sqlx::query_scalar(&sql)
        .bind(clan)
        .bind(user)
        .bind(after)
        .bind(before)
        .bind(limit + 1)
        .fetch_all(&mut *conn)
        .await?;
    let more = rows.len() as i64 > limit;
    if more {
        rows.pop();
    }
    if !ascending {
        rows.reverse();
    }
    let messages: Vec<Value> = rows
        .iter()
        .filter_map(|s| serde_json::from_str(s).ok())
        .collect();
    Ok(json!({ "messages": messages, "hasMore": !ascending && more }))
}

pub async fn send(
    pool: &PgPool,
    user: Uuid,
    clan: Uuid,
    text: &str,
    min_gap_ms: i64,
) -> Result<Value, Error> {
    let body = clean_name(text);
    if body.is_empty() {
        return Err(fail(400, "empty_message", "Escribe un mensaje."));
    }
    if body.encode_utf16().count() > MAX_LEN {
        return Err(fail(400, "message_too_long", "Máximo 500 caracteres."));
    }
    let mut tx = pool.begin().await?;
    require_member(&mut tx, user, clan).await?;
    let now: i64 =
        sqlx::query_scalar("SELECT (extract(epoch FROM clock_timestamp()) * 1000)::bigint")
            .fetch_one(&mut *tx)
            .await?;
    let last: Option<(String, i64)> = sqlx::query_as(
        "SELECT body, (extract(epoch FROM created_at) * 1000)::bigint FROM clan_messages WHERE user_id = $1 ORDER BY id DESC LIMIT 1")
        .bind(user).fetch_optional(&mut *tx).await?;
    if let Some((previous, at)) = last {
        if now - at < min_gap_ms {
            return Err(too_fast(
                "chat_slow",
                "Vas muy rápido. Espera un momento.",
                1,
            ));
        }
        if previous == body && now - at < DUPLICATE_MS {
            return Err(too_fast("chat_duplicate", "Ya enviaste ese mensaje.", 5));
        }
    }
    let name: String = sqlx::query_scalar("SELECT display_name FROM profiles WHERE user_id = $1")
        .bind(user)
        .fetch_one(&mut *tx)
        .await?;
    let id: i64 = sqlx::query_scalar(
        "INSERT INTO clan_messages (clan_id, user_id, author_name, body, created_at) VALUES ($1, $2, $3, $4, to_timestamp($5::bigint / 1000.0)) RETURNING id")
        .bind(clan).bind(user).bind(&name).bind(&body).bind(now).fetch_one(&mut *tx).await?;
    tx.commit().await?;
    Ok(
        json!({ "message": { "id": id, "user": user.to_string(), "name": name, "kind": "text", "body": body, "at": now, "mine": true } }),
    )
}

/// El autor borra lo suyo; el fundador y los colíderes borran lo de cualquiera.
pub async fn remove(pool: &PgPool, user: Uuid, clan: Uuid, message: i64) -> Result<(), Error> {
    let mut conn = pool.acquire().await?;
    let role = require_member(&mut conn, user, clan).await?;
    let found: Option<Option<Uuid>> =
        sqlx::query_scalar("SELECT user_id FROM clan_messages WHERE id = $1 AND clan_id = $2")
            .bind(message)
            .bind(clan)
            .fetch_optional(&mut *conn)
            .await?;
    let author = found.ok_or_else(|| fail(404, "not_found", "Ese mensaje ya no existe."))?;
    if author != Some(user) && role == "member" {
        return Err(fail(
            403,
            "not_moderator",
            "Solo el fundador y los colíderes pueden borrar mensajes de otros.",
        ));
    }
    sqlx::query("DELETE FROM clan_messages WHERE id = $1 AND clan_id = $2")
        .bind(message)
        .bind(clan)
        .execute(&mut *conn)
        .await?;
    Ok(())
}
