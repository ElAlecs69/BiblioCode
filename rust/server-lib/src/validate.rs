//! Validaciones de entrada (port parcial de `http/validate.js`).
use crate::{errors::HttpError, text::clean_name};
use serde_json::{json, Map, Value};

// ISO 3166-1 alfa-2, más XK.
const COUNTRIES: &str = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW";

fn invalid(field: &str, message: &str) -> HttpError { HttpError::bad(&format!("invalid_{field}"), message) }

pub fn display_name(raw: &str) -> Result<String, HttpError> {
    let s = clean_name(raw);
    let len = s.encode_utf16().count();
    if raw.encode_utf16().count() > 60 || !(2..=20).contains(&len) || !s.chars().any(char::is_alphanumeric) {
        return Err(invalid("displayName", "El nombre debe tener entre 2 y 20 caracteres y alguna letra o número."));
    }
    Ok(s)
}

pub fn country(raw: &str) -> Result<String, HttpError> {
    let s = raw.trim().to_uppercase();
    if s.len() == 2 && COUNTRIES.split(' ').any(|c| c == s) { Ok(s) } else { Err(invalid("country", "País no válido.")) }
}

pub fn clan_name(raw: &str) -> Result<String, HttpError> {
    let s = clean_name(raw);
    let len = s.encode_utf16().count();
    if raw.encode_utf16().count() > 80 || !(3..=24).contains(&len) || !s.chars().any(char::is_alphanumeric) {
        return Err(invalid("name", "El nombre del clan debe tener entre 3 y 24 caracteres y alguna letra o número."));
    }
    Ok(s)
}

/// Solo comprueba la forma; la existencia se consulta en la base de datos.
pub fn tz(raw: &str) -> Result<String, HttpError> {
    let s = raw.trim();
    let ok = (1..=64).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_alphanumeric() || b"_+-/".contains(&b));
    if ok { Ok(s.into()) } else { Err(invalid("tz", "Zona horaria no válida.")) }
}

fn color(v: &Value) -> Option<String> {
    let s = v.as_str()?;
    let ok = s.len() == 7 && s.starts_with('#') && s[1..].bytes().all(|b| b.is_ascii_hexdigit());
    ok.then(|| s.to_ascii_lowercase())
}

/// Lista cerrada de campos cosméticos.
pub fn avatar(x: &Value) -> Result<Value, HttpError> {
    let bad = || invalid("avatar", "Avatar no válido.");
    let x = x.as_object().ok_or_else(bad)?;
    let mut out = Map::new();
    for k in ["bg", "skin", "hair", "shirt"] {
        out.insert(k.into(), x.get(k).and_then(color).ok_or_else(bad)?.into());
    }
    let aura = match x.get("aura") {
        None | Some(Value::Null) => String::new(),
        Some(v) if v == "" => String::new(),
        Some(v) => color(v).ok_or_else(bad)?,
    };
    out.insert("aura".into(), aura.into());
    for (k, max) in [("style", 2.0), ("glass", 2.0), ("acc", 40.0)] {
        let n = match x.get(k) {
            None | Some(Value::Null) => 0.0,
            Some(v) => v.as_f64().filter(|n| n.fract() == 0.0 && (0.0..=max).contains(n)).ok_or_else(bad)?,
        };
        out.insert(k.into(), json!(n as u8));
    }
    Ok(Value::Object(out))
}

const RESERVED: &[&str] = &["admin", "administrator", "root", "soporte", "support", "ayuda", "help", "bibliocode", "moderador", "moderator", "staff", "sistema", "system", "null", "undefined", "me", "yo"];

pub fn username(raw: &str) -> Result<String, HttpError> {
    let s = raw.trim().to_lowercase();
    let shape = (3..=20).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_');
    if !shape {
        return Err(HttpError::bad("invalid_u", "El usuario solo puede tener letras minúsculas, números y guion bajo (3 a 20)."));
    }
    if RESERVED.contains(&s.as_str()) {
        return Err(HttpError::bad("invalid_u", "Ese usuario no está disponible."));
    }
    Ok(s)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn perfil() {
        assert_eq!(display_name("  Ana   Luz ").unwrap(), "Ana Luz");
        assert!(display_name("!!").is_err());
        assert_eq!(country("mx").unwrap(), "MX");
        assert!(country("ZZ").is_err());
        assert!(tz("America/Mexico_City").is_ok());
        let a = serde_json::json!({ "bg": "#AABBCC", "skin": "#000000", "hair": "#111111", "shirt": "#222222", "acc": 3 });
        assert_eq!(avatar(&a).unwrap()["bg"], "#aabbcc");
        assert!(avatar(&serde_json::json!({})).is_err());
    }
    #[test]
    fn usuarios() {
        assert_eq!(username("  Ana_99 ").unwrap(), "ana_99");
        assert!(username("ab").is_err());
        assert!(username("con espacio").is_err());
        assert!(username(RESERVED[0]).is_err());
    }
}
