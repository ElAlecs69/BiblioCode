//! Validaciones de entrada (port de `http/validate.js`).
use crate::{errors::HttpError, text::clean_name};
use serde_json::{json, Map, Value};

// ISO 3166-1 alfa-2 y códigos de región reconocidos por Intl.DisplayNames.
const COUNTRIES: &str = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW";

const ADDITIONAL_REGIONS: &str =
    "AC AN BU CP CQ CS DD DG DY EA EU EZ FX HV IC NH QO RH SU TA TP UK UN VD XA XB YD YU ZR ZZ";

fn invalid(field: &str, message: &str) -> HttpError {
    HttpError::bad(&format!("invalid_{field}"), message)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Page {
    pub limit: i64,
    pub offset: i64,
}

pub fn is_obj(value: &Value) -> bool {
    value.is_object()
}

pub fn int(
    value: Option<&Value>,
    field: &str,
    min: i64,
    max: i64,
    optional: bool,
) -> Result<Option<i64>, HttpError> {
    let Some(value) = value.filter(|v| !v.is_null()) else {
        return if optional {
            Ok(None)
        } else {
            Err(invalid(field, &format!("Falta «{field}».")))
        };
    };
    let number = value
        .as_f64()
        .filter(|n| n.is_finite() && n.fract() == 0.0 && *n >= min as f64 && *n <= max as f64)
        .ok_or_else(|| {
            invalid(
                field,
                &format!("«{field}» debe ser un entero entre {min} y {max}."),
            )
        })?;
    Ok(Some(number as i64))
}

pub fn required_int(
    value: Option<&Value>,
    field: &str,
    min: i64,
    max: i64,
) -> Result<i64, HttpError> {
    int(value, field, min, max, false)?.ok_or_else(|| invalid(field, &format!("Falta «{field}».")))
}

pub fn string(
    value: Option<&Value>,
    field: &str,
    min: usize,
    max: usize,
    optional: bool,
    trim: bool,
) -> Result<Option<String>, HttpError> {
    let Some(value) = value.filter(|v| !v.is_null()) else {
        return if optional {
            Ok(None)
        } else {
            Err(invalid(field, &format!("Falta «{field}».")))
        };
    };
    let text = value
        .as_str()
        .ok_or_else(|| invalid(field, &format!("«{field}» debe ser texto.")))?;
    let text = if trim {
        text.trim_matches(crate::text::is_space)
    } else {
        text
    };
    let length = text.encode_utf16().count();
    if length < min || length > max {
        return Err(invalid(
            field,
            &format!("«{field}» debe tener entre {min} y {max} caracteres."),
        ));
    }
    Ok(Some(text.to_owned()))
}

pub fn required_string(
    value: Option<&Value>,
    field: &str,
    min: usize,
    max: usize,
    trim: bool,
) -> Result<String, HttpError> {
    string(value, field, min, max, false, trim)?
        .ok_or_else(|| invalid(field, &format!("Falta «{field}».")))
}

pub fn required_query_string(
    value: Option<&str>,
    field: &str,
    min: usize,
    max: usize,
    trim: bool,
) -> Result<String, HttpError> {
    let text = value.ok_or_else(|| invalid(field, &format!("Falta «{field}».")))?;
    let text = if trim {
        text.trim_matches(crate::text::is_space)
    } else {
        text
    };
    let length = text.encode_utf16().count();
    if length < min || length > max {
        return Err(invalid(
            field,
            &format!("«{field}» debe tener entre {min} y {max} caracteres."),
        ));
    }
    Ok(text.to_owned())
}

pub fn uuid(value: Option<&Value>, field: &str) -> Result<String, HttpError> {
    let text = required_string(value, field, 36, 36, true)?;
    uuid_str(&text, field)
}

pub fn uuid_str(raw: &str, field: &str) -> Result<String, HttpError> {
    let text = raw.trim_matches(crate::text::is_space);
    if text.encode_utf16().count() != 36 {
        return Err(invalid(
            field,
            &format!("«{field}» debe tener entre 36 y 36 caracteres."),
        ));
    }
    if text.len() != 36
        || !text.bytes().enumerate().all(|(i, b)| {
            matches!(i, 8 | 13 | 18 | 23) && b == b'-'
                || !matches!(i, 8 | 13 | 18 | 23) && b.is_ascii_hexdigit()
        })
    {
        return Err(invalid(
            field,
            &format!("«{field}» no tiene un formato válido."),
        ));
    }
    Ok(text.to_ascii_lowercase())
}

fn js_number(raw: &str) -> Option<f64> {
    let text = raw.trim_matches(crate::text::is_space);
    if text.is_empty() {
        return Some(0.0);
    }
    let (radix, digits) =
        if let Some(v) = text.strip_prefix("0x").or_else(|| text.strip_prefix("0X")) {
            (16, v)
        } else if let Some(v) = text.strip_prefix("0b").or_else(|| text.strip_prefix("0B")) {
            (2, v)
        } else if let Some(v) = text.strip_prefix("0o").or_else(|| text.strip_prefix("0O")) {
            (8, v)
        } else {
            return text.parse().ok();
        };
    if digits.is_empty() {
        return None;
    }
    u64::from_str_radix(digits, radix).ok().map(|n| n as f64)
}

pub fn query_int(
    raw: Option<&str>,
    field: &str,
    min: i64,
    max: i64,
    default: i64,
) -> Result<i64, HttpError> {
    let number = raw
        .map_or(Some(default as f64), js_number)
        .filter(|n| n.is_finite() && n.fract() == 0.0 && *n >= min as f64 && *n <= max as f64)
        .ok_or_else(|| {
            invalid(
                field,
                &format!("«{field}» debe ser un entero entre {min} y {max}."),
            )
        })?;
    Ok(number as i64)
}

fn page_number(
    raw: Option<&str>,
    field: &str,
    default: i64,
    min: i64,
    max: i64,
) -> Result<i64, HttpError> {
    let number = raw
        .map_or(Some(default as f64), js_number)
        .filter(|n| n.is_finite() && n.fract() == 0.0 && *n >= min as f64 && *n <= max as f64)
        .ok_or_else(|| {
            let message = if field == "offset" {
                "«offset» no es válido.".to_owned()
            } else {
                format!("«{field}» debe ser un entero entre {min} y {max}.")
            };
            invalid(field, &message)
        })?;
    Ok(number as i64)
}

pub fn page(
    limit: Option<&str>,
    offset: Option<&str>,
    max: i64,
    default: i64,
) -> Result<Page, HttpError> {
    Ok(Page {
        limit: page_number(limit, "limit", default, 1, max)?,
        offset: page_number(offset, "offset", 0, 0, 5000)?,
    })
}

pub fn display_name(raw: &str) -> Result<String, HttpError> {
    let s = clean_name(raw);
    let len = s.encode_utf16().count();
    if raw.encode_utf16().count() > 60
        || !(2..=20).contains(&len)
        || !s.chars().any(char::is_alphanumeric)
    {
        return Err(invalid(
            "displayName",
            "El nombre debe tener entre 2 y 20 caracteres y alguna letra o número.",
        ));
    }
    Ok(s)
}

pub fn country(raw: &str) -> Result<String, HttpError> {
    let raw = raw.trim_matches(crate::text::is_space);
    if raw.encode_utf16().count() != 2 {
        return Err(invalid("country", "País no válido."));
    }
    let s = raw.to_uppercase();
    if s.len() == 2
        && COUNTRIES
            .split(' ')
            .chain(ADDITIONAL_REGIONS.split(' '))
            .any(|c| c == s)
    {
        Ok(s)
    } else {
        Err(invalid("country", "País no válido."))
    }
}

pub fn country_query(raw: Option<&str>, field: &str) -> Result<String, HttpError> {
    let raw = required_query_string(raw, field, 2, 2, true)?;
    country(&raw)
}

pub fn clan_name(raw: &str) -> Result<String, HttpError> {
    let s = clean_name(raw);
    let len = s.encode_utf16().count();
    if raw.encode_utf16().count() > 80
        || !(3..=24).contains(&len)
        || !s.chars().any(char::is_alphanumeric)
    {
        return Err(invalid(
            "name",
            "El nombre del clan debe tener entre 3 y 24 caracteres y alguna letra o número.",
        ));
    }
    Ok(s)
}

/// Solo comprueba la forma; la existencia se consulta en la base de datos.
pub fn tz(raw: &str) -> Result<String, HttpError> {
    let s = raw.trim_matches(crate::text::is_space);
    let ok = (1..=64).contains(&s.len())
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"_+-/".contains(&b));
    if ok {
        Ok(s.into())
    } else {
        Err(invalid("tz", "Zona horaria no válida."))
    }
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
        let value = x.get(k).and_then(color).ok_or_else(|| {
            invalid(
                "avatar",
                &format!("Avatar: «{k}» debe ser un color #rrggbb."),
            )
        })?;
        out.insert(k.into(), value.into());
    }
    let aura = match x.get("aura") {
        None | Some(Value::Null) => String::new(),
        Some(v) if v == "" => String::new(),
        Some(v) => color(v).ok_or_else(|| invalid("avatar", "Avatar: «aura» no es válida."))?,
    };
    out.insert("aura".into(), aura.into());
    for (k, max) in [("style", 2.0), ("glass", 2.0), ("acc", 40.0)] {
        let n = match x.get(k) {
            None | Some(Value::Null) => 0.0,
            Some(v) => v
                .as_f64()
                .filter(|n| n.fract() == 0.0 && (0.0..=max).contains(n))
                .ok_or_else(|| {
                    let field = format!("avatar.{k}");
                    invalid(
                        &field,
                        &format!("«{field}» debe ser un entero entre 0 y {max:.0}."),
                    )
                })?,
        };
        out.insert(k.into(), json!(n as u8));
    }
    Ok(Value::Object(out))
}

const RESERVED: &[&str] = &[
    "admin",
    "administrator",
    "root",
    "soporte",
    "support",
    "ayuda",
    "help",
    "bibliocode",
    "moderador",
    "moderator",
    "staff",
    "sistema",
    "system",
    "null",
    "undefined",
    "me",
    "yo",
];

pub fn username(raw: &str, field: &str) -> Result<String, HttpError> {
    let trimmed = raw.trim_matches(crate::text::is_space);
    let length = trimmed.encode_utf16().count();
    if !(3..=20).contains(&length) {
        return Err(invalid(
            field,
            &format!("«{field}» debe tener entre 3 y 20 caracteres."),
        ));
    }
    let s = trimmed.to_lowercase();
    if !s
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_')
    {
        return Err(invalid(
            field,
            "El usuario solo puede tener letras minúsculas, números y guion bajo (3 a 20).",
        ));
    }
    if RESERVED.contains(&s.as_str()) {
        return Err(invalid(field, "Ese usuario no está disponible."));
    }
    Ok(s)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn generic_validators_match_javascript_input_rules() {
        assert!(is_obj(&serde_json::json!({})));
        assert!(!is_obj(&serde_json::json!([])));
        assert_eq!(
            int(Some(&serde_json::json!(4)), "n", 1, 5, false).unwrap(),
            Some(4)
        );
        assert_eq!(int(None, "n", 1, 5, true).unwrap(), None);
        assert_eq!(
            string(
                Some(&serde_json::json!("\u{FEFF} Ana \u{FEFF}")),
                "name",
                3,
                3,
                false,
                true
            )
            .unwrap(),
            Some("Ana".into())
        );
        assert!(string(Some(&serde_json::json!("😀")), "name", 1, 1, false, true).is_err());
        let missing = required_string(None, "name", 1, 20, true).unwrap_err();
        assert_eq!(missing.code, "invalid_name");
        assert_eq!(missing.message, "Falta «name».");
        assert_eq!(
            country_query(None, "country").unwrap_err().message,
            "Falta «country»."
        );
        assert_eq!(
            country_query(Some(""), "country").unwrap_err().message,
            "«country» debe tener entre 2 y 2 caracteres."
        );
        assert_eq!(
            uuid(
                Some(&serde_json::json!(
                    "  AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA "
                )),
                "id"
            )
            .unwrap(),
            "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
        );
        assert!(uuid(Some(&serde_json::json!("not-an-id")), "id").is_err());

        let avatar_input = serde_json::json!({
            "bg": "#AABBCC", "skin": "#000000", "hair": "#111111", "shirt": "#222222",
            "style": 3
        });
        let invalid_style = avatar(&avatar_input).unwrap_err();
        assert_eq!(invalid_style.code, "invalid_avatar.style");
        assert_eq!(
            invalid_style.message,
            "«avatar.style» debe ser un entero entre 0 y 2."
        );
    }

    #[test]
    fn pagination_matches_number_coercion_and_bounds() {
        assert_eq!(query_int(Some("0b100"), "n", 1, 12, 4).unwrap(), 4);
        assert_eq!(query_int(None, "n", 1, 12, 4).unwrap(), 4);
        assert_eq!(
            page(Some("0x10"), Some("1e2"), 100, 30).unwrap(),
            Page {
                limit: 16,
                offset: 100
            }
        );
        assert_eq!(
            page(None, Some("  "), 100, 30).unwrap(),
            Page {
                limit: 30,
                offset: 0
            }
        );
        assert!(page(Some("0"), None, 100, 30).is_err());
        assert!(page(Some("2.5"), None, 100, 30).is_err());
    }

    #[test]
    fn perfil() {
        assert_eq!(display_name("  Ana   Luz ").unwrap(), "Ana Luz");
        assert!(display_name("!!").is_err());
        assert_eq!(country("mx").unwrap(), "MX");
        assert!(country("ZZ").is_ok());
        assert!(country("QT").is_err());
        assert!(country("ß").is_err());
        assert!(tz("America/Mexico_City").is_ok());
        let a = serde_json::json!({ "bg": "#AABBCC", "skin": "#000000", "hair": "#111111", "shirt": "#222222", "acc": 3 });
        assert_eq!(avatar(&a).unwrap()["bg"], "#aabbcc");
        assert!(avatar(&serde_json::json!({})).is_err());
    }
    #[test]
    fn usuarios() {
        assert_eq!(username("  Ana_99 ", "username").unwrap(), "ana_99");
        let short_query = username("ab", "u").unwrap_err();
        assert_eq!(short_query.code, "invalid_u");
        assert_eq!(
            short_query.message,
            "«u» debe tener entre 3 y 20 caracteres."
        );
        assert_eq!(
            username("con espacio", "username").unwrap_err().code,
            "invalid_username"
        );
        assert_eq!(
            username("😀".repeat(11).as_str(), "username")
                .unwrap_err()
                .message,
            "«username» debe tener entre 3 y 20 caracteres."
        );
        assert_eq!(
            username(RESERVED[0], "username").unwrap_err().code,
            "invalid_username"
        );
    }
}
