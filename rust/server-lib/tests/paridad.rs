// Generado desde el JavaScript original.
use bibliocode_server_lib::{text::*, time::*};

#[test]
fn texto() {
    assert_eq!(plain("  Jos\u{e9}  \u{c1}LVAREZ "), "  jose  alvarez ");
    assert_eq!(name_key("  Jos\u{e9}  \u{c1}LVAREZ "), "jose alvarez");
    assert_eq!(like_escape("  Jos\u{e9}  \u{c1}LVAREZ "), "  Jos\u{e9}  \u{c1}LVAREZ ");
    assert_eq!(clean_name("  Jos\u{e9}  \u{c1}LVAREZ "), "Jos\u{e9} \u{c1}LVAREZ");
    assert_eq!(plain("\u{d1}and\u{fa}_100%\u{5c}"), "nandu_100%\u{5c}");
    assert_eq!(name_key("\u{d1}and\u{fa}_100%\u{5c}"), "nandu_100%\u{5c}");
    assert_eq!(like_escape("\u{d1}and\u{fa}_100%\u{5c}"), "\u{d1}and\u{fa}\u{5c}_100\u{5c}%\u{5c}\u{5c}");
    assert_eq!(clean_name("\u{d1}and\u{fa}_100%\u{5c}"), "\u{d1}and\u{fa}_100%\u{5c}");
    assert_eq!(plain("a\u{200b}b\u{ad}c"), "a\u{200b}b\u{ad}c");
    assert_eq!(name_key("a\u{200b}b\u{ad}c"), "a\u{200b}b\u{ad}c");
    assert_eq!(like_escape("a\u{200b}b\u{ad}c"), "a\u{200b}b\u{ad}c");
    assert_eq!(clean_name("a\u{200b}b\u{ad}c"), "abc");
    assert_eq!(plain("x\u{2028}y\u{9}z"), "x\u{2028}y\u{9}z");
    assert_eq!(name_key("x\u{2028}y\u{9}z"), "x y z");
    assert_eq!(like_escape("x\u{2028}y\u{9}z"), "x\u{2028}y\u{9}z");
    assert_eq!(clean_name("x\u{2028}y\u{9}z"), "xyz");
    assert_eq!(plain("\u{feff} Ana \u{a0} M "), "\u{feff} ana \u{a0} m ");
    assert_eq!(name_key("\u{feff} Ana \u{a0} M "), "ana m");
    assert_eq!(like_escape("\u{feff} Ana \u{a0} M "), "\u{feff} Ana \u{a0} M ");
    assert_eq!(clean_name("\u{feff} Ana \u{a0} M "), "Ana M");
    assert_eq!(plain("\u{39f}\u{394}\u{39f}\u{3a3}"), "\u{3bf}\u{3b4}\u{3bf}\u{3c2}");
    assert_eq!(name_key("\u{39f}\u{394}\u{39f}\u{3a3}"), "\u{3bf}\u{3b4}\u{3bf}\u{3c2}");
    assert_eq!(like_escape("\u{39f}\u{394}\u{39f}\u{3a3}"), "\u{39f}\u{394}\u{39f}\u{3a3}");
    assert_eq!(clean_name("\u{39f}\u{394}\u{39f}\u{3a3}"), "\u{39f}\u{394}\u{39f}\u{3a3}");
    assert_eq!(plain("e\u{301}"), "e");
    assert_eq!(name_key("e\u{301}"), "e");
    assert_eq!(like_escape("e\u{301}"), "e\u{301}");
    assert_eq!(clean_name("e\u{301}"), "\u{e9}");
    assert_eq!(plain(""), "");
    assert_eq!(name_key(""), "");
    assert_eq!(like_escape(""), "");
    assert_eq!(clean_name(""), "");
}

#[test]
fn fechas() {
    assert_eq!(is_ymd("2026-12-30"), true);
    assert_eq!(add_days("2026-12-30", -1).as_deref(), Some("2026-12-29"));
    assert_eq!(add_days("2026-12-30", 1).as_deref(), Some("2026-12-31"));
    assert_eq!(add_days("2026-12-30", 60).as_deref(), Some("2027-02-28"));
    assert_eq!(is_ymd("2024-02-28"), true);
    assert_eq!(add_days("2024-02-28", -1).as_deref(), Some("2024-02-27"));
    assert_eq!(add_days("2024-02-28", 1).as_deref(), Some("2024-02-29"));
    assert_eq!(add_days("2024-02-28", 60).as_deref(), Some("2024-04-28"));
    assert_eq!(is_ymd("2026-02-30"), false);
    assert_eq!(is_ymd("2000-01-01"), true);
    assert_eq!(add_days("2000-01-01", -1).as_deref(), Some("1999-12-31"));
    assert_eq!(add_days("2000-01-01", 1).as_deref(), Some("2000-01-02"));
    assert_eq!(add_days("2000-01-01", 60).as_deref(), Some("2000-03-01"));
    assert_eq!(is_ymd("1969-12-31"), true);
    assert_eq!(add_days("1969-12-31", -1).as_deref(), Some("1969-12-30"));
    assert_eq!(add_days("1969-12-31", 1).as_deref(), Some("1970-01-01"));
    assert_eq!(add_days("1969-12-31", 60).as_deref(), Some("1970-03-01"));
    assert_eq!(is_ymd("2026-13-01"), false);
    assert_eq!(is_ymd("hola"), false);
    assert_eq!(cycle_of(0, 5), 0);
    assert_eq!(cycle_of(1798588800000, 5), 4163);
    assert_eq!(cycle_of(1798675199999, 5), 4163);
}
