use serde_json::{json, Value};
use sqlx::PgPool;
use uuid::Uuid;

pub enum PutResult {
    Saved(Value),
    Conflict,
    TooLarge,
}

fn data_within_limit(data: &Value, max_bytes: usize) -> Result<bool, serde_json::Error> {
    Ok(serde_json::to_vec(data)?.len() <= max_bytes)
}

pub async fn get(pool: &PgPool, user: Uuid) -> sqlx::Result<Value> {
    let row = sqlx::query_as::<_, (i64, Value, i64)>(
        "SELECT version, data, floor(extract(epoch FROM updated_at) * 1000)::bigint \
         FROM user_state WHERE user_id = $1",
    )
    .bind(user)
    .fetch_optional(pool)
    .await?;

    Ok(match row {
        Some((version, data, updated_at)) => json!({
            "version": version,
            "data": data,
            "updatedAt": updated_at,
        }),
        None => json!({ "version": 0, "data": null, "updatedAt": null }),
    })
}

pub async fn put(
    pool: &PgPool,
    user: Uuid,
    base_version: i64,
    data: &Value,
    max_bytes: usize,
) -> Result<PutResult, sqlx::Error> {
    if !data_within_limit(data, max_bytes).map_err(|e| sqlx::Error::Decode(Box::new(e)))? {
        return Ok(PutResult::TooLarge);
    }

    let query = if base_version == 0 {
        sqlx::query_as::<_, (i64, i64)>(
            "INSERT INTO user_state (user_id, data) VALUES ($1, $2) \
             ON CONFLICT DO NOTHING \
             RETURNING version, floor(extract(epoch FROM updated_at) * 1000)::bigint",
        )
        .bind(user)
        .bind(data)
    } else {
        sqlx::query_as::<_, (i64, i64)>(
            "UPDATE user_state SET data = $2, version = version + 1, updated_at = now() \
             WHERE user_id = $1 AND version = $3 \
             RETURNING version, floor(extract(epoch FROM updated_at) * 1000)::bigint",
        )
        .bind(user)
        .bind(data)
        .bind(base_version)
    };

    Ok(match query.fetch_optional(pool).await? {
        Some((version, updated_at)) => PutResult::Saved(json!({
            "version": version,
            "updatedAt": updated_at,
        })),
        None => PutResult::Conflict,
    })
}

#[cfg(test)]
mod tests {
    use super::data_within_limit;
    use serde_json::json;

    #[test]
    fn size_limit_counts_utf8_bytes_and_accepts_the_boundary() {
        let data = json!({ "x": "ñ" });
        assert!(data_within_limit(&data, 10).unwrap());
        assert!(!data_within_limit(&data, 9).unwrap());
    }
}
