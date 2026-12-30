// Jefes finales (respuesta abierta) de las secciones 8–14 de Cálculo y las 9 secciones de Álgebra Superior.
// Una pregunta por tramo de vida; la última es capciosa. Respuestas ya normalizadas (minúsculas, sin espacios, x^2, sin decimales).
import {lessons} from './exercises.js';
const T=(q,a,ph,why)=>({t:'type',q,a,ph,why});
Object.assign(lessons,{
'boss-cociente':[
 T('Si f(x) = x/(x + 1), ¿cuánto vale f′(0)? Escribe el número.',['1'],'Ej: 2','f′ = 1/(x+1)²; en 0 vale 1.'),
 T('En la circunferencia x² + y² = 25, ¿cuánto vale dy/dx en (3, 4)? Escribe la fracción.',['-3/4'],'Ej: 1/2','y′ = −x/y = −3/4.'),
 T('El radio de un círculo crece 3 cm/s. Cuando r = 2 cm, ¿cuánto vale dA/dt en cm²/s? Escribe la expresión.',['12π','12pi'],'Ej: 6π','dA/dt = 2πr·r′ = 2π·2·3 = 12π.'),
 T('¿Cuánto vale la derivada de 1/x en x = 2? Escribe la fracción.',['-1/4'],'Ej: 1/4','(1/x)′ = −1/x² = −1/4.'),
 T('Sea f(x) = x²/x. ¿Cuánto vale f′(3)? Escribe el número.',['1'],'Ej: 2','Capciosa: f(x) = x para x ≠ 0, y el cociente da (2x·x − x²)/x² = 1.')],
'boss-trascendentes':[
 T('¿Cuánto vale la derivada de e³ˣ en x = 0? Escribe el número.',['3'],'Ej: 1','3e³ˣ en 0 es 3.'),
 T('¿Cuánto vale (ln x)′ en x = 4? Escribe la fracción.',['1/4'],'Ej: 4','1/x = 1/4.'),
 T('¿Cuál es la pendiente de y = sin x en x = 0? Escribe el número.',['1'],'Ej: 0','cos 0 = 1.'),
 T('Deriva x·eˣ y evalúa en x = 0. Escribe el número.',['1'],'Ej: 0','(x eˣ)′ = eˣ + x eˣ; en 0 vale 1.'),
 T('¿Cuánto vale la derivada de e² respecto a x? Escribe el número.',['0'],'Ej: 1','Capciosa: e² es una constante, no la función eˣ.')],
'boss-forma':[
 T('Calcula lím(x→0) sin x / x. Escribe el número.',['1'],'Ej: 0','L’Hôpital: cos x → 1.'),
 T('f(x) = x³. ¿Cuánto vale f″(2)? Escribe el número.',['12'],'Ej: 6','f″ = 6x; en 2 vale 12.'),
 T('Calcula lím(x→3) (x² − 9)/(x − 3). Escribe el número.',['6'],'Ej: 3','2x → 6.'),
 T('f(x) = x² en [0, 4]. ¿Qué c cumple el teorema del valor medio? Escribe el número.',['2'],'Ej: 1','Pendiente media 4 = 2c, c = 2.'),
 T('Calcula lím(x→∞) (x + sin x)/x. Escribe el número.',['1'],'Ej: 0','Capciosa: 1 + sin x/x → 1, aunque L’Hôpital no decide aquí.')],
'boss-linealizacion':[
 T('f(x) = x², a = 1. ¿Cuánto vale L(2), con L la linealización en 1? Escribe el número.',['3'],'Ej: 4','L(x) = 1 + 2(x − 1); L(2) = 3.'),
 T('Newton para x² − 2 con x₀ = 1: ¿cuánto vale x₁? Escribe la fracción.',['3/2'],'Ej: 2','1 − (−1)/2 = 3/2.'),
 T('¿Cuánto vale la derivada de √x en x = 4? Escribe la fracción.',['1/4'],'Ej: 1/2','1/(2√x) = 1/4.'),
 T('Método babilónico para √9 con x₀ = 1: ¿cuánto vale x₁? Escribe el número.',['5'],'Ej: 3','(1 + 9/1)/2 = 5.'),
 T('Newton para x^(1/3) con x₀ = 1 produce x₁ = −2x₀. ¿Cuánto vale x₁? Escribe el número.',['-2'],'Ej: 0','Capciosa: aunque la raíz es 0, el método se aleja de ella.')],
'boss-tecnicas':[
 T('Calcula ∫₀¹ 2x e^{x²} dx. Escribe la expresión.',['e-1'],'Ej: e','u = x²: [eᵘ]₀¹ = e − 1.'),
 T('Calcula ∫₀¹ x eˣ dx. Escribe el número.',['1'],'Ej: e','Por partes: 1.'),
 T('Calcula ∫₁^e (1/x) dx. Escribe el número.',['1'],'Ej: e','ln e − ln 1 = 1.'),
 T('¿Qué área encierran y = x e y = x² entre 0 y 1? Escribe la fracción.',['1/6'],'Ej: 1/2','1/2 − 1/3 = 1/6.'),
 T('Calcula ∫₀² |x − 1| dx. Escribe el número.',['1'],'Ej: 0','Capciosa: son dos triángulos de área 1/2; no hay cancelación.')],
'boss-series':[
 T('Calcula Σ (1/2)ⁿ desde n = 0. Escribe el número.',['2'],'Ej: 1','1/(1 − 1/2) = 2.'),
 T('Calcula lím(n→∞) (2n + 1)/n. Escribe el número.',['2'],'Ej: 1','2 + 1/n → 2.'),
 T('¿Cuánto vale el coeficiente de x³ en la serie de Maclaurin de eˣ? Escribe la fracción.',['1/6'],'Ej: 1/2','1/3! = 1/6.'),
 T('Calcula Σ (1/4)ⁿ desde n = 0. Escribe la fracción.',['4/3'],'Ej: 2','1/(1 − 1/4) = 4/3.'),
 T('¿Converge la serie armónica Σ1/n? Escribe «sí» o «no».',['no','diverge'],'Ej: sí','Capciosa: sus términos tienden a 0, pero la suma crece sin límite.')],
'boss-multivariable':[
 T('f(x, y) = x²y³. ¿Cuánto vale ∂f/∂x en (1, 1)? Escribe el número.',['2'],'Ej: 3','2xy³ = 2.'),
 T('f(x, y) = x² + y². ¿Cuánto mide |∇f| en (3, 4)? Escribe el número.',['10'],'Ej: 5','√(6² + 8²) = 10.'),
 T('f(x) = x², η = 1/4, x₀ = 4. ¿Cuánto vale x₁? Escribe el número.',['2'],'Ej: 3','4 − (1/4)·8 = 2.'),
 T('Calcula ∫₀¹∫₀² xy dy dx. Escribe el número.',['1'],'Ej: 2','∫₀¹ 2x dx = 1.'),
 T('f(x, y) = x² − y² tiene ∇f = 0 en el origen. ¿Qué tipo de punto es? Escribe una palabra.',['silla','puntosilla','puntodesilla'],'Ej: mínimo','Capciosa: sube en x y baja en y; es un punto silla.')],
// ═══ Álgebra Superior ═══
'boss-logica':[
 T('¿Cuántas filas tiene la tabla de verdad de una fórmula con 4 variables? Escribe el número.',['16'],'Ej: 8','2⁴ = 16.'),
 T('En una tabla de p y q, ¿cuántas de las 4 filas hacen falsa a p → q? Escribe el número.',['1'],'Ej: 2','Solo p verdadera y q falsa.'),
 T('¿Cuántas funciones booleanas distintas hay de 2 variables? Escribe el número.',['16'],'Ej: 4','Cada una de las 4 filas puede valer 0 o 1: 2⁴ = 16.'),
 T('¿Cuántas filas falsas tiene una tautología? Escribe el número.',['0'],'Ej: 1','Es verdadera en todas las filas.'),
 T('¿Es verdadero o falso «∀x ∈ ∅, x > 5»? Escribe «verdadero» o «falso».',['verdadero','verdadera'],'Ej: falso','Capciosa: es vacuamente verdadero, porque no hay ningún x que lo contradiga.')],
'boss-conjuntos':[
 T('Un conjunto A tiene 4 elementos. ¿Cuántos subconjuntos tiene? Escribe el número.',['16'],'Ej: 8','2⁴ = 16.'),
 T('|A| = 10, |B| = 7, |A ∩ B| = 3. ¿Cuánto vale |A ∪ B|? Escribe el número.',['14'],'Ej: 17','10 + 7 − 3.'),
 T('¿Cuántas funciones hay de un conjunto de 3 elementos a uno de 2? Escribe el número.',['8'],'Ej: 6','2³ = 8.'),
 T('¿Cuántas clases de equivalencia tiene la congruencia módulo 6? Escribe el número.',['6'],'Ej: 3','Una por residuo: 0 a 5.'),
 T('¿Cuántos elementos tiene {∅}? Escribe el número.',['1'],'Ej: 0','Capciosa: contiene un elemento, el conjunto vacío.')],
'boss-induccion':[
 T('Calcula 1 + 2 + … + 20. Escribe el número.',['210'],'Ej: 200','20·21/2 = 210.'),
 T('Con F₁ = F₂ = 1, ¿cuánto vale F₁₂? Escribe el número.',['144'],'Ej: 89','…, 55, 89, 144.'),
 T('¿Cuántos movimientos mínimos requieren las torres de Hanoi con 5 discos? Escribe el número.',['31'],'Ej: 15','2⁵ − 1 = 31.'),
 T('Calcula Σ(2k − 1) para k = 1 a 9. Escribe el número.',['81'],'Ej: 45','n² = 81.'),
 T('Con sellos de 4 y 5 centavos, ¿cuál es el mayor monto que NO se puede pagar? Escribe el número.',['11'],'Ej: 12','Capciosa: 4·5 − 4 − 5 = 11.')],
'boss-combinatoria':[
 T('Calcula C(6, 2). Escribe el número.',['15'],'Ej: 12','6!/(2!4!) = 15.'),
 T('¿De cuántas maneras se ordenan 5 libros distintos? Escribe el número.',['120'],'Ej: 25','5! = 120.'),
 T('¿Cuál es el coeficiente de x³ en (1 + x)⁵? Escribe el número.',['10'],'Ej: 5','C(5, 3) = 10.'),
 T('¿Cuántos códigos de 4 dígitos tienen todos los dígitos distintos? Escribe el número.',['5040'],'Ej: 1000','10·9·8·7.'),
 T('¿De cuántas maneras se ordenan las letras de MAMA? Escribe el número.',['6'],'Ej: 24','Capciosa: 4!/(2!·2!) = 6.')],
'boss-divisibilidad':[
 T('Calcula mcd(48, 18). Escribe el número.',['6'],'Ej: 3','Euclides.'),
 T('Calcula mcm(6, 10). Escribe el número.',['30'],'Ej: 60','2·3·5 = 30.'),
 T('Calcula mcd(252, 105). Escribe el número.',['21'],'Ej: 7','Euclides en tres pasos.'),
 T('¿Cuántos divisores positivos tiene 84? Escribe el número.',['12'],'Ej: 6','84 = 2²·3·7: (2+1)(1+1)(1+1).'),
 T('¿Cuánto vale mcd(100, 101)? Escribe el número.',['1'],'Ej: 100','Capciosa: dos enteros consecutivos siempre son coprimos.')],
'boss-modular':[
 T('¿Cuánto es 17 mod 5? Escribe el número.',['2'],'Ej: 1','17 = 3·5 + 2.'),
 T('¿Cuál es el inverso de 3 módulo 7? Escribe el número.',['5'],'Ej: 2','3·5 = 15 ≡ 1.'),
 T('Calcula 2¹⁰⁰ mod 7. Escribe el número.',['2'],'Ej: 1','2³ ≡ 1 y 100 = 3·33 + 1.'),
 T('Calcula 2¹⁰ mod 11. Escribe el número.',['1'],'Ej: 2','1024 = 93·11 + 1.'),
 T('¿Cuántos inversos multiplicativos tiene el 6 módulo 9? Escribe el número.',['0'],'Ej: 1','Capciosa: mcd(6, 9) = 3 ≠ 1, no hay inverso.')],
'boss-complejos':[
 T('Calcula |3 + 4i|. Escribe el número.',['5'],'Ej: 7','√25 = 5.'),
 T('Calcula (1 + i)(1 − i). Escribe el número.',['2'],'Ej: 0','1 − i² = 2.'),
 T('Calcula i²⁰²⁶. Escribe el número.',['-1'],'Ej: 1','2026 mod 4 = 2.'),
 T('Calcula (1 + i)². Escribe el número complejo.',['2i'],'Ej: 1+i','1 + 2i − 1 = 2i.'),
 T('¿Cuántas soluciones complejas tiene x⁴ = 1? Escribe el número.',['4'],'Ej: 2','Capciosa: no solo ±1; también ±i.')],
'boss-polinomios':[
 T('P(x) = x² + 2x + 3. ¿Cuál es el residuo de dividir entre x − 2? Escribe el número.',['11'],'Ej: 3','P(2) = 11.'),
 T('Calcula el discriminante de x² + 2x + 5. Escribe el número.',['-16'],'Ej: 4','4 − 20 = −16.'),
 T('¿Cuánto suman las raíces de x² − 7x + 10? Escribe el número.',['7'],'Ej: 10','Vieta.'),
 T('¿Cuál es el grado de (x² + 1)(x³ − 2)? Escribe el número.',['5'],'Ej: 3','2 + 3 = 5.'),
 T('¿Cuántas raíces complejas tiene x² + 1? Escribe el número.',['2'],'Ej: 0','Capciosa: no tiene raíces reales, pero sí ±i.')],
'boss-matrices':[
 T('Calcula det [[1, 2], [3, 4]]. Escribe el número.',['-2'],'Ej: 2','1·4 − 2·3.'),
 T('Resuelve x + y = 5 y x − y = 1. ¿Cuánto vale x? Escribe el número.',['3'],'Ej: 2','2x = 6.'),
 T('Calcula la entrada (1, 1) de [[1, 2], [0, 1]]·[[1, 0], [3, 1]]. Escribe el número.',['7'],'Ej: 1','1 + 6 = 7.'),
 T('Resuelve x + y + z = 6, y + z = 5 y z = 3. ¿Cuánto vale x? Escribe el número.',['1'],'Ej: 2','y = 2, x = 1.'),
 T('¿Cuántas soluciones tiene x + y = 2 junto con 2x + 2y = 4? Escribe «infinitas» o un número.',['infinitas','infinito','infinitos'],'Ej: 1','Capciosa: la segunda ecuación es múltiplo de la primera.')]
});
