# Ingeniería en Computación · Etapa 1 · Unidad 3: El ingeniero y su entorno socioeconómico

Fecha de consulta de las fuentes: 28-12-2026 (actualizado: sección 10, secretos, guía, inglés y revisión visual). Programa: `ingenieria-computacion` (`moduleIds: ['calculo','algebra-superior','ingeniero-sociedad']`).
La Etapa 1 agrupa hoy las Unidades 1, 2 y 3 (`stages` en `data/curriculum.js`; cada unidad recibe `etapa` y `etapaName`). El nombre «Etapa 1» es provisional.

## Fuentes consultadas (verificadas en esta ronda)
| Institución | País | Documento | Uso |
|---|---|---|---|
| ABET | EE. UU. | Criteria for Accrediting Engineering Programs 2027–2028, Criterio 3 (resultados de aprendizaje) | Marco de la unidad: resultado 2 (diseño con factores globales, culturales, sociales, ambientales y económicos) y resultado 4 (responsabilidad ética y profesional con impacto global, económico, ambiental y social) |
| UNAM, Facultad de Ingeniería | México | Plan 2016 de Ingeniería en Computación: *Introducción a la Economía* y *Finanzas en la Ingeniería en Computación* (7.º sem.), *Ética Profesional* (8.º sem.), optativas *Ciencia, Tecnología y Sociedad* e *Introducción al Análisis Económico Empresarial* | Secciones 2–6 y 8; temario de Ética Profesional (deontología, códigos, responsabilidad social, sociedad del conocimiento) |
| UNAM, ENES Juriquilla | México | Plan de Ingeniería en Computación: bloque con administración, economía, contabilidad, derecho, sociología y psicología; *Taller de Creatividad e Innovación* | Sección 9 y enfoque de contexto |
| Stanford | EE. UU. | Requisito *Technology in Society* de la B.S. en Computer Science; CS 182 *Ethics, Public Policy, and Technological Change* (sesgo algorítmico, privacidad, plataformas, IA generativa) | Secciones 2, 8 y 9 |

**No consultados todavía:** MIT (HASS y cursos de economía/ética), Carnegie Mellon, ETH Zürich, UC Berkeley. No se afirman equivalencias con ellas.
Los planes citados son de 2016 (UNAM) y de 2026–27 (Stanford); conviene comparar con la versión vigente antes de publicar.

## Decisiones de diseño
- Diez secciones, cada una con mundo histórico propio: 1 Coalbrookdale 1779 · 2 Centro Espacial Kennedy 1986 · 3 Soho (Birmingham) 1776 · 4 Bretton Woods 1944 · 5 Pisa 1202 · 6 Venecia 1494 · 7 Highland Park 1913 · 8 Londres 1858 · 9 Palo Alto 1939–1965 · 10 Querétaro 1916–1917 (derecho laboral, propiedad intelectual y datos personales, normas NOM/ISO, administración).
- Cada sección: cinemática (3 escenas), 2 nodos de lecciones (3 bancos de 4 ejercicios + 2 retos generados), práctica de vida real y jefe de 5 preguntas (la última, capciosa).
- Álgebra Lineal, Probabilidad y demás materias siguen como módulos futuros; esta unidad no pretende sustituir *Derecho*, *Administración* ni un curso completo de *Economía*.
- Los personajes hablan en **tercera persona** y solo con datos documentados; no hay citas inventadas. Donde no se conoce el nombre se indica.
- Los jefes usan respuesta escrita; los retos contraintuitivos de los jefes tienen respuestas cortas («No», «Hoy», «Igual», «Sí»…).

## Hechos usados (a verificar con fuentes primarias antes de publicar)
Darby y el coque (1709) · Puente de Hierro (1779, abierto 1781; Patrimonio de la Humanidad 1986) · Institution of Civil Engineers (1818; Telford presidente desde 1820) · ACM (1947) e IEEE (1963) · Challenger (28-01-1986; 73 s; ~2 °C; Comisión Rogers; Feynman 11-02-1986; memorando de Boisjoly de 1985) · Therac-25 (≥ 6 accidentes, 1985–87) · ACM Code of Ethics (1992, 2018) · Boulton y Watt (1775, un tercio del ahorro de carbón), Smith (1776) · Bretton Woods (1–22 jul. 1944; 44 naciones; FMI y Banco Mundial; 35 USD/onza; fin 15-08-1971) · T-MEC (1-07-2020), Banxico autónomo (1994) · Liber Abaci (1202) · Pacioli, Summa (1494) · Ford: línea móvil (1913), 5 USD diarios (5-01-1914), Modelo T (1908–1927) · Shewhart (1924), Deming en Japón (1950), Brooks (1975), ley de Little · Gran Hedor (1858), Bazalgette, Snow (1854), Brundtland (1987), ODS (2015) · HP (1939, ≈ 538 USD), Moore (19-04-1965; 1975), Intel (1968), Estatuto Veneciano de patentes (1474).

## Pendientes resueltos (28-12-2026)
- **Sección 10** (Derecho, normas y organización): cubre derecho laboral, contratos, derechos de autor, patentes, datos personales, NOM/ISO y administración (Fayol, Taylor, organigramas). Con ella ya hay contenido de *Derecho* y *Administración* básico.
- **Secretos**: `world/secrets.js`. La primera vez que se abre cada secreto da 5 💎, muestra un aviso y cuenta para la familia de logros «Descubre N secretos» (1, 5, 10, 20). Se guarda en `st.eggs`; aplica a los 20 mundos (también Unidades 1 y 2).
- **Guía**: `data/guide-society.js` con diccionario, datos curiosos y línea del tiempo de las 10 secciones.
- **Inglés**: 204 textos de estructura (secciones, nodos, descripciones, cinemáticas) en `en-catalog.js`.
- **Revisión visual**: renderizados los edificios y personajes de los 10 mundos con node-canvas; se rediseñaron 9 piezas que salían planas o diminutas (puente, Rialto, línea de montaje, Modelo T, bomba, garaje, Sala de Oro, Embankment).
- **Revisión docente**: `docs/revision-unidad-3.md` (generado con `scripts-revision-unidad-3.mjs`) lista todas las preguntas con respuesta y justificación para firmar.

## Limitaciones conocidas
- La revisión visual cubrió edificios y personajes por separado, **no el mapa completo en movimiento** dentro de la app (cielo, relieve, enemigos, jefe): conviene recorrerlo una vez en el navegador.
- Las preguntas, los textos de personajes y las cifras **aún requieren revisión humana** (docente de economía/ética/derecho). Hechos legales mexicanos (Ley Federal del Trabajo, vacaciones dignas 2023, aguinaldo, NOM/ISO, RGPD) deben contrastarse con el texto vigente; las leyes cambian.
- Los textos de los bancos de preguntas, las curiosidades y los diálogos de los personajes se traducen en línea; solo la estructura está traducida a mano.
- Cifras económicas (inflación, tasas, salarios) son ejercicios didácticos, no datos actuales de México.
- Quedan fuera de la unidad: derecho fiscal, seguridad social, responsabilidad civil y penal con detalle, y administración avanzada (estrategia, finanzas corporativas).
