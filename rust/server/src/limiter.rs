//! Límite de tasa de ventana fija, en memoria del proceso.
use std::{
    collections::HashMap,
    sync::Mutex,
    time::{Duration, Instant},
};

#[derive(Default)]
pub struct Limiter(Mutex<HashMap<String, (u32, Instant)>>);

impl Limiter {
    /// `Err` lleva los segundos que faltan para poder reintentar.
    pub fn hit(&self, key: String, max: u32, window: Duration) -> Result<(), u64> {
        let now = Instant::now();
        let mut map = self.0.lock().unwrap_or_else(|e| e.into_inner());
        if map.len() >= 100_000 {
            map.retain(|_, v| v.1 > now);
            if map.len() >= 100_000 {
                map.clear();
            }
        }
        let b = map.entry(key).or_insert((0, now + window));
        if b.1 <= now {
            *b = (0, now + window);
        }
        b.0 = b.0.saturating_add(1);
        if b.0 > max {
            Err((b.1 - now).as_secs() + 1)
        } else {
            Ok(())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn corta_al_pasar_el_maximo() {
        let l = Limiter::default();
        let w = Duration::from_secs(60);
        assert!(l.hit("a".into(), 2, w).is_ok());
        assert!(l.hit("a".into(), 2, w).is_ok());
        assert!(l.hit("a".into(), 2, w).is_err());
        assert!(l.hit("b".into(), 2, w).is_ok());
    }
}
