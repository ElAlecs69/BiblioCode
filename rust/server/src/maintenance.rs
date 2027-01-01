use crate::{config::Config, duels, league, war, xp};
use sqlx::PgPool;
use std::time::Duration;

#[derive(Default)]
pub struct MaintenanceStats {
    pub league_groups: u64,
    pub sessions: u64,
    pub nonces: u64,
    pub invites: u64,
    pub wars: u64,
    pub duels: u64,
    pub chat_messages: u64,
    pub old_duels: u64,
}

async fn purge(pool: &PgPool, table: &str, predicate: &str) -> sqlx::Result<u64> {
    let query = format!(
        "DELETE FROM {table} WHERE ctid IN (SELECT ctid FROM {table} WHERE {predicate} LIMIT 5000)"
    );
    let mut total = 0;
    loop {
        let removed = sqlx::query(&query).execute(pool).await?.rows_affected();
        total += removed;
        if removed < 5000 {
            return Ok(total);
        }
    }
}

async fn purge_old_chat(pool: &PgPool, retention_days: i32) -> sqlx::Result<u64> {
    let mut total = 0;
    loop {
        let removed = sqlx::query(
            "DELETE FROM clan_messages WHERE ctid IN (
                SELECT ctid FROM clan_messages
                WHERE created_at < now() - make_interval(days => $1)
                LIMIT 5000
            )",
        )
        .bind(retention_days.max(1))
        .execute(pool)
        .await?
        .rows_affected();
        total += removed;
        if removed < 5000 {
            return Ok(total);
        }
    }
}

fn duel_rules(cfg: &Config) -> duels::Rules {
    duels::Rules {
        rounds: cfg.duel_rounds,
        max_rounds: cfg.duel_max_rounds,
        countdown_sec: cfg.duel_countdown_sec,
        gap_sec: cfg.duel_gap_sec,
        lockout_sec: cfg.duel_lockout_sec,
        max_attempts: cfg.duel_max_attempts,
        invite_ttl_min: cfg.duel_invite_ttl_min,
        queue_ttl_min: cfg.duel_queue_ttl_min,
    }
}

pub async fn run_once(pool: &PgPool, cfg: &Config) -> sqlx::Result<MaintenanceStats> {
    xp::ensure_partitions(pool).await?;
    let mut stats = MaintenanceStats::default();
    stats.league_groups = league::settle_due(pool, 50).await?;
    stats.sessions = purge(
        pool,
        "sessions",
        "expires_at < now() OR absolute_expires_at < now()",
    )
    .await?;
    stats.nonces = purge(pool, "auth_nonces", "expires_at < now()").await?;
    stats.invites = purge(
        pool,
        "clan_invites",
        "expires_at < now() - interval '1 day'",
    )
    .await?;
    stats.wars = war::settle_due(pool).await?;
    stats.duels = duels::sweep(pool, duel_rules(cfg)).await?;
    stats.chat_messages = purge_old_chat(
        pool,
        cfg.chat_retention_days.clamp(1, i32::MAX as i64) as i32,
    )
    .await?;
    stats.old_duels = purge(
        pool,
        "duels",
        "state <> 'active' AND COALESCE(ended_at, created_at) < now() - interval '90 days'",
    )
    .await?;
    Ok(stats)
}

pub async fn run_loop(pool: PgPool, cfg: Config) {
    let mut delay = Duration::from_secs(5);
    loop {
        tokio::select! {
            _ = tokio::time::sleep(delay) => {}
            _ = tokio::signal::ctrl_c() => break,
        }
        match run_once(&pool, &cfg).await {
            Ok(stats)
                if stats.league_groups
                    + stats.sessions
                    + stats.nonces
                    + stats.invites
                    + stats.wars
                    + stats.duels
                    + stats.chat_messages
                    + stats.old_duels
                    > 0 =>
            {
                eprintln!(
                    "[worker] grupos={} sesiones={} nonces={} invitaciones={} guerras={} duelos={} chat={} duelos_antiguos={}",
                    stats.league_groups,
                    stats.sessions,
                    stats.nonces,
                    stats.invites,
                    stats.wars,
                    stats.duels,
                    stats.chat_messages,
                    stats.old_duels
                );
            }
            Ok(_) => {}
            Err(error) => eprintln!("[worker] error: {error}"),
        }
        delay = Duration::from_secs(60);
    }
}
