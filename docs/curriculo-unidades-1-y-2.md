# Ingeniería en Computación · Unidad 1 (Cálculo) y Unidad 2 (Álgebra Superior)

Fecha de consulta de las fuentes: 12-12-2026. Programa: `ingenieria-computacion` (`moduleIds: ['calculo','algebra-superior']`).

## Fuentes consultadas (verificadas en esta ronda)
| Institución | País | Asignatura / plan | Uso |
|---|---|---|---|
| MIT | EE. UU. | 18.01 Single Variable Calculus (OCW 2005/2006/SC 2010): límites y continuidad, productos y cocientes, cadena e implícita, aplicaciones, series | Secciones 8–13 |
| MIT | EE. UU. | 18.02 Multivariable Calculus (OCW 2007/SC 2010): parciales, gradiente, Lagrange, integrales dobles | Sección 14 |
| MIT | EE. UU. | 6.1200J Mathematics for Computer Science (2024; prerrequisito 18.01): proposiciones, inducción, divisibilidad, aritmética modular, conteo | Unidad 2 |
| Stanford | EE. UU. | CS103 Mathematical Foundations of Computing (Bulletin): lógica, conjuntos, relaciones, funciones, cardinalidad, inducción | Secciones 1–3 |
| UNAM, Fac. de Ciencias | México | Álgebra Superior I (clave 0007): conjuntos, relaciones y funciones, naturales y combinatoria, sistemas lineales | Secciones 2–4, 9 |
| UNAM, Fac. de Ingeniería | México | Álgebra (1.er semestre, División de Ciencias Básicas), con fascículo de inducción | Orden y nivel |

**No consultados todavía** (siguen pendientes según el protocolo del README): CMU 21-120/21-127, ETH Zürich (Analysis I, Diskrete Mathematik), UC Berkeley (Math 1A/1B, CS70) y la normativa de acreditación (ABET). Las equivalencias con ellas no se afirman.

## Decisiones de diseño
- Álgebra Superior sigue el orden de MIT 6.1200J y UNAM: lógica → conjuntos/funciones → inducción → conteo → enteros → modular → complejos → polinomios → sistemas y matrices. Álgebra Lineal queda como módulo posterior; la sección 9 solo introduce sistemas y matrices.
- Cálculo ya tenía 7 secciones (≈ derivadas, límites, integral básica). Se añadieron 7 para cubrir lo que 18.01 y 18.02 incluyen y faltaba: cociente/implícita/razones relacionadas, exponencial-log-trigonométricas, concavidad y L’Hôpital, linealización y Newton, técnicas de integración, series y Taylor, varias variables y descenso de gradiente.
- Cada sección tiene cinemática (`features/intro/ext.js`), mundo histórico (`world/ext-biomes.js`), curiosidades (`game/facts-ext.js`), jefe, banco de lecciones con retos de profundidad y contraintuitivos (`data/advanced-challenges.js`), descripciones (`nodeInfo.js`) y habilidades (`learning-skills.js`).

## Profundidad por sección (Unidad 1, nuevas)
8 Cociente, implícita, razones relacionadas · 9 e, ln, sin/cos/tan · 10 valor medio, concavidad, L’Hôpital, crecimiento de algoritmos · 11 linealización, Newton–Raphson · 12 sustitución, partes, áreas, volúmenes, valor medio · 13 sucesiones, series geométricas, criterio de la razón, Taylor · 14 parciales, gradiente, descenso de gradiente, integrales dobles.

## Hechos históricos usados (a verificar con fuentes primarias antes de publicar)
Bernoulli y e (1683) · L’Hôpital 1691–92/1696 · Newton–Raphson (c. 1669/1690) · Euler y Basilea (1735) · Taylor (1715) · Cauchy y el descenso (18-10-1847, Comptes rendus) · Euclides (Elementos VII y IX) · Pascal (1654, impreso 1665) y Pascal–Fermat (1654) · Gauss (1801, 1807, 1809, 1831; FTA 1799) · Cantor (1874/1891) · Hilbert (hotel, 1924) · Russell (1901) · Al-Juarismi (c. 820) · RSA (1977) · Nueve capítulos (época Han) · Cayley (1858).

## Limitaciones conocidas
- Los paisajes se verificaron con pruebas automáticas (sin errores al dibujar), **no visualmente**: conviene revisarlos en pantalla.
- Los secretos escondidos (`kind:'egg'`) abren una curiosidad; la recompensa (logro/💎) aún no está implementada.
- Las traducciones usan la API automática; el contenido nuevo no está en `en-catalog.js`.
- El contenido pedagógico requiere revisión por docentes (exactitud, dificultad, unicidad de respuestas).
