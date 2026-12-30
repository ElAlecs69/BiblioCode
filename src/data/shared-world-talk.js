// Diálogos propios para secciones de Álgebra que comparten Gotinga (recreaciones didácticas).
const s=(id,place,people,egg)=>({id:`gottingen-${id}`,base:'gottingen',place,people,egg});
export const SHARED=[
 s('conjuntos','Gotinga · conjuntos',[['Carl Friedrich Gauss',['Antes de contar, define con claridad qué elementos pertenecen a tu colección.','Una función asigna a cada elemento del dominio exactamente una imagen.']],
   ['David Hilbert',['Defendí la teoría de conjuntos de Cantor como un lenguaje para las matemáticas.','Dos conjuntos tienen el mismo tamaño si puedes emparejar sus elementos.']]],'¿El conjunto vacío es subconjunto de todos? Sí.'),
 s('complejos','Gotinga · plano complejo',[['Carl Friedrich Gauss',['Dibuja a + bi como el punto (a, b): sumar complejos es sumar flechas.','Al multiplicar complejos, los módulos se multiplican y los ángulos se suman.']],
   ['David Hilbert',['La unidad i cumple i² = −1; en el plano equivale a girar 90°.','El conjugado refleja un número sobre el eje real.']]],'Multiplica por i cuatro veces y vuelves al inicio.'),
 s('matrices','Gotinga · sistemas lineales',[['Carl Friedrich Gauss',['Elimina incógnitas una por una hasta dejar el sistema escalonado.','Usé mínimos cuadrados para ajustar órbitas a observaciones con errores.']],
   ['David Hilbert',['Un sistema lineal puede tener una solución, ninguna o infinitas.','Si el determinante de una matriz cuadrada es cero, no tiene inversa.']]],'El orden importa: AB no siempre es igual a BA.')
];
