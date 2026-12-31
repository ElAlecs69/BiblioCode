//! Port de `src/duel/expr.js`: evaluador seguro de expresiones para los duelos.

use std::f64::consts::{E, PI};

const MAX_LEN: usize = 200;
const MAX_NODES: usize = 400;
const MAX_DEPTH: usize = 40;
const C_VALUE: f64 = 1.37;
const SUPS: [char; 10] = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
pub const SAMPLE_X: [f64; 7] = [0.31, 0.57, 0.88, 1.13, 1.52, 1.97, 2.41];

#[derive(Debug, Clone, PartialEq)]
pub struct ExprError {
    pub code: &'static str,
    pub message: String,
}

fn err(code: &'static str, message: impl Into<String>) -> ExprError {
    ExprError { code, message: message.into() }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Sym { X, E, Pi, C }

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Func { Sin, Cos, Tan, Ln, Exp, Sqrt, Abs, Arctan, Arcsin, Arccos }

impl Func {
    fn name(self) -> &'static str {
        match self {
            Func::Sin => "sin", Func::Cos => "cos", Func::Tan => "tan", Func::Ln => "ln",
            Func::Exp => "exp", Func::Sqrt => "sqrt", Func::Abs => "abs",
            Func::Arctan => "arctan", Func::Arcsin => "arcsin", Func::Arccos => "arccos",
        }
    }
}

// Las más largas primero (arctan antes que tan).
const FN_NAMES: [(&str, Func); 13] = [
    ("arcsen", Func::Arcsin), ("arctan", Func::Arctan), ("arcsin", Func::Arcsin),
    ("arccos", Func::Arccos), ("sqrt", Func::Sqrt), ("atan", Func::Arctan),
    ("sin", Func::Sin), ("sen", Func::Sin), ("cos", Func::Cos), ("tan", Func::Tan),
    ("exp", Func::Exp), ("abs", Func::Abs), ("ln", Func::Ln),
];

#[derive(Debug, Clone, PartialEq)]
pub enum Node {
    Num(f64),
    Sym(Sym),
    Neg(Box<Node>),
    Fn(Func, Box<Node>),
    Bin(char, Box<Node>, Box<Node>),
}

#[derive(Debug, Clone, Copy, PartialEq)]
enum Tok { Num(f64), Sym(Sym), Fn(Func), Op(char) }

// Sustituye a NFKC solo en lo que puede aparecer en una respuesta.
fn normalize(src: &str) -> String {
    let mut s = String::new();
    let mut in_sup = false;
    for c in src.chars() {
        if let Some(d) = SUPS.iter().position(|&x| x == c) {
            if !in_sup { s.push('^'); }
            s.push((b'0' + d as u8) as char);
            in_sup = true;
            continue;
        }
        in_sup = false;
        match c {
            '−' | '–' | '—' => s.push('-'),
            '×' | '·' | '⋅' => s.push('*'),
            '÷' => s.push('/'),
            'π' | 'Π' => s.push_str("pi"),
            '√' => s.push_str("sqrt"),
            '[' | '{' => s.push('('),
            ']' | '}' => s.push(')'),
            '𝑥' => s.push('x'),
            '𝑒' => s.push('e'),
            '\u{FF01}'..='\u{FF5E}' => s.push(char::from_u32(c as u32 - 0xFEE0).unwrap_or(c)),
            _ => s.push(c),
        }
    }
    s.replace("**", "^")
}

fn tokenize(src: &str) -> Result<Vec<Tok>, ExprError> {
    let s: Vec<char> = normalize(src).chars().collect();
    if s.len() > MAX_LEN {
        return Err(err("too_long", "La expresión es demasiado larga."));
    }
    let digit = |i: usize| s.get(i).is_some_and(|c| c.is_ascii_digit());
    let sep = |i: usize| matches!(s.get(i), Some('.' | ','));
    let mut out = Vec::new();
    let mut i = 0;
    while i < s.len() {
        let ch = s[i];
        if ch.is_whitespace() || ch == '\u{FEFF}' {
            i += 1;
        } else if ch.is_ascii_digit() || ch == '.' || ch == ',' {
            if !ch.is_ascii_digit() && !digit(i + 1) {
                return Err(err("bad_char", format!("Carácter no válido: «{ch}».")));
            }
            let mut j = i;
            while digit(j) { j += 1; }
            if sep(j) && (j > i || digit(j + 1)) {
                j += 1;
                while digit(j) { j += 1; }
            }
            let text: String = s[i..j].iter().collect();
            match text.replace(',', ".").parse::<f64>() {
                Ok(v) if v.is_finite() => out.push(Tok::Num(v)),
                _ => return Err(err("bad_number", format!("Número no válido: «{text}»."))),
            }
            i = j;
        } else if ch.is_ascii_alphabetic() {
            let mut j = i;
            while j < s.len() && s[j].is_ascii_alphabetic() { j += 1; }
            let run: String = s[i..j].iter().collect();
            let lower = run.to_ascii_lowercase();
            let mut p = 0;
            while p < run.len() {
                let rest = &lower[p..];
                if let Some(&(name, f)) = FN_NAMES.iter().find(|(n, _)| rest.starts_with(n)) {
                    out.push(Tok::Fn(f));
                    p += name.len();
                } else if rest.starts_with("pi") {
                    out.push(Tok::Sym(Sym::Pi));
                    p += 2;
                } else {
                    let c = run.as_bytes()[p] as char;
                    out.push(Tok::Sym(match c {
                        'x' | 'X' => Sym::X,
                        'e' | 'E' => Sym::E,
                        'c' | 'C' => Sym::C,
                        _ => return Err(err("unknown_symbol", format!("No entiendo «{c}». Solo uso x, e, pi y C."))),
                    }));
                    p += 1;
                }
            }
            i = j;
        } else if "+-*/^()".contains(ch) {
            out.push(Tok::Op(ch));
            i += 1;
        } else {
            return Err(err("bad_char", format!("Carácter no válido: «{ch}».")));
        }
    }
    if out.is_empty() {
        return Err(err("empty", "Escribe una respuesta."));
    }
    Ok(out)
}

struct Parser { t: Vec<Tok>, p: usize, nodes: usize }

impl Parser {
    fn peek(&self) -> Option<Tok> { self.t.get(self.p).copied() }
    fn eat(&mut self) -> Option<Tok> {
        let tok = self.peek();
        self.p += 1;
        tok
    }
    fn is_op(&self, c: char) -> bool { self.peek() == Some(Tok::Op(c)) }
    fn mk(&mut self, n: Node) -> Result<Node, ExprError> {
        self.nodes += 1;
        if self.nodes > MAX_NODES {
            return Err(err("too_complex", "La expresión es demasiado compleja."));
        }
        Ok(n)
    }
    fn bin(&mut self, op: char, a: Node, b: Node) -> Result<Node, ExprError> {
        self.mk(Node::Bin(op, Box::new(a), Box::new(b)))
    }
    fn expr(&mut self, d: usize) -> Result<Node, ExprError> {
        if d > MAX_DEPTH {
            return Err(err("too_deep", "Demasiados paréntesis anidados."));
        }
        let mut a = self.term(d)?;
        while let Some(Tok::Op(op @ ('+' | '-'))) = self.peek() {
            self.p += 1;
            let b = self.term(d)?;
            a = self.bin(op, a, b)?;
        }
        Ok(a)
    }
    fn term(&mut self, d: usize) -> Result<Node, ExprError> {
        let mut a = self.unary(d)?;
        loop {
            match self.peek() {
                Some(Tok::Op(op @ ('*' | '/'))) => {
                    self.p += 1;
                    let b = self.unary(d)?;
                    a = self.bin(op, a, b)?;
                }
                // multiplicación implícita: 3x, 2(x+1), x sin(x)
                Some(Tok::Num(_) | Tok::Sym(_) | Tok::Fn(_) | Tok::Op('(')) => {
                    let b = self.power(d)?;
                    a = self.bin('*', a, b)?;
                }
                _ => return Ok(a),
            }
        }
    }
    fn unary(&mut self, d: usize) -> Result<Node, ExprError> {
        if self.is_op('-') {
            self.p += 1;
            let a = self.unary(d)?;
            return self.mk(Node::Neg(Box::new(a)));
        }
        if self.is_op('+') {
            self.p += 1;
            return self.unary(d);
        }
        self.power(d)
    }
    fn power(&mut self, d: usize) -> Result<Node, ExprError> {
        let base = self.atom(d)?;
        if !self.is_op('^') { return Ok(base); }
        self.p += 1;
        let mut neg = false;
        while let Some(Tok::Op(op @ ('+' | '-'))) = self.peek() {
            self.p += 1;
            if op == '-' { neg = !neg; }
        }
        let mut ex = self.power(d + 1)?;
        if neg { ex = self.mk(Node::Neg(Box::new(ex)))?; }
        self.bin('^', base, ex)
    }
    fn close(&mut self) -> Result<(), ExprError> {
        match self.eat() {
            Some(Tok::Op(')')) => Ok(()),
            _ => Err(err("unbalanced", "Falta cerrar un paréntesis.")),
        }
    }
    fn atom(&mut self, d: usize) -> Result<Node, ExprError> {
        match self.eat() {
            None => Err(err("incomplete", "La expresión está incompleta.")),
            Some(Tok::Num(v)) => self.mk(Node::Num(v)),
            Some(Tok::Sym(s)) => self.mk(Node::Sym(s)),
            Some(Tok::Fn(f)) => {
                if !self.is_op('(') {
                    let n = f.name();
                    return Err(err("fn_parens", format!("Escribe {n}( … ) con paréntesis, por ejemplo {n}(x).")));
                }
                self.p += 1;
                let a = self.expr(d + 1)?;
                self.close()?;
                self.mk(Node::Fn(f, Box::new(a)))
            }
            Some(Tok::Op('(')) => {
                let a = self.expr(d + 1)?;
                self.close()?;
                Ok(a)
            }
            Some(Tok::Op(c)) => Err(err("unexpected", format!("No esperaba «{c}» aquí."))),
        }
    }
}

pub fn parse(src: &str) -> Result<Node, ExprError> {
    let mut p = Parser { t: tokenize(src)?, p: 0, nodes: 0 };
    let ast = p.expr(0)?;
    if p.p < p.t.len() {
        return Err(if p.is_op(')') {
            err("unbalanced", "Hay un paréntesis de más.")
        } else {
            err("unexpected", "Expresión no válida.")
        });
    }
    Ok(ast)
}

pub fn evaluate(n: &Node, x: f64) -> f64 {
    match n {
        Node::Num(v) => *v,
        Node::Sym(Sym::X) => x,
        Node::Sym(Sym::E) => E,
        Node::Sym(Sym::Pi) => PI,
        Node::Sym(Sym::C) => C_VALUE,
        Node::Neg(a) => -evaluate(a, x),
        Node::Fn(f, a) => {
            let v = evaluate(a, x);
            match f {
                Func::Sin => v.sin(), Func::Cos => v.cos(), Func::Tan => v.tan(),
                Func::Ln => v.ln(), Func::Exp => v.exp(), Func::Sqrt => v.sqrt(),
                Func::Abs => v.abs(), Func::Arctan => v.atan(),
                Func::Arcsin => v.asin(), Func::Arccos => v.acos(),
            }
        }
        Node::Bin(op, a, b) => {
            let (a, b) = (evaluate(a, x), evaluate(b, x));
            match op {
                '+' => a + b,
                '-' => a - b,
                '*' => a * b,
                '/' => a / b,
                // JavaScript da NaN donde Rust daría 1.
                _ if b.is_nan() || (a.abs() == 1.0 && b.is_infinite()) => f64::NAN,
                _ => a.powf(b),
            }
        }
    }
}

pub fn uses_x(n: &Node) -> bool {
    match n {
        Node::Num(_) => false,
        Node::Sym(s) => *s == Sym::X,
        Node::Neg(a) | Node::Fn(_, a) => uses_x(a),
        Node::Bin(_, a, b) => uses_x(a) || uses_x(b),
    }
}

pub fn eval_number(src: &str) -> Result<f64, ExprError> {
    let ast = parse(src)?;
    if uses_x(&ast) {
        return Err(err("no_variable", "Aquí la respuesta es un número, sin x."));
    }
    let v = evaluate(&ast, f64::NAN);
    if !v.is_finite() {
        return Err(err("not_finite", "Esa expresión no da un número."));
    }
    Ok(v)
}

fn close(a: f64, b: f64, rel: f64, abs: f64) -> bool {
    a.is_finite() && b.is_finite() && (a - b).abs() <= abs + rel * a.abs().max(b.abs())
}

pub fn same_function(a: &Node, b: &Node) -> bool {
    SAMPLE_X.iter().all(|&x| close(evaluate(a, x), evaluate(b, x), 1e-6, 1e-6))
}

pub fn derivative_at(n: &Node, x: f64) -> f64 {
    let h = 1e-3 * (1.0 + x.abs());
    let f = |t| evaluate(n, t);
    (-f(x + 2.0 * h) + 8.0 * f(x + h) - 8.0 * f(x - h) + f(x - 2.0 * h)) / (12.0 * h)
}

pub fn is_antiderivative(big: &Node, f: &Node) -> bool {
    SAMPLE_X.iter().all(|&x| close(derivative_at(big, x), evaluate(f, x), 1e-5, 1e-5))
}

fn number(v: f64) -> String {
    if v.fract() == 0.0 { return format!("{v}"); }
    let s = format!("{v:.6}");
    s.trim_end_matches('0').trim_end_matches('.').to_string()
}

fn sup_int(v: f64) -> Option<String> {
    if v.fract() != 0.0 || !(0.0..=99.0).contains(&v) { return None; }
    Some((v as u32).to_string().bytes().map(|d| SUPS[(d - b'0') as usize]).collect())
}

fn prec(n: &Node) -> u8 {
    match n {
        Node::Bin('+' | '-', ..) => 1,
        Node::Bin('*' | '/', ..) => 2,
        Node::Neg(_) => 3,
        Node::Bin(..) => 4,
        _ => 6,
    }
}

fn pretty_in(n: &Node, parent: u8) -> String {
    let s = match n {
        Node::Num(v) => number(*v),
        Node::Sym(Sym::X) => "x".into(),
        Node::Sym(Sym::E) => "e".into(),
        Node::Sym(Sym::Pi) => "π".into(),
        Node::Sym(Sym::C) => "C".into(),
        Node::Neg(a) => format!("−{}", pretty_in(a, 3)),
        Node::Fn(f, a) => format!("{}({})", f.name(), pretty_in(a, 0)),
        Node::Bin(op, a, b) => {
            let p = prec(n);
            if *op == '^' {
                let sup = match **b { Node::Num(v) => sup_int(v), _ => None };
                match sup {
                    Some(sp) => pretty_in(a, 5) + &sp,
                    None => format!("{}^{}", pretty_in(a, 5), pretty_in(b, 5)),
                }
            } else {
                let mid = match op { '*' => "·", '/' => "/", '-' => " − ", _ => " + " };
                format!("{}{mid}{}", pretty_in(a, p), pretty_in(b, p + 1))
            }
        }
    };
    if prec(n) < parent { format!("({s})") } else { s }
}

pub fn pretty(n: &Node) -> String { pretty_in(n, 0) }
pub mod problems;
mod units;
