// Compara con los resultados del JavaScript original (casos.tsv).
use bibliocode_duel_expr::{evaluate, parse, pretty};

#[test]
fn igual_que_javascript() {
    for line in include_str!("casos.tsv").lines() {
        let c: Vec<&str> = line.split('\t').collect();
        let (src, code, value, text) = (c[0], c[1], c[2], c[3]);
        match parse(src) {
            Ok(ast) => {
                assert_eq!(code, "ok", "{src}");
                assert_eq!(pretty(&ast), text, "{src}");
                let got = evaluate(&ast, 1.3);
                let want: f64 = value.parse().unwrap();
                assert!((got.is_nan() && want.is_nan()) || got == want || (got - want).abs() < 1e-9, "{src}: {got} != {want}");
            }
            Err(e) => {
                assert_eq!(e.code, code, "{src}");
                assert_eq!(e.message, text, "{src}");
            }
        }
    }
}
