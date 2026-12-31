//! Problemas de las unidades de Ingeniería en Computación: (enunciado, respuesta).
//! El orden de las llamadas al azar es el mismo que en `problems.js`.
use crate::problems::Rng;

fn two(r: &mut Rng, a: i64, b: i64) -> (i64, i64) { (r.int(a, b), r.int(a, b)) }

pub(crate) fn unit(course: &str, tier: u8, kind: usize, r: &mut Rng) -> (String, i64) {
    match (course, tier, kind) {
        ("ic-algebra", 1, 0) => { let (a, x) = two(r, 2, 9); (format!("Resuelve: x + {a} = {}", a + x), x) }
        ("ic-algebra", 1, _) => { let (a, x) = two(r, 2, 9); (format!("Resuelve: {a}x = {}", a * x), x) }
        ("ic-algebra", 2, 0) => { let (a, x) = two(r, 2, 9); let b = r.int(1, 20); (format!("Resuelve: {a}x + {b} = {}", a * x + b), x) }
        ("ic-algebra", 2, _) => { let (a, b) = two(r, 1, 12); (format!("Raíz mayor de x² − {}x + {} = 0", a + b, a * b), a.max(b)) }
        ("ic-algebra", _, 0) => { let a = r.int(2, 7); (format!("Resto de dividir x³ + 2x + 1 entre (x − {a})"), a * a * a + 2 * a + 1) }
        ("ic-algebra", ..) => { let n = r.int(4, 15); (format!("Coeficiente de x² en (x + 1)^{n}"), n * (n - 1) / 2) }

        ("ic-sociedad", 1, 0) => { let n = r.int(2, 64); (format!("¿Cuántos bits hay en {n} bytes?"), 8 * n) }
        ("ic-sociedad", 1, _) => { let n = r.int(3, 31); (format!("Pasa a decimal el binario {n:b}"), n) }
        ("ic-sociedad", 2, 0) => { let n = r.int(2, 64); (format!("¿Cuántos bytes son {n} KiB?"), 1024 * n) }
        ("ic-sociedad", 2, _) => { let n = r.int(26, 255); (format!("Pasa a decimal el hexadecimal {n:X}"), n) }
        ("ic-sociedad", _, 0) => { let n = r.int(5, 16); (format!("¿Cuántos valores distintos caben en {n} bits?"), 1 << n) }
        ("ic-sociedad", ..) => { let s = r.int(2, 20); let t = r.int(3, 40); (format!("Segundos para enviar {} MB a {s} Mbit/s", s * t), 8 * t) }

        ("ic-geometria", 1, 0) => { let (a, m) = two(r, 2, 9); (format!("Pendiente de la recta por (0, 0) y ({a}, {})", a * m), m) }
        ("ic-geometria", 1, _) => { let (a, b) = two(r, 1, 20); (format!("Coordenada x del punto medio entre ({}, 0) y ({}, 0)", 2 * a, 2 * b), a + b) }
        ("ic-geometria", 2, 0) => { let k = r.int(1, 9); (format!("Distancia entre (0, 0) y ({}, {})", 3 * k, 4 * k), 5 * k) }
        ("ic-geometria", 2, _) => { let n = r.int(2, 15); (format!("Radio del círculo x² + y² = {}", n * n), n) }
        ("ic-geometria", _, 0) => { let a = r.int(6, 12); let b = r.int(2, 5); (format!("Semieje mayor de x²/{} + y²/{} = 1", a * a, b * b), a) }
        ("ic-geometria", ..) => { let h = r.int(1, 6); let k = r.int(1, 20); (format!("Ordenada del vértice de y = x² − {}x + {k}", 2 * h), k - h * h) }

        ("ic-fisica", 1, 0) => { let (v, t) = two(r, 2, 9); (format!("Recorres {} m en {t} s. Velocidad en m/s", v * t), v) }
        ("ic-fisica", 1, _) => { let (m, a) = two(r, 2, 9); (format!("Fuerza (N) para acelerar {m} kg a {a} m/s²"), m * a) }
        ("ic-fisica", 2, 0) => { let a = 2 * r.int(1, 6); let t = r.int(2, 9); (format!("Desde el reposo con {a} m/s², distancia en {t} s (m)"), a * t * t / 2) }
        ("ic-fisica", 2, _) => { let (f, d) = two(r, 3, 30); (format!("Trabajo (J) de {f} N a lo largo de {d} m"), f * d) }
        ("ic-fisica", _, 0) => { let m = 2 * r.int(1, 9); let v = r.int(2, 12); (format!("Energía cinética (J) de {m} kg a {v} m/s"), m * v * v / 2) }
        ("ic-fisica", ..) => { let (i, o) = two(r, 2, 25); (format!("Voltaje (V) con {i} A en {o} Ω"), i * o) }

        ("ic-programacion", 1, 0) => { let a = r.int(10, 99); let b = r.int(2, 9); (format!("¿Cuánto es {a} % {b}? (residuo)"), a % b) }
        ("ic-programacion", 1, _) => { let (a, b) = two(r, 2, 40); (format!("x = {a}; x += {b}. ¿Cuánto vale x?"), a + b) }
        ("ic-programacion", 2, 0) => { let n = r.int(4, 30); (format!("s = 0; para i de 1 a {n}: s += i. ¿s?"), n * (n + 1) / 2) }
        ("ic-programacion", 2, _) => { let a = r.int(50, 400); let b = r.int(3, 9); (format!("División entera {a} // {b}"), a / b) }
        ("ic-programacion", _, 0) => { let n = r.int(4, 9); (format!("f(n) = n·f(n−1), f(1) = 1. ¿f({n})?"), (2..=n).product()) }
        ("ic-programacion", ..) => { let (n, m) = two(r, 5, 30); (format!("Iteraciones de dos ciclos anidados de {n} y {m}"), n * m) }

        ("ic-lineal", 1, 0) => { let (a, b) = two(r, 2, 9); let (c, d) = two(r, 2, 9); (format!("({a}, {b}) · ({c}, {d})"), a * c + b * d) }
        ("ic-lineal", 1, _) => { let (a, b) = two(r, 1, 30); (format!("Traza de [[{a}, 1], [1, {b}]]"), a + b) }
        ("ic-lineal", 2, 0) => { let (a, b) = two(r, 2, 9); let (c, d) = two(r, 2, 9); (format!("det [[{a}, {b}], [{c}, {d}]]"), a * d - b * c) }
        ("ic-lineal", 2, _) => { let x = r.int(5, 30); let y = r.int(1, 4); (format!("x + y = {}, x − y = {}. ¿x?", x + y, x - y), x) }
        ("ic-lineal", _, 0) => { let (a, b) = two(r, 2, 9); (format!("Mayor valor propio de [[{a}, {b}], [{b}, {a}]]"), a + b) }
        _ => { let k = r.int(2, 40); (format!("A es 3×3 y det A = {k}. det(2A) = ?"), 8 * k) }
    }
}
