//! Ciclos de liga y fechas en UTC (port de `lib/time.js`).
pub const DAY_MS: i64 = 86_400_000;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Cycle { pub id: i64, pub days: i64, pub starts_at: i64, pub ends_at: i64 }

pub fn cycle_of(now_ms: i64, days: i64) -> i64 { now_ms.div_euclid(DAY_MS * days) }
pub fn cycle_start(cycle: i64, days: i64) -> i64 { cycle * days * DAY_MS }
pub fn cycle_by_id(id: i64, days: i64) -> Cycle {
    Cycle { id, days, starts_at: cycle_start(id, days), ends_at: cycle_start(id + 1, days) }
}

// Algoritmos de calendario civil de Howard Hinnant.
fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doy = (153 * ((m + 9) % 12) + 2) / 5 + d - 1;
    era * 146097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719468
}

/// Fecha 'YYYY-MM-DD' del instante dado.
pub fn ymd(ms: i64) -> String {
    let z = ms.div_euclid(DAY_MS) + 719468;
    let era = z.div_euclid(146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!("{y:04}-{m:02}-{d:02}")
}

fn day_number(s: &str) -> Option<i64> {
    let b = s.as_bytes();
    let shape = b.len() == 10
        && b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() });
    if !shape { return None; }
    let (y, m, d) = (s[0..4].parse().ok()?, s[5..7].parse().ok()?, s[8..].parse().ok()?);
    ((1..=12).contains(&m) && (1..=31).contains(&d)).then(|| days_from_civil(y, m, d))
}

pub fn add_days(day: &str, n: i64) -> Option<String> { Some(ymd((day_number(day)? + n) * DAY_MS)) }
pub fn is_ymd(s: &str) -> bool { day_number(s).is_some_and(|n| ymd(n * DAY_MS) == s) }
