// Banco de ejercicios por lección. Tipos: ver features/exercises/types.js
export const lessons={'derivadas-1':[
{t:'slide',target:2,q:'Mueve el punto hasta que la pendiente de la tangente sea 4.',why:'En f(x) = x² la pendiente es 2x. Para que valga 4 hace falta x = 2.'},
{t:'mc',q:'¿Cuál es la derivada de f(x) = x³?',o:['3x²','x²','3x³','x⁴/4'],a:0,why:'Regla de la potencia: baja el exponente y réstale uno. x³ → 3x².'},
{t:'type',q:'Escribe la derivada de x⁴.',a:['4x^3'],ph:'Ej: 5x^2',why:'Regla de la potencia: x⁴ → 4x³.'},
{t:'order',q:'Ordena los pasos para derivar 3x² + 2x.',s:['Deriva cada término por separado','3x² pasa a 3·2x = 6x','2x pasa a 2','Suma los resultados: 6x + 2'],why:'La derivada de una suma es la suma de las derivadas, término a término.'},
{t:'mc',q:'Predice: en f(x) = x², ¿cuánto vale la pendiente en x = −1?',o:['−2','2','1','−1'],a:0,why:'f’(x) = 2x, así que f’(−1) = −2. La curva baja en ese punto.'}
]};
