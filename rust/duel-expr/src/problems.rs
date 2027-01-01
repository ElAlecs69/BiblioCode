//! Port de `src/duel/problems.js` (Cálculo y Preescolar). Las unidades están en `units.rs`.
use crate::units::unit;
use crate::{eval_number, is_antiderivative, parse, same_function};
use std::f64::consts::E;

pub struct Rng(u32);
impl Rng {
    pub fn new(seed: &str) -> Self {
        let mut h = 1779033703u32 ^ seed.encode_utf16().count() as u32;
        for c in seed.chars() {
            let mut b = [0u16; 2];
            h = (h ^ c.encode_utf16(&mut b)[0] as u32)
                .wrapping_mul(3432918353)
                .rotate_left(13);
        }
        Rng((h ^ (h >> 16)).wrapping_mul(2246822507) ^ (h ^ (h >> 13)).wrapping_mul(3266489909))
    }
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B79F5);
        let mut t = self.0;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        (t ^ (t >> 14)) as f64 / 4294967296.0
    }
    pub(crate) fn int(&mut self, a: i64, b: i64) -> i64 {
        a + (self.next() * (b - a + 1) as f64).floor() as i64
    }
}

pub enum Check {
    Anti(String),
    Same(String),
    Number(f64),
    Int(f64),
}
pub struct Problem {
    pub prompt: String,
    pub solution: String,
    pub check: Check,
}

impl Problem {
    pub fn kind(&self) -> &'static str {
        match &self.check {
            Check::Anti(_) | Check::Same(_) => "expr",
            Check::Number(_) | Check::Int(_) => "number",
        }
    }

    pub fn hint(&self) -> &'static str {
        match &self.check {
            Check::Anti(_) => "Escribe con ^ para potencias, por ejemplo x^3/3 + x. Usa paréntesis: sin(x), e^(2x), ln(x). La constante C es opcional.",
            Check::Same(_) => "Escribe con ^ para potencias, por ejemplo x^3/3 + x. Usa paréntesis: sin(x), e^(2x), ln(x).",
            Check::Number(_) => "Escribe un número (puedes usar fracciones como 3/4 o e-1). Con decimales, al menos 3.",
            Check::Int(_) => "Escribe solo el número.",
        }
    }

    /// `Err` lleva el motivo por el que la respuesta no se entendió.
    pub fn check(&self, text: &str) -> Result<bool, String> {
        let ast = || parse(text).map_err(|e| e.message);
        let val = || eval_number(text).map_err(|e| e.message);
        let target = |s: &str| parse(s).map_err(|e| e.message);
        Ok(match &self.check {
            Check::Anti(f) => is_antiderivative(&ast()?, &target(f)?),
            Check::Same(t) => same_function(&ast()?, &target(t)?),
            Check::Number(v) => (val()? - v).abs() <= f64::max(6e-4, 5e-4 * v.abs()),
            Check::Int(v) => (val()? - v).abs() < 1e-9,
        })
    }
}

fn anti(prompt: String, f: String, solution: String) -> Problem {
    Problem {
        prompt,
        solution,
        check: Check::Anti(f),
    }
}
fn deriv(prompt: String, target: String) -> Problem {
    Problem {
        prompt,
        solution: target.clone(),
        check: Check::Same(target),
    }
}
fn num(prompt: String, v: f64) -> Problem {
    Problem {
        prompt,
        solution: v.to_string(),
        check: Check::Number(v),
    }
}
fn int(prompt: String, v: i64) -> Problem {
    Problem {
        prompt,
        solution: v.to_string(),
        check: Check::Int(v as f64),
    }
}

fn sup(n: i64) -> String {
    n.to_string()
        .bytes()
        .map(|d| crate::SUPS[(d - b'0') as usize])
        .collect()
}
fn k(n: i64) -> String {
    if n == 1 {
        String::new()
    } else {
        n.to_string()
    }
}
fn poly(terms: &[(i64, i64)]) -> String {
    let mut s = String::new();
    for &(c, n) in terms.iter().filter(|t| t.0 != 0) {
        s += match (s.is_empty(), c < 0) {
            (true, true) => "−",
            (true, false) => "",
            (false, true) => " − ",
            _ => " + ",
        };
        let a = c.abs();
        s += &match n {
            0 => a.to_string(),
            1 => format!("{}x", k(a)),
            _ => format!("{}x{}", k(a), sup(n)),
        };
    }
    if s.is_empty() {
        "0".into()
    } else {
        s
    }
}

pub fn pool_size(course: &str, tier: u8) -> Option<usize> {
    Some(match (course, tier) {
        ("ingenieria-computacion", 1) => 3,
        ("ingenieria-computacion", 2) => 6,
        ("ingenieria-computacion", 3) => 4,
        ("preescolar", 1) => 2,
        ("preescolar", 2 | 3) => 3,
        (
            "ic-algebra" | "ic-sociedad" | "ic-geometria" | "ic-fisica" | "ic-programacion"
            | "ic-lineal",
            1..=3,
        ) => 2,
        _ => return None,
    })
}

#[derive(Clone, Copy)]
pub struct TierInfo {
    pub tier: u8,
    pub label: &'static str,
    pub seconds: u64,
    pub problem_count: usize,
}

#[derive(Clone, Copy)]
pub struct ProgramInfo {
    pub id: &'static str,
    pub name: &'static str,
    pub badge: &'static str,
    pub tiers: [TierInfo; 3],
}

fn tier_info(course: &'static str, tier: u8, label: &'static str, seconds: u64) -> TierInfo {
    TierInfo {
        tier,
        label,
        seconds,
        problem_count: pool_size(course, tier).expect("catalog tiers must have a problem pool"),
    }
}

pub fn program_catalog() -> [ProgramInfo; 2] {
    [
        ProgramInfo {
            id: "ingenieria-computacion",
            name: "Cálculo (Ingeniería en Computación)",
            badge: "∫",
            tiers: [
                tier_info("ingenieria-computacion", 1, "Básico: polinomios", 75),
                tier_info(
                    "ingenieria-computacion",
                    2,
                    "Medio: trigonometría, exponenciales y regla del producto",
                    120,
                ),
                tier_info(
                    "ingenieria-computacion",
                    3,
                    "Avanzado: sustitución y por partes",
                    180,
                ),
            ],
        },
        ProgramInfo {
            id: "preescolar",
            name: "Conteo (Preescolar)",
            badge: "🧸",
            tiers: [
                tier_info("preescolar", 1, "Básico: contar y sumar hasta 10", 20),
                tier_info("preescolar", 2, "Medio: sumar y restar hasta 20", 25),
                tier_info(
                    "preescolar",
                    3,
                    "Avanzado: faltantes, comparar y grupos",
                    30,
                ),
            ],
        },
    ]
}

pub fn is_duel_course(course: &str) -> bool {
    program_catalog().iter().any(|program| program.id == course)
}

pub fn time_limit_sec(course: &str, tier: u8) -> Option<u64> {
    program_catalog()
        .iter()
        .find(|program| program.id == course)
        .and_then(|program| program.tiers.iter().find(|info| info.tier == tier))
        .map(|info| info.seconds)
}

fn calc(tier: u8, kind: usize, r: &mut Rng) -> Problem {
    match (tier, kind) {
        (1, 0) => {
            let n = r.int(2, 4);
            let m = r.int(1, n - 1);
            let (p, j, c) = (r.int(1, 3), r.int(1, 3), r.int(1, 6));
            let (a, b) = (p * (n + 1), j * (m + 1));
            anti(
                format!("∫ ({}) dx", poly(&[(a, n), (b, m), (c, 0)])),
                format!("{a}x^{n}+{b}x^{m}+{c}"),
                format!("{p}x^{}+{j}x^{}+{c}x", n + 1, m + 1),
            )
        }
        (1, 1) => {
            let n = r.int(3, 5);
            let a = r.int(1, 4);
            let m = r.int(2, n - 1);
            let (b, c) = (r.int(1, 5), r.int(2, 9));
            deriv(
                format!("d/dx ({})", poly(&[(a, n), (-b, m), (c, 1)])),
                format!("{}x^{}-{}x^{}+{c}", a * n, n - 1, b * m, m - 1),
            )
        }
        (1, _) => {
            let (n, j, up) = (r.int(1, 3), r.int(1, 4), r.int(1, 3));
            let a = j * (n + 1);
            let e = if n == 1 { String::new() } else { sup(n) };
            num(
                format!("∫₀{} {}x{e} dx", sup(up), k(a)),
                (j * up.pow(n as u32 + 1)) as f64,
            )
        }
        (2, 0) => {
            let (a, b) = (r.int(1, 5), r.int(1, 5));
            anti(
                format!("∫ ({}sen x + {}cos x) dx", k(a), k(b)),
                format!("{a}sin(x)+{b}cos(x)"),
                format!("-{a}cos(x)+{b}sin(x)"),
            )
        }
        (2, 1) => {
            let (p, j) = (r.int(1, 6), r.int(1, 4));
            anti(
                format!("∫ ({}eˣ + {}x) dx", k(p), 2 * j),
                format!("{p}e^x+{}x", 2 * j),
                format!("{p}e^x+{j}x^2"),
            )
        }
        (2, 2) => {
            let (a, b) = (r.int(1, 6), r.int(1, 7));
            anti(
                format!("∫ ({a}/x + {b}) dx   (x > 0)"),
                format!("{a}/x+{b}"),
                format!("{a}ln(x)+{b}x"),
            )
        }
        (2, 3) => {
            let p = r.int(2, 6);
            match r.int(0, 2) {
                0 => deriv(format!("d/dx sen({p}x)"), format!("{p}cos({p}x)")),
                1 => deriv(format!("d/dx cos({p}x)"), format!("-{p}sin({p}x)")),
                _ => deriv(format!("d/dx e^({p}x)"), format!("{p}e^({p}x)")),
            }
        }
        (2, 4) => {
            let n = r.int(2, 4);
            let m = n - 1;
            if r.int(0, 1) == 0 {
                deriv(
                    format!("d/dx (x{}·eˣ)", sup(n)),
                    format!("{n}x^{m}e^x+x^{n}e^x"),
                )
            } else {
                deriv(
                    format!("d/dx (x{}·sen x)", sup(n)),
                    format!("{n}x^{m}sin(x)+x^{n}cos(x)"),
                )
            }
        }
        (2, _) => {
            let a = r.int(1, 5);
            match r.int(0, 2) {
                0 => num(format!("∫₀^π {}sen x dx", k(a)), (2 * a) as f64),
                1 => num(format!("∫₀^(π/2) {}cos x dx", k(a)), a as f64),
                _ => num(format!("∫₁^e {a}/x dx"), a as f64),
            }
        }
        (_, 0) => {
            let a = r.int(1, 4);
            if r.int(0, 1) == 0 {
                anti(
                    format!("∫ {}x·cos(x²) dx", 2 * a),
                    format!("{}x cos(x^2)", 2 * a),
                    format!("{a}sin(x^2)"),
                )
            } else {
                anti(
                    format!("∫ {}x²·e^(x³) dx", 3 * a),
                    format!("{}x^2 e^(x^3)", 3 * a),
                    format!("{a}e^(x^3)"),
                )
            }
        }
        (_, 1) => {
            let (j, c) = (r.int(1, 4), r.int(1, 5));
            anti(
                format!("∫ {}x/(x² + {c}) dx", 2 * j),
                format!("{}x/(x^2+{c})", 2 * j),
                format!("{j}ln(x^2+{c})"),
            )
        }
        (_, 2) => {
            let p = r.int(1, 3);
            let w = r.int(0, 3);
            let q = k(p);
            match w {
                0 => anti(
                    format!("∫ {q}x·eˣ dx"),
                    format!("{p}x e^x"),
                    format!("{p}(x-1)e^x"),
                ),
                1 => anti(
                    format!("∫ {q}x·sen x dx"),
                    format!("{p}x sin(x)"),
                    format!("{p}(sin(x)-x cos(x))"),
                ),
                2 => anti(
                    format!("∫ {q}x·cos x dx"),
                    format!("{p}x cos(x)"),
                    format!("{p}(cos(x)+x sin(x))"),
                ),
                _ => anti(
                    format!("∫ {q}ln x dx   (x > 0)"),
                    format!("{p}ln(x)"),
                    format!("{p}(x ln(x)-x)"),
                ),
            }
        }
        _ => {
            let n = r.int(2, 4);
            if r.int(0, 1) == 0 {
                num(
                    format!("∫₀¹ 2x·(x² + 1){} dx", sup(n)),
                    (2f64.powi(n as i32 + 1) - 1.0) / (n + 1) as f64,
                )
            } else {
                num("∫₀¹ 2x·e^(x²) dx".into(), E - 1.0)
            }
        }
    }
}

fn pre(tier: u8, kind: usize, r: &mut Rng) -> Problem {
    const EMO: [&str; 6] = ["🍎", "⭐", "🐟", "🎈", "🐞", "🍪"];
    match (tier, kind) {
        (1, 0) => {
            let n = r.int(3, 9);
            let e = EMO[r.int(0, 5) as usize];
            int(format!("¿Cuántos hay?  {}", e.repeat(n as usize)), n)
        }
        (1, _) => {
            let (a, b) = (r.int(1, 5), r.int(1, 5));
            int(format!("{a} + {b} = ?"), a + b)
        }
        (2, 0) => {
            let (a, b) = (r.int(6, 12), r.int(4, 9));
            int(format!("{a} + {b} = ?"), a + b)
        }
        (2, 1) => {
            let a = r.int(8, 20);
            let b = r.int(1, a - 1);
            int(format!("{a} − {b} = ?"), a - b)
        }
        (2, _) => {
            let (a, b, c) = (r.int(1, 6), r.int(1, 6), r.int(1, 6));
            int(format!("{a} + {b} + {c} = ?"), a + b + c)
        }
        (_, 0) => {
            let a = r.int(3, 9);
            let t = r.int(a + 2, 20);
            int(format!("{a} + ? = {t}"), t - a)
        }
        (_, 1) => {
            let a = r.int(10, 40);
            let mut b = r.int(10, 40);
            if a == b {
                b += 1;
            }
            int(format!("¿Cuál es mayor, {a} o {b}?"), a.max(b))
        }
        _ => {
            let (a, b) = (r.int(2, 9), r.int(2, 9));
            int(format!("{a} grupos de {b}  ({a} × {b} = ?)"), a * b)
        }
    }
}

pub fn make_problem(course: &str, tier: u8, seed: &str, index: usize) -> Option<Problem> {
    let len = pool_size(course, tier)?;
    let mut order: Vec<usize> = (0..len).collect();
    let mut r = Rng::new(&format!("{seed}|{course}|{tier}"));
    for i in (1..len).rev() {
        let j = r.int(0, i as i64) as usize;
        order.swap(i, j);
    }
    let mut r = Rng::new(&format!("{seed}|{course}|{tier}|{index}"));
    let kind = order[index % len];
    Some(match course {
        "preescolar" => pre(tier, kind, &mut r),
        "ingenieria-computacion" => calc(tier, kind, &mut r),
        _ => {
            let (prompt, v) = unit(course, tier, kind, &mut r);
            int(prompt, v)
        }
    })
}
