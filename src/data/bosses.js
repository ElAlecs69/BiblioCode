// Jefes finales de sección: preguntas ABIERTAS (respuesta escrita, sin opciones). Una pregunta por cada tramo de vida del jefe
// (con n preguntas: 100/(n+1) % cada una). Las respuestas aceptadas se escriben ya normalizadas: minúsculas, sin espacios, x^2 en vez de x².
// Cada jefe mezcla lo aprendido en la sección con una pregunta capciosa tipo olimpiada (la última).
import {lessons} from './exercises.js';
const T=(q,a,ph,why)=>({t:'type',q,a,ph,why});
Object.assign(lessons,{
'boss-conteo':[
 T('Cuenta: 4 grupos de 5 marcas y 3 sueltas. ¿Cuántas marcas hay en total? Escribe el número.',['23'],'Ej: 12','4 grupos de 5 son 20, y 3 más: 23.'),
 T('Reparte 12 peces entre 3 familias por igual. ¿Cuántos peces recibe cada familia?',['4'],'Ej: 2','Repartes de uno en uno: 12 entre 3 son 4 para cada familia.'),
 T('Cuenta hacia atrás de 5 en 5: 20, 15, 10, … ¿qué número sigue?',['5'],'Ej: 8','20, 15, 10, 5: cada paso resta 5.'),
 T('Una cerca recta tiene 8 postes en línea. ¿Cuántos tramos de cerca hay entre ellos?',['7'],'Ej: 5','Problema del poste: n postes dejan n − 1 tramos.'),
 T('En una fiesta de 7 personas, cada una saluda de mano exactamente una vez a cada una de las otras. ¿Cuántos saludos hay?',['21'],'Ej: 10','Cada persona saluda a 6: 7 × 6 = 42 «manos dadas», pero cada saludo cuenta dos veces: 42 ÷ 2 = 21.')],
'boss-uruk':[
 T('Un sobre guarda 7 fichas de grano y 5 de aceite. ¿Cuántas fichas hay en total?',['12'],'Ej: 9','7 + 5 = 12 fichas.'),
 T('En la tablilla cada círculo vale 10 y cada cuña vale 1. Hay 5 círculos y 3 cuñas. ¿Qué número es?',['53'],'Ej: 24','50 + 3 = 53.'),
 T('Con símbolos de valor 1 y 10, ¿cuántos símbolos necesitas como mínimo para escribir 47?',['11'],'Ej: 5','4 círculos y 7 cuñas: 11 símbolos.'),
 T('Con símbolos de 1, 10 y 60, ¿cuántos símbolos necesitas como mínimo para escribir 130?',['3'],'Ej: 5','60 + 60 + 10 = 130: tres símbolos.'),
 T('Un sobre muestra 7 marcas por fuera, pero al romperlo hay 6 fichas. ¿Cuántas fichas faltan?',['1'],'Ej: 2','7 − 6 = 1: la información no coincide, hay un error o un fraude.')],
'boss-valor':[
 T('¿Cuánto vale la cifra 4 en 3427? Escribe el número.',['400'],'Ej: 40','Está en el lugar de las centenas: 4 × 100.'),
 T('Calcula 59 + 68. Escribe el número.',['127'],'Ej: 100','9 + 8 = 17 (1 decena se canjea), 5 + 6 + 1 = 12 decenas: 127.'),
 T('¿Cuántos minutos son 3 h 20 min? Escribe el número.',['200'],'Ej: 90','3 × 60 + 20 = 200.'),
 T('Al escribir los números del 1 al 30, ¿cuántas veces aparece la cifra 1?',['13'],'Ej: 10','Unidades: 1, 11, 21 (3 veces). Decenas: del 10 al 19 (10 veces). Total 13.'),
 T('¿Cuántos números de dos cifras tienen cifras que suman 9?',['9'],'Ej: 5','18, 27, 36, 45, 54, 63, 72, 81 y 90: son 9.')],
'boss-newton':[
 T('Si f(x) = x², ¿cuánto vale f′(x)? Escribe la expresión.',['2x'],'Ej: 5x','Regla de la potencia: la derivada de x² es 2x.'),
 T('Un coche pasa del km 20 al km 140 en 2 h. ¿Cuál es su velocidad media en km/h? Escribe el número.',['60'],'Ej: 50','(140 − 20)/2 = 60.'),
 T('¿Cuál es la pendiente de la recta que pasa por (1, 3) y (4, 12)? Escribe el número.',['3'],'Ej: 2','(12 − 3)/(4 − 1) = 9/3 = 3.'),
 T('¿Qué pendiente tiene la tangente a f(x) = x² en x = 3? Escribe el número.',['6'],'Ej: 4','f′(3) = 2 · 3 = 6.'),
 T('Vas 60 km a 30 km/h y regresas los mismos 60 km a 60 km/h. ¿Cuál es la velocidad media de todo el viaje en km/h? Escribe el número.',['40'],'Ej: 45','Capciosa: no es 45. Tiempo total = 2 h + 1 h = 3 h para 120 km: 120/3 = 40.')],
'boss-limite':[
 T('Calcula lím(x→1) de (x² − 1)/(x − 1). Escribe el número.',['2'],'Ej: 1','Para x ≠ 1 vale x + 1, que tiende a 2.'),
 T('Calcula lím(h→0) de [(2 + h)² − 4]/h. Escribe el número.',['4'],'Ej: 2','(4 + 4h + h² − 4)/h = 4 + h → 4.'),
 T('¿Cuánto vale la derivada de f(x) = x² en x = 5? Escribe el número.',['10'],'Ej: 5','f′(5) = 2 · 5 = 10.'),
 T('Sea f(x) = x si x ≠ 2 y f(2) = 10. ¿Cuánto vale lím(x→2) f(x)? Escribe el número.',['2'],'Ej: 10','Capciosa: el valor aislado f(2) = 10 no cuenta.'),
 T('¿Es derivable f(x) = |x − 3| en x = 3? Responde sí o no.',['no'],'sí / no','Hay un pico: las pendientes laterales son −1 y 1, no coinciden.')],
'boss-reglas':[
 T('Deriva 3x⁴. Escribe la expresión.',['12x^3'],'Ej: 5x^2','3 · 4x³ = 12x³.'),
 T('Deriva 5x² − 7x + 9. Escribe la expresión.',['10x-7'],'Ej: 3x+1','10x − 7 + 0.'),
 T('Deriva (x + 2)² − x² (simplifica primero). Escribe el número.',['4'],'Ej: 2','(x² + 4x + 4) − x² = 4x + 4, cuya derivada es 4.'),
 T('¿Qué pendiente tiene la tangente a y = x³ en x = 2? Escribe el número.',['12'],'Ej: 6','3x² en x = 2: 12.'),
 T('La parábola y = x² − 6x + 5 tiene tangente horizontal en x = … Escribe el número.',['3'],'Ej: 1','y′ = 2x − 6 = 0 → x = 3.')],
'boss-extremos':[
 T('Si s(t) = t³ + 2t, ¿cuál es la velocidad en t = 1? Escribe el número.',['5'],'Ej: 3','v = 3t² + 2; v(1) = 5.'),
 T('Si s(t) = t³, ¿cuánto vale la aceleración en t = 2? Escribe el número.',['12'],'Ej: 6','a = 6t; a(2) = 12.'),
 T('La parábola f(x) = x² − 4x + 7 alcanza su mínimo en x = … Escribe el número.',['2'],'Ej: 1','f′ = 2x − 4 = 0 → x = 2.'),
 T('Con 40 m de cerca, ¿cuál es el área máxima (m²) de un rectángulo? Escribe el número.',['100'],'Ej: 50','El máximo es un cuadrado de 10 × 10.'),
 T('¿Cuántas rectas tangentes a y = x² pasan por el punto (0, −4)? Escribe el número.',['2'],'Ej: 1','La tangente en t es y = 2tx − t². Pasa por (0, −4) si −4 = −t², o sea t = ±2: dos tangentes.')],
'boss-leibniz':[
 T('Leibniz creó el símbolo de la integral. ¿Qué letra alargada representa? (pista: «summa»). Escribe la letra.',['s'],'Ej: x','El signo ∫ es una S alargada, de «summa» (suma).'),
 T('Con la notación de Leibniz, si y = x², ¿cuánto vale dy/dx? Escribe la expresión.',['2x'],'Ej: 3x','dy/dx es la derivada de y respecto a x: 2x.'),
 T('Si y = x⁴, ¿cuánto vale d²y/dx²? Escribe la expresión.',['12x^2'],'Ej: 4x^3','y′ = 4x³ y y″ = 12x².'),
 T('Si y = x² con x = 5 y dx = 1, usa dy = 2x dx. ¿Cuánto vale dy? Escribe el número.',['10'],'Ej: 5','dy = 2 · 5 · 1 = 10.'),
 T('¿Son lo mismo (dy/dx)² y d²y/dx²? Responde sí o no.',['no'],'sí / no','Capciosa: (dy/dx)² es la derivada al cuadrado; d²y/dx² es la derivada de la derivada.')],
'boss-cadena':[
 T('Deriva (3x)². Escribe la expresión.',['18x'],'Ej: 6x','2(3x) · 3 = 18x.'),
 T('Deriva (x² + 1)³ y evalúa en x = 1. Escribe el número.',['24'],'Ej: 8','3(x² + 1)² · 2x = 3 · 4 · 2 = 24.'),
 T('Deriva x · x². Escribe la expresión.',['3x^2'],'Ej: 2x','Producto: 1 · x² + x · 2x = 3x².'),
 T('Plato de 36 dientes, piñón de 12 y rueda de 2 m de circunferencia. ¿Cuántos metros avanzas por vuelta de pedal? Escribe el número.',['6'],'Ej: 4','36/12 = 3 vueltas de rueda × 2 m = 6 m.'),
 T('¿Cuánto vale la derivada de (x²)³ en x = 1? Escribe el número.',['6'],'Ej: 3','(x²)³ = x⁶, derivada 6x⁵; en x = 1 vale 6.')],
'boss-integral':[
 T('Calcula ∫ de 0 a 3 de 2x dx. Escribe el número.',['9'],'Ej: 6','F(x) = x²: 9 − 0 = 9.'),
 T('Escribe una antiderivada de 4x³ (sin +C).',['x^4'],'Ej: x^2','La derivada de x⁴ es 4x³.'),
 T('¿Cuánto vale d/dx de ∫₀ˣ t⁵ dt? Escribe la expresión.',['x^5'],'Ej: x^4','Por el teorema fundamental, devuelve el integrando en x: x⁵.'),
 T('Calcula ∫ de −1 a 1 de x³ dx. Escribe el número.',['0'],'Ej: 1','Función impar: las áreas con signo se cancelan.'),
 T('Calcula ∫ de −2 a 2 de |x| dx (el área real). Escribe el número.',['4'],'Ej: 2','Capciosa: dos triángulos de base 2 y altura 2, cada uno de área 2. (Sin el valor absoluto daría 0.)')]
});
