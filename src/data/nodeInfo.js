// Descripción breve de cada lección (nodo del camino). Se muestra en la burbuja «Cerrado» al tocar una lección aún bloqueada.
// Clave = id del nodo en los módulos curriculares. Si falta, `nodeDesc()` usa un texto por tipo de nodo.
const D={
  // Ingeniería · Unidad 1
  c0:'Una animación corta sobre cómo los pescadores de Ishango empezaron a contar con marcas en un hueso.',
  c1:'Desarrolla tu intuición de cantidad: comparar, estimar y contar sin confundirte.',
  c2:'Reparte la pesca del día entre varias familias usando solo lo que ya sabes contar.',
  c3:'Marcas, saltos de dos en dos y números pares e impares: los patrones más antiguos de contar.',
  c4:'¿Puede un hueso ser un calendario? Descubre cómo las marcas pueden seguir las fases de la Luna.',
  c5:'Enfréntate al Rey Hipopótamo con todo lo aprendido en la sección.',
  u0:'Una animación sobre las fichas de arcilla de Uruk y cómo dieron origen a los números escritos.',
  u1:'De las fichas a los sobres sellados: así nace la abstracción de «cuánto» sin importar «qué».',
  u2:'Lleva las cuentas del granero del templo sin perder ni un costal de grano.',
  u3:'Anota cantidades en una tablilla de arcilla como lo hacían los contables de Uruk.',
  u4:'El Coloso de Arcilla te espera con preguntas abiertas sobre fichas y números escritos.',
  v1:'Por qué el mismo dígito vale distinto según su lugar, y por qué el cero es tan importante.',
  v2:'Lee la hora como los escribas de Babilonia, con su sistema de base 60.',
  v3:'El Coloso de la Tablilla pondrá a prueba tu dominio del valor posicional.',
  // Cálculo
  n1:'Antes de empezar, una cinemática te lleva a Woolsthorpe y presenta a Newton, las fluxiones y el nacimiento de la idea de derivada.',
  n2:'Relaciona pendiente y razón de cambio: cuánto cambia una cosa cuando otra cambia un poco.',
  n3:'Aplica la pendiente a rampas y carreteras de la vida real.',
  n4:'El Gran Manzano pondrá a prueba lo que sabes de pendientes.',
  li:'Una cinemática presenta la idea de aproximación, el concepto de límite y el trabajo de Cauchy antes de estudiar su definición.' ,
  li9:'El Manzano Infinitesimal te lanza preguntas sobre límites.',
  re:'Una cinemática cuenta cómo se desarrollaron métodos para trabajar con potencias y curvas antes de estudiar las reglas de derivación.',
  re5:'Calcula cómo crece un terreno cuando sus lados cambian.',
  re9:'El Manzano de las Potencias comprobará que dominas las reglas.',
  ex:'Una cinemática conecta movimiento, velocidad, aceleración y extremos antes de estudiar problemas de optimización.',
  ex9:'El Manzano Cumbre te reta con movimiento y extremos.',
  l1:'Una cinemática presenta a Leibniz, el origen de dx y dy y el desarrollo de la notación diferencial.' ,
  l9:'La Gárgola Gigante vigila la notación de Leibniz.',
  ca:'Una cinemática presenta funciones compuestas, la regla de la cadena y el cambio de productos antes de entrar a los ejercicios.' ,
  pr:'Cómo derivar el producto de dos funciones.',
  ca7:'Aplica la cadena y el producto a una bicicleta en movimiento.',
  ca9:'La Gárgola Encadenada te espera con cadenas y productos.',
  in:'Una cinemática recorre el método de agotamiento, las ideas de Newton y Leibniz y el origen del signo integral antes de estudiar áreas y acumulación.' ,
  in7:'Llena una piscina y calcula cuánta agua acumula con la integral.',
  in9:'La Gárgola del Área cierra la sección con preguntas de integrales.'
};
const BY_KIND={intro:'Una animación introductoria de la sección.',lessons:'Varias lecciones seguidas sobre este tema.',real:'Un ejercicio de la vida real para aplicar lo aprendido.',boss:'Jefe final de la sección: preguntas abiertas.'};
export const nodeDesc=n=>D[n.id]||BY_KIND[n.kind]||'Una lección de esta sección.';
