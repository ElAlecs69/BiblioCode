# BiblioCode
Prototipo modular con frontend de navegador y backend PostgreSQL. La lógica de dominio, calificación, analítica educativa, progreso y partes de la simulación/juego ya se ejecutan en Rust/WASM. La migración completa sigue en curso: DOM, canvas, controles, audio, navegación y servicios asíncronos del navegador aún conservan adaptadores JavaScript. En `main`, Node permanece como servidor estable; en `migration/rust-runtime`, `npm start` inicia Axum en Rust y `npm run start:node:legacy` conserva Node para comparación. La migración se desarrolla en la [PR #1](https://github.com/ElAlecs69/BiblioCode/pull/1), sin modificar `main`. Para desarrollo: `npm install`, define `.env` (ver `.env.example`) y ejecuta `npm start`; abre http://localhost:8080.

Para una vista previa del frontend sin traducción automática puedes usar `npx serve .` o `python3 -m http.server 8000` y abrir http://localhost:8000; en esos servidores simples, `/api/translation` no existe y la traducción remota/local no estará disponible.

## Estructura del proyecto
```
index.html            entrada de la app (carga src/boot.js)
package.json
README.md
src/                  cliente (ES modules, sin build)
  core/               estado (store), audio, música, voz, preferencias, dom
  data/               curriculum.js (programas y módulos compartidos), course.js (programa activo),
                      exercises*.js (bancos de ejercicios y contenido curricular),
                      engineering.js y calculus.js (módulos/unidades),
                      nodeInfo.js (descripciones), bosses.js, guide.js, shop.js, ligas…
  services/           validate.js (respuestas), tutor.js (cliente IA), learning-analytics.js (analítica), social.js (simulación local)
  features/           una carpeta por pantalla: path, lesson, profile, shop, leagues, clans, …
  game/               lecciones en modo aventura (escena, jefes, curiosidades de edificios y personajes)
  world/              paisaje isométrico: un archivo por bioma + engine.js
  pixel/ ui/ styles/  sprites por código, efectos compartidos y CSS por área
server/               backend de BiblioCode (Node 20+, solo depende de `pg`) — ver «Backend» más abajo
  migrations/         001 esquema base · 002/003 analítica (legado) · 004 progreso sincronizado, caché de traducción, búsqueda por prefijo
  src/                config.js, db.js, app.js (HTTP), routes/, auth/ (Google + sesiones), services/ (perfil, EXP, ligas, clanes, social, estado), translation/
  test/               pruebas de integración contra PostgreSQL real (TEST_DATABASE_URL)
tests-learning-analytics.test.js / tests-i18n-startup.test.js / tests-tutor.test.js / tests-hints-and-lesson-translation.test.js / tests-online-translation.test.js  pruebas de analítica, idiomas, tutor, pistas seguras y traducción recursiva de contenido educativo
docs/                 atlas_universal_matematicas.md (mapa de temas) y vista_previa_aventura.png
```

Nuevo tipo de ejercicio: añadir {render, ok} en features/exercises/types.js y usarlo con t:'...' en data/exercises.js.

## Tutor IA con Gemini gratuito (configuración actual)
El tutor usa **Gemini 4 Hydrogen** (capa gratuita de Google AI Studio) mediante un proxy mínimo (`server/tutor-proxy.js`) para que la clave nunca llegue al navegador.
1. Crea una clave gratis en https://aistudio.google.com/apikey (sin tarjeta).
2. Copia `.env.example` a `.env` y pega la clave en `GEMINI_API_KEY`.
3. Ejecuta `npm run tutor` y abre la app como siempre. Comprueba en `http://127.0.0.1:8787/api/tutor/health`.
La capa gratuita tiene límites de peticiones por minuto/día (se ven en AI Studio) y Google puede usar el contenido enviado para mejorar sus productos: no envíes datos personales de los alumnos. Si el modelo cambia, ajusta `TUTOR_MODEL` en `.env` (alternativa estable: `gemini-3.8-flash`). DeepSeek (de pago) sigue disponible con `PROVIDER=deepseek`.

El servidor Rust también incluye este proxy en `127.0.0.1:TUTOR_PORT` (8787 por defecto) y conserva las mismas rutas y configuración. Mientras Node siga siendo el servidor activo, `npm run tutor` continúa usando el proxy Node; evita arrancar ambos proxies a la vez en el mismo puerto.

## Tutor IA local con Ollama (alternativa)
En la configuración actual, el tutor también se puede ejecutar localmente con Ollama en el mismo equipo que abre BiblioCode. BiblioCode utiliza un endpoint compatible con OpenAI (`src/services/tutor.js`). La configuración predeterminada es **Ollama + `qwen3.5:9b`**, con pesos publicados bajo Apache 2.0. Los pesos se pueden descargar y ejecutar sin pagar una API; el equipo, la memoria, la electricidad y el alojamiento siguen teniendo coste. Referencias: [ficha oficial de Qwen3.5-9B](https://huggingface.co/Qwen/Qwen3.5-9B) y [etiquetas de Qwen3.5 en Ollama](https://ollama.com/library/qwen3.5).

Instalación de referencia en la máquina donde correrá la IA:
```bash
ollama pull qwen3.5:9b
ollama serve
```
En **Preferencias → Tutor IA** se puede cambiar la URL y el nombre de modelo. `qwen3.5:27b` es una alternativa de mayor tamaño si el hardware dispone de bastante más memoria. El tamaño descargado no equivale a la memoria total necesaria durante la inferencia; depende de la cuantización, el contexto y el runtime.

No existe un único modelo que sea simultáneamente el más capaz del mundo, gratuito en inferencia y barato de alojar. Modelos de pesos abiertos de frontera como [DeepSeek-V4.1-Flash](https://github.com/deepseek-ai/DeepSeek-V4) son opciones mucho mayores y de despliegue exigente; que los pesos tengan licencia abierta no vuelve gratuita una API alojada ni elimina el coste de GPU. Por eso Qwen3.5-9B es el **perfil práctico inicial**, no una afirmación de que sea el modelo más potente en términos absolutos. Se podrá sustituir por un modelo posterior compatible sin modificar el motor pedagógico.

**Modo actual:** BiblioCode y Ollama se ejecutan en el mismo ordenador; por eso `http://localhost:11434/v1` es una dirección local válida. No se requiere un servidor remoto. Si en el futuro la aplicación se publica para usuarios externos, `localhost` apuntará al equipo de cada visitante y habrá que diseñar una arquitectura remota separada, con autenticación y límites de uso. No expongas el puerto 11434 a la red ni pegues una clave maestra en el frontend.


## Analítica educativa automática y repaso por materia

La sección **Practicar no es un diagnóstico, un examen aparte ni un chat de evaluación con IA**. BiblioCode registra automáticamente la actividad normal que ocurre dentro de las lecciones de Aprender. El estudiante no tiene que iniciar una evaluación, clasificar temas ni enviar respuestas a un modelo.

### Qué registra BiblioCode
`src/features/lesson/lesson.js` llama a `src/services/learning-analytics.js` al calificar cada ejercicio y al terminar una sesión. Se conservan señales operativas de aprendizaje:
- Programa y materia/módulo (`subjectId`), unidad, sección y lección de origen.
- Identificador interno del ejercicio, acierto/error y número de intento.
- Tiempo de respuesta, tiempo acumulado respondiendo durante la sesión, fecha/hora y modo (`lesson` o `practice`).
- Uso de una pista solicitada al tutor y finalización de la sesión.

No se almacena el texto literal que el estudiante escribió, ni nombre, correo, contraseña o prompt completo en los eventos de analítica. El historial local conserva como máximo **5 000 eventos** y mantiene agregados técnicos por lección para después agruparlos por materia; el usuario no recibe un diagnóstico individual por tema. La exportación JSON se encuentra en Practicar. El progreso se guarda en la cuenta local del navegador; la sincronización multi-dispositivo todavía requiere una API autenticada conectada al backend.

### Nivel de análisis: la materia completa
La única unidad visible de recomendación en **Practicar es la materia completa**. Los registros se asocian técnicamente a la lección de origen para saber qué actividad produjo cada resultado, pero no se presenta al estudiante un diagnóstico ni una clasificación de cada tema individual. Por ejemplo:
- En **Preescolar**, las lecciones del módulo «Conteo y sentido numérico» se agrupan como una sola materia.
- En **Ingeniería en Computación**, las distintas secciones y lecciones del módulo «Cálculo diferencial e integral» se agrupan como **Cálculo**.
- Cuando se agregue Álgebra, será otra materia, con su propio historial, dentro del mismo programa.

`getCourseSubjectReport()` agrega automáticamente los eventos de las lecciones pertenecientes a cada módulo curricular. Calcula aciertos al primer intento, reintentos, pistas, tiempo medio de respuesta, tiempo medio respondiendo por sesión y actividad reciente. No emite diagnósticos ni clasifica temas individuales; son estadísticas descriptivas agregadas por materia de lo que ha practicado.

### Cómo decide qué repasar
`buildPracticePlan()` ordena las materias según el rendimiento observado y el tiempo transcurrido. `buildSubjectPracticeSet()` selecciona ejercicios de las lecciones que pertenecen únicamente a la materia elegida, dando preferencia a ejercicios fallados/reintentados y a los que llevan más tiempo sin practicarse. El repaso no mezcla Cálculo con Conteo ni con otras materias.

Cuando una práctica combina ejercicios de varias lecciones de la misma materia, cada intento y cada finalización se guarda contra su **lección original**. Después Practicar vuelve a agregar esas lecciones a nivel de materia. Por ello no se atribuye todo el repaso a la primera lección de la lista.

La corrección matemática se hace dentro de BiblioCode mediante las funciones deterministas de `features/exercises/types.js`; cada respuesta se califica en el momento de responder, sin mandar nada a una IA para que lo evalúe. La IA **no califica, no diagnostica, no calcula el perfil académico y no selecciona las materias de repaso**. El tutor es opcional y solo recibe el ejercicio actual y la conversación cuando el estudiante abre el tutor y solicita ayuda; no se le envían las estadísticas, las respuestas históricas ni el perfil de aprendizaje. El usuario no tiene que enviar nada a una IA para que BiblioCode lo califique.

### Datos por cuenta y límites actuales
El objeto `st.learning` (esquema 4) se guarda en la misma clave local que el progreso (`cq2_<id>` para cada cuenta local; invitado usa `cq2`). Cada perfil local tiene su propio historial en ese navegador. La exportación permite trasladarlo manualmente a otro dispositivo.

La migración `server/migrations/003_lesson_level_analytics.sql` prepara agregados por programa, materia y lección. Existe una API autenticada (`/api/state`) para sincronizar el objeto de progreso completo, pero el cliente todavía no la usa y la analítica educativa sigue local. No se debe confiar en un `user_id` enviado libremente desde el navegador; sincronizar eventos de analítica requiere autorizar cada operación en servidor, deduplicar eventos y ofrecer retención y borrado.

Para validar: `npm test` ejecuta las pruebas de analítica, selector de idioma, internacionalización y cliente tutor. Las pruebas del tutor simulan la API compatible; no sustituyen una prueba real con Ollama y un modelo descargado.

## Mundo isométrico voxel
`src/world/`: un solo lienzo continuo; cada bioma es un archivo (`woolsthorpe.js`, `paris.js`) registrado en `engine.js` y referenciado mediante `world:` en las unidades de los módulos curriculares (`data/engineering.js`, `data/calculus.js`, etc.). El cambio de lugar/época/luz es gradual (pesos por altura + disolución por tiles).

### Fuentes históricas de los mundos
- Newton, 1665–67: la peste cierra Cambridge y vuelve a Woolsthorpe (Lincolnshire); allí desarrolla las fluxiones (National Trust, Britannica, MacTutor).
- Leibniz, 1672–76: vive en París, estudia con Huygens; en oct–nov de 1675 usa por primera vez ∫ y dy/dx en manuscritos (MacTutor). Desde 1676, Hannover.

## Ligas
`data/leagues.js`: 17 ligas (Papel → Antimateria) con umbral de ⚡ XP total; cada una con 3 divisiones (III→I). Las insignias son SVG generados en `features/leagues/badges.js` (alas, aura y brillo crecen con el nivel). La clasificación semanal (`data/league.js`) es de ejemplo.

## Desafíos
`data/challenges.js` (catálogo) + `features/challenges/` (lógica y pantalla). Tres tipos:
- **Desafío mensual**: completa tantos desafíos del día como días tenga el mes; da una medalla (`art.js` las dibuja por código) y 💎. El historial se guarda en `st.medals`.
- **Desafíos del día**: 3 ranuras (cofre de madera, plata, oro). Se eligen del `POOL` de forma determinista por fecha, y su progreso sale de los contadores del día (`st.dc`). Al completarlos se abre el cofre y se cobran 💎.
- Nuevo desafío: añade una entrada al `POOL` con su `val(st)` y las metas por ranura.

## Logros
`data/achievements.js` define 400+ logros en 6 dificultades (Fácil → Élite). `fam()` crea familias por umbral sobre un contador (`features/achievements/stats.js`); `one()`/`secret()` crean logros únicos con `test(st, ctx)`.
Todo el progreso se registra en un solo sitio, `features/progress/track.js` (lección, acierto, fallo, tutor, vistas…); este actualiza contadores, desafíos y logros y guarda. Los logros nuevos muestran un aviso (`ui/toast.js`) y dan 💎.
Para añadir un contador nuevo: súmalo en `track.js`, expónlo en `stats.js` y úsalo en `fam()`.

## Reglas nuevas
- **Combo**: aciertos seguidos a la primera; desde el 3.º dan XP extra (+3, +4, +5 máx.). Un fallo lo reinicia.
- **Racha**: ahora se rompe si pasas más de un día sin estudiar.

## Perfil
`features/profile/profile.js`: banner con avatar SVG editable (nombre, usuario, fondo, piel, pelo, peinado, lentes, camiseta), fecha de ingreso, siguiendo/seguidores, 8 estadísticas, logros recientes y sugerencias de amigos. Estado nuevo en `store.js`: `me`, `since`, `fol`.

## Tienda, skins y pase de batalla
`data/shop.js` (catálogo con rareza, recompensas del pase) + `features/shop/shop.js`. Tres pestañas: **Tienda** (recargar vidas 350 💎, protector de racha, multiplicador de EXP 2× por 15 min), **Skins** (destacado + 6 objetos diarios rotativos por fecha, casillero y equipar; atuendos, accesorios y auras dibujados en `profile.js`) y **Pase de batalla** (30 niveles por mes, 100 EXP/nivel; pista gratis y Élite con vidas ilimitadas y skins exclusivas). Ganchos: `store.js` (protector en `rollover`, `pass()`, `infinite()`), `lesson.js` (EXP ×2 y vidas ilimitadas).

## Preferencias
`core/prefs.js` guarda y aplica las preferencias (`st.pref`: sonido, animaciones, mensajes de motivación, botón del tutor, tema claro/oscuro/predeterminado, y dirección/modelo/clave del tutor IA). `features/settings/settings.js` es la pantalla; incluye exportar/importar/reiniciar el progreso (JSON del `localStorage`).

## Fin de lección
`features/lesson/summary.js`: tras terminar, pasa por Resultado (EXP, precisión con etiqueta, gemas) → Racha (solo si hoy sube) → Desafíos del día (barras y cofres). El botón Continuar avanza entre pantallas y al final cierra.

## Guía
El botón 📓 GUÍA del encabezado abre `features/guide/guide.js` para la unidad actual: diccionario de conceptos (con fórmula y lectura en voz alta), datos curiosos y línea del tiempo, con buscador. El contenido vive en `data/guide.js`, por id de unidad; para otro curso basta añadir una entrada.

## Modelo curricular: programas completos y módulos compartidos
El selector principal muestra **programas educativos completos**, no materias aisladas. Preescolar, Primaria, Secundaria, Preparatoria e Ingeniería en Computación son programas; Cálculo, Álgebra Lineal, Programación, Derecho Civil, etc. son módulos o áreas que se organizan dentro de cada programa.

### Principio rector: currículos de instituciones educativas de alto nivel
Todos los programas de BiblioCode —desde Preescolar hasta doctorados, especializaciones y formación profesional— deberán construirse **principalmente a partir de planes de estudio, temarios, sílabos, estándares y resultados de aprendizaje publicados por universidades, escuelas y sistemas educativos de referencia mundial**. No se crearán temarios por intuición ni se tomarán listas genéricas de materias como si constituyeran un plan académico completo.

La institución de referencia dependerá del nivel y la disciplina:
- **Universidad y educación superior:** usar como fuentes primarias los planes oficiales de grado, requisitos de titulación, catálogos de asignaturas, sílabos, secuencias obligatorias y optativas, laboratorios y proyectos de instituciones reconocidas por su rigor en esa especialidad. MIT será una referencia central —y una de las primeras fuentes a consultar— cuando la disciplina corresponda; para Computación se tomará especialmente su programa **Course 6-3**. También se contrastarán Stanford, Carnegie Mellon, ETH Zürich, UC Berkeley y otras instituciones destacadas. Para Derecho, Medicina, Física, Economía, Arquitectura y cada carrera se investigarán las instituciones fuertes en ese campo, sin trasladar automáticamente el plan de Computación a las demás.
- **Educación escolar:** usar currículos oficiales y secuencias didácticas de sistemas escolares con resultados y reconocimiento internacional, junto con marcos como International Baccalaureate y Cambridge International. Entre los referentes a investigar estarán Singapur, Finlandia, Japón, Corea del Sur, Canadá, Reino Unido, China y otros sistemas; la selección de fuentes debe corresponder a la materia y al grado escolar.
- **Adaptación local:** contrastar siempre esos referentes con la normativa de la jurisdicción donde se ofrecerá el programa. Para México se revisarán los planes vigentes de la SEP; para Estados Unidos, los estándares nacionales no federales y estatales que correspondan; para Europa, los marcos y requisitos de cada país. La referencia internacional no sustituye los requisitos oficiales locales.

Se priorizarán documentos oficiales y vigentes de las propias instituciones o autoridades. Los rankings pueden servir para identificar centros que conviene estudiar, pero **no serán por sí solos una fuente curricular ni una prueba de calidad de un temario**. Cuando sea posible, cada programa se contrastará con varias instituciones y se separarán los contenidos comunes de las diferencias institucionales, nacionales y de especialización. La documentación de cada módulo deberá registrar la fuente exacta, institución, país, plan o asignatura, año/versión y fecha de consulta.

### Numeración curricular: materia → unidad → sección → lecciones
La numeración se asigna por programa educativo, no se codifica de forma fija dentro de cada módulo compartible:
- Cada **materia o módulo** ocupa una Unidad del programa, en el orden de `moduleIds` de `curriculum.js`.
- Las partes internas de una misma materia se muestran como secciones consecutivas que comienzan en 1. Por tanto, todas las secciones de Cálculo permanecen en **Unidad 1**: Sección 1, Sección 2, Sección 3, etc.
- La materia siguiente comienza una nueva unidad y reinicia sus secciones: si se incorpora Álgebra después de Cálculo, será **Unidad 2, Sección 1**; una tercera materia será Unidad 3, Sección 1.
- Dentro de cada nodo, la lista de lecciones mantiene su propia progresión (`Lección 1 de N`, `Lección 2 de N`, etc.). Las unidades/secciones de la misma materia no deben recibir números de unidad diferentes.
- Esta asignación se calcula al construir cada programa (`defineProgram`). Así, una materia compartida puede ser Unidad 2 en una carrera y Unidad 4 en otra, según el orden del plan de estudios, sin duplicar el módulo ni alterar sus identificadores de progreso.

En el estado actual, Ingeniería en Computación comienza en **Unidad 1, Sección 1: Derivadas: la pendiente**, y los demás bloques de Cálculo continúan como secciones 2 a 7 de la misma Unidad 1. Cuando se integre Álgebra como la siguiente materia del programa, su primera sección será Unidad 2, Sección 1. Preescolar conserva Conteo como Unidad 1, Sección 1.

### Programas actuales
- **Preescolar** (`preescolar`): programa activo. Su contenido inicial es **Sentido numérico y conteo**, basado en la unidad introductoria de Ishango. Esta unidad pertenece exclusivamente al trayecto inicial; **no forma parte de Ingeniería en Computación**.
- **Ingeniería en Computación** (`ingenieria-computacion`): programa universitario activo, todavía parcial. Su único módulo jugable actual es **Cálculo diferencial e integral** (`calculo`, Newton y Leibniz). No incorpora Conteo ni Sistemas de numeración históricos de Uruk/Babilonia como asignaturas de la carrera.
- **Primaria** (`primaria`): próxima etapa. El módulo **Sistemas de numeración** (Uruk y Babilonia) queda reservado para su desarrollo en este nivel, junto con aritmética, geometría, medición y estadística básica.
- **En preparación**: Secundaria, Preparatoria, Derecho, Física y Economía. Se muestran como próximos programas y no se pueden seleccionar hasta tener un plan y contenido didáctico suficiente.

### Ingeniería en Computación: referencia universitaria
El programa debe crecer siguiendo principalmente **planes de estudio, requisitos de grado, catálogos de asignaturas y temarios oficiales de universidades líderes en el área**. MIT será una referencia central para definir y contrastar la secuencia universitaria de Computación, sin tratar su plan como el único válido ni como una plantilla para otras carreras. Para Computación e Ingeniería en Computación se contrastarán, por ejemplo:
- **MIT — Course 6-3 (Computer Science and Engineering):** programación, construcción de software, Matemáticas para Ciencias de la Computación, algoritmos, teoría de la computación, sistemas, programación de bajo nivel, estructuras de computación y opciones de especialización.
- **Stanford — B.S. Computer Science:** fundamentos matemáticos y científicos, fundamentos de ingeniería, núcleo de Ciencias de la Computación, áreas de profundidad y proyecto final.
- **Carnegie Mellon — B.S. Computer Science:** secuencia de asignaturas centrales, fundamentos matemáticos y de probabilidad, cursos de ciencias/ingeniería y electivas especializadas.
- **ETH Zürich — B.Sc. Computer Science:** matemáticas, programación, algoritmos y estructuras de datos, matemáticas discretas, análisis, arquitectura, programación paralela, teoría, redes, bases de datos y especialización.
- **UC Berkeley — Computer Science / EECS:** estructuras de datos, matemáticas discretas y probabilidad, álgebra lineal, arquitectura, sistemas operativos, seguridad, redes, compiladores, bases de datos e inteligencia artificial.

Por ello, además de Cálculo, el mapa de trabajo de Ingeniería en Computación contempla módulos como **Matemáticas Discretas, Álgebra Lineal, Probabilidad y Estadística, Programación, Estructuras de Datos y Algoritmos, Teoría de la Computación, Arquitectura de Computadoras, Sistemas Digitales, Sistemas Operativos, Redes, Bases de Datos, Ingeniería de Software, Ciberseguridad, Inteligencia Artificial, Computación Paralela, Interacción Humano‑Computadora y Proyecto Integrador**. Son áreas planeadas, no materias que ya estén desarrolladas: solo se habilitarán tras incorporar unidades, ejercicios, evaluación, prerrequisitos y progresión.

El patrón se repetirá para las demás carreras: **cada programa se investigará en las instituciones de mayor referencia de esa disciplina**, no se copiará el temario de Computación a otras profesiones ni se considerará que una institución representa por sí sola a todo el mundo. Los rankings pueden ayudar a descubrir instituciones, pero la fuente curricular será siempre el documento académico oficial de cada programa y su versión vigente.

### Educación escolar: referentes internacionales y adaptación nacional
Para Preescolar, Primaria, Secundaria y Preparatoria, las fuentes prioritarias serán currículos y estándares escolares oficiales de sistemas de referencia internacional, planes de escuelas con programas académicos rigurosos, programas internacionales y autoridades educativas. Entre las referencias que se contrastarán están:
- **Singapur:** sílabos oficiales del Ministry of Education (MOE), por grado y asignatura; por ejemplo, Matemáticas organiza progresiones en número y álgebra, medición y geometría, y estadística.
- **International Baccalaureate (IB):** continuidad de programas PYP, MYP, Diploma y Career-related para edades aproximadas de 3 a 19 años.
- **Cambridge International:** Cambridge Primary, Lower Secondary, IGCSE y AS & A Level; sus marcos se pueden combinar con los requisitos del país donde se imparta el programa.
- **México:** planes y programas sintéticos, fases, campos formativos y contenidos oficiales de la SEP. La adaptación debe respetar las disposiciones nacionales y su progresión por nivel.
- **Estados Unidos:** Common Core State Standards cuando corresponda, más estándares estatales y currículos de distrito; no se tratará Common Core como un currículo federal único.
- **China:** estándares curriculares nacionales del Ministry of Education y planes de sus instituciones de educación superior.
- **Europa:** análisis por país mediante Eurydice y marcos de educación superior. No se asumirá que existe un único plan escolar europeo; ECTS sirve para créditos y carga de trabajo, no como temario universal.
- **Otros sistemas:** incorporar de manera gradual currículos oficiales de Japón, Corea del Sur, Finlandia, Canadá, Reino Unido, India, Australia y América Latina, con jurisdicción y año de referencia explícitos.

### Protocolo obligatorio para construir un programa
1. **Identificar el nivel y la jurisdicción:** país, región, grado/semestre, modalidad y tipo de acreditación o reconocimiento.
2. **Investigar instituciones educativas de referencia:** para carreras universitarias, empezar por requisitos oficiales de titulación, planes, catálogos y sílabos de varias universidades líderes en la disciplina; MIT será una referencia principal para Computación. Para los niveles escolares, partir de currículos oficiales de sistemas educativos y escuelas de alto nivel, además de programas internacionales reconocidos.
3. **Comparar más de un currículo:** separar asignaturas obligatorias, optativas, prerrequisitos, secuencia, laboratorios, proyectos y resultados de aprendizaje. No convertir un curso optativo de una universidad en requisito universal.
4. **Construir un núcleo común y variantes:** registrar competencias transferibles y mantener las diferencias nacionales, institucionales o de especialización donde existan.
5. **Diseñar la progresión didáctica:** conceptos, unidades, lecciones, ejercicios, prácticas aplicadas, evaluaciones, proyectos, criterios de dominio y accesibilidad apropiada a la edad.
6. **Trazabilidad y actualización:** cada módulo debe guardar fuente, institución, país, URL, nombre del plan, versión/año académico, fecha de consulta y notas de equivalencia. Los cambios de un plan oficial deben poder revisarse sin perder el historial de la versión anterior.

Cada módulo tendrá, como mínimo, **resultados de aprendizaje, prerrequisitos, temas y subtemas, profundidad esperada, horas/créditos cuando la fuente los proporcione, prácticas, evaluaciones, bibliografía y referencias verificables**. La prioridad es reproducir el rigor y la cobertura de programas sólidos, no acumular nombres de materias sin secuencia pedagógica.

### Arquitectura y archivos
- `data/curriculum.js`: catálogo de programas y registro de módulos reutilizables. `courses` contiene solo programas con contenido jugable; `upcomingPrograms` contiene los programas en preparación; `programCatalog` alimenta el selector.
- `data/course.js`: programa seleccionado (`course`), cambio con `setCourse()` y localización de lecciones con `locate()`. La migración conserva los IDs del progreso; el score histórico de Conteo se atribuye a Preescolar y el de Sistemas de numeración se reserva para Primaria, para no mezclarlo con el score universitario.
- `data/engineering.js`: conserva los módulos históricos **Conteo y sentido numérico** y **Sistemas de numeración**. El primero se asigna a Preescolar; el segundo queda previsto para Primaria. Ninguno se agrega al programa actual de Ingeniería en Computación.
- `data/calculus.js`: módulo compartible **Cálculo diferencial e integral**, actualmente asignado a Ingeniería en Computación y previsto también para programas como Física, Economía y Preparatoria cuando sus planes lo justifiquen. La primera lección de sus siete secciones incorpora una referencia a su cinemática narrativa.
- `features/header/pop.js`: lista programas activos y próximos; los próximos son informativos y no se pueden seleccionar. `features/onboarding/onboarding.js` solo ofrece programas activos.

### Regla para compartir módulos y unidades
Un módulo se define **una sola vez** en `curricularModules` y cada programa declara sus `moduleIds`. `defineProgram()` compone sus unidades a partir de esas referencias. Para compartir Cálculo entre Ingeniería en Computación, Física, Economía o Preparatoria, se agrega el mismo ID (`calculo`) a los programas correspondientes; **no se duplican unidades, lecciones, mundos ni ejercicios**. La reutilización se decide después de contrastar los prerrequisitos y el nivel de profundidad de cada plan: compartir un nombre no significa que dos asignaturas sean automáticamente equivalentes.

Los IDs de módulos, unidades, nodos y lecciones deben permanecer estables para no romper el progreso guardado. El progreso de las lecciones se conserva por ID global en `st.pl`; por ello, una lección compartida que se complete en un programa también aparecerá completada en otro. El score y el nivel se contabilizan por programa (`st.sc[programId]`). Si en el futuro una unidad compartida requiere progreso independiente por carrera, se versionará la clave de progreso por programa, no se duplicará el contenido.

### Expansión del mapa educativo
La ruta prevista es **Preescolar → Primaria → Secundaria → Preparatoria → educación superior**. Después se agregarán programas completos de Ingeniería en Computación, Derecho, Física, Economía, Medicina, Arquitectura y otras carreras. Cada programa deberá tener secuencia de unidades, prerrequisitos, resultados de aprendizaje, evaluaciones, prácticas y proyectos antes de habilitarse. No se considerará completa una carrera por tener Cálculo u otra materia aislada.

### Fuentes oficiales iniciales
Referencias consultadas el 30-11-2026. Son puntos de partida para revisar planes y sílabos vigentes; no sustituyen la revisión de cada asignatura:
- **MIT:** [Course 6-3 — Computer Science and Engineering](https://catalog.mit.edu/degree-charts/computer-science-engineering-course-6-3/), [catálogo EECS](https://catalog.mit.edu/subjects/6/) y [tracks de EECS](https://catalog.mit.edu/degree-charts/electrical-engineering-computer-science-tracks/).
- **Stanford:** [B.S. in Computer Science — Degree Requirements](https://www.cs.stanford.edu/bs-degree-requirements).
- **Carnegie Mellon:** [Undergraduate Computer Science](https://csd.cmu.edu/academics/bachelors/overview) y [recursos y currículo de pregrado](https://www.csd.cs.cmu.edu/academics/current-student-resources/undergraduate).
- **ETH Zürich:** [Bachelor's Programme in Computer Science](https://inf.ethz.ch/studies/bachelor.html).
- **UC Berkeley:** [Computer Science — Undergraduate Guide](https://guide.berkeley.edu/undergraduate/degree-programs/computer-science/computer-science.pdf).
- **México:** [SEP: Plan y programas de estudio 2022](https://dgdcpei.sep.gob.mx/PlanyProg) y [Subsecretaría de Educación Básica](https://educacionbasica.sep.gob.mx/plan-y-programas-de-estudio-2022-para-la-educacion-preescolar-primaria-y-secundaria/).
- **Estados Unidos:** [Common Core — Mathematics Standards](https://corestandards.org/mathematics-standards/) y [ABET — criterios de acreditación](https://www.abet.org/accreditation/accreditation-criteria/).
- **Singapur:** [MOE — Primary Mathematics Syllabus](https://www.moe.gov.sg/-/media/files/primary/2021-primary-mathematics-syllabus-p1-to-p6-updated-october-2025.pdf).
- **IB:** [programas educativos de 3 a 19 años](https://www.ibo.org/Programmes) y [currículo del Middle Years Programme](https://www.ibo.org/programmes/middle-years-programme/curriculum/).
- **Cambridge International:** [Cambridge Primary](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-primary/curriculum/), [Lower Secondary](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-lower-secondary/curriculum/) e [IGCSE](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-upper-secondary/cambridge-igcse/curriculum/).
- **China:** [Ministerio de Educación — estándares curriculares de educación obligatoria (2022)](https://www.moe.gov.cn/srcsite/A26/s8001/202204/t20220420_619921.html) y [versión informativa en inglés](https://en.moe.gov.cn/news/press_releases/202205/t20220507_625532.html).
- **Europa:** [Eurydice — estructura de los sistemas educativos](https://school-education.ec.europa.eu/en/discover/publications/structure-european-education-systems-schematic-diagrams) y [Comisión Europea — ECTS](https://education.ec.europa.eu/es/education-levels/higher-education/inclusive-and-connected-higher-education/european-credit-transfer-and-accumulation-system).

## Unidad de Preescolar · Sentido numérico y conteo
`data/engineering.js → countingModule` contiene la unidad que forma parte de **Preescolar**. Las lecciones siguen en `data/exercises-ing.js` para conservar sus IDs y el progreso existente. Incluye una introducción histórica a Ishango, sentido numérico, marcas, patrones, prácticas y el jefe Rey Hipopótamo.

## Ingeniería en Computación · contenido disponible y plan de expansión
`data/curriculum.js` compone actualmente el programa **solo con el módulo `calculo`**. Las unidades de Newton y Leibniz están en `data/calculus.js → calculusModule`. Conteo pertenece a Preescolar y Sistemas de numeración queda reservado para Primaria. El futuro plan universitario de Computación se construirá principalmente contrastando los requisitos y temarios de MIT (Course 6-3), Stanford, Carnegie Mellon, ETH Zürich, Berkeley y otras instituciones de referencia; las áreas previstas están registradas en `plannedModules`, pero no se consideran contenido terminado hasta desarrollar las unidades y evaluaciones.

## Ingeniería en Computación · Unidades 1 y 2 (actualización 12-12-2026)
Unidad 1 (Cálculo) tiene ahora 14 secciones y la Unidad 2 (**Álgebra Superior**, `data/algebra.js`) 9. Detalle, fuentes y limitaciones en `docs/curriculo-unidades-1-y-2.md`. Archivos nuevos: `data/exercises-calc2.js`, `data/exercises-algebra.js`, `data/bosses-ext.js`, `world/ext-biomes.js` (Basilea, Alejandría, Bagdad, Gotinga, París de Pascal, Instituto de Francia), `game/facts-ext.js`, `game/sights-ext.js`, `features/intro/ext.js`, `tests-units-1-2.test.js`.

## Ingeniería en Computación · Etapa 1 y Unidad 3 (actualización 19-12-2026)
La **Etapa 1** (`stages` en `data/curriculum.js`) agrupa Cálculo (Unidad 1), Álgebra Superior (Unidad 2) y **El ingeniero y su entorno socioeconómico** (Unidad 3, `data/society.js`, 10 secciones). Detalle, fuentes (ABET 2027–2028, UNAM plan 2016, Stanford) y limitaciones en `docs/curriculo-unidad-3.md`.
Actualización 28-12-2026: sección 10 (Derecho, normas y organización), recompensa de secretos (`world/secrets.js`), guías (`data/guide-society.js`), catálogo en inglés, `docs/revision-unidad-3.md` y `scripts-revision-unidad-3.mjs`.
Archivos nuevos: `data/society.js`, `data/exercises-society.js` (bancos y jefes), `world/society-biomes.js` (9 biomas), `game/facts-society.js`, `game/sights-society.js`, `features/intro/society.js` y `tests-unit-3.test.js`. Se tocaron `curriculum.js` (módulo, `stages`, `etapa` por unidad), `world/biomes.js`, `game/themes.js`, `game/facts.js`, `game/sights.js`, `features/intro/intro.js`, `data/nodeInfo.js`, `data/learning-skills.js` y `data/advanced-challenges.js` (9 familias de retos nuevas).

## Reglas para las futuras unidades (obligatorio)
**Toda unidad de aprendizaje nueva, de cualquier curso, debe tener su propio mundo, igual que en Cálculo:**
- **Paisaje, personajes y edificios ligados al tema**, al lugar y a la época donde nació lo que se enseña (ver «Reglas de los paisajes»). Un bioma por unidad en `src/world/`, con edificios y estructuras históricas reales y, si hay una figura asociada, su personaje.
- **Todo se puede tocar.** Cada personaje (`talk:{n,c,t}`) y cada edificio (`bld:1` + entrada en `game/facts.js`) abre una caja de texto con **datos curiosos e interesantes y verificables** (con «(nombre desconocido)» cuando no se conoce el nombre). Un elemento sin curiosidades no cuenta como terminado.
- **Easter eggs y misterios, como en los videojuegos de GTA.** Cada paisaje debe esconder secretos que premien la curiosidad: objetos o personajes ocultos, rincones poco visibles, referencias al tema, pequeñas pistas o enigmas y recompensas por encontrarlos (una curiosidad especial, un logro, 💎). Deben ser descubribles explorando el mapa y, cuando se pueda, enlazar con la historia de la unidad.
- Además, cada unidad nueva necesita: entrada en `game/themes.js` (cielo, enemigos, jefe, armas), un jefe en `data/bosses.js` y una **descripción breve de cada lección** en `data/nodeInfo.js`.


## Burbujas del camino
- Las burbujas sobre los nodos («EMPEZAR», «¿SALTAR AQUÍ?») se centran con `left:50%` + `translate:-50% 0` (`styles/path.css`, `styles/skip.css`). Antes usaban `margin:auto` con `width:max-content`: al ser más anchas que el nodo se desbordaban hacia la derecha. `translate` es independiente de `transform`, por eso no choca con la animación `hover`.
- **Lección cerrada:** al tocar un nodo bloqueado sale la misma ventana que en los demás nodos, en gris: título de la lección, «🔒 CERRADO» y una breve descripción (`nodeDesc()` en `data/nodeInfo.js`; si falta la entrada se usa un texto por tipo de nodo). No tiene botón de empezar.

## Reglas de los paisajes (importante)
- **El paisaje debe cambiar con cada unidad/sección y estar ligado al tema, al lugar y a la época donde se inventó o descubrió lo que se enseña.** Nunca repetir el mismo paisaje ni limitarse a «ríos»: cada bioma tiene su propia geografía, edificios, flora, fauna, luz y símbolos flotantes.
- Biomas actuales: Woolsthorpe (Newton, 1666), París (Leibniz, 1675), **Ishango** (lago Eduardo, RD Congo, ~20 000 años: lago en un borde, acacias, cabañas, hipopótamo) y **Uruk** (Mesopotamia, ~3300 a. C.: zigurat, palmeras, adobe, fichas de arcilla).
- Un bioma es un archivo en `src/world/` con `{ground, field, lanes, laneP, region, scatter, landmarks, draw, fx, amb}` registrado en `world/engine.js`. `region(gx,gy,fx,d,t)` permite masas como un lago; `lanes` puede ir vacío.
- Datos históricos verificados: Ishango (hueso hallado en 1950 por J. de Heinzelin, ~10 cm, cuarzo en la punta, hipótesis de calendario lunar de A. Marshack; Instituto Real Belga de Ciencias Naturales) y Uruk (fichas en sobres ~3300 a. C., tablillas ~3200 a. C., teoría de D. Schmandt-Besserat, debatida).

## Personajes interactivos (estilo Undertale)
Un landmark con `talk:{n:'Nombre',c:'#color',t:['dato 1','dato 2',…]}` se puede tocar: aparece un globo negro con borde blanco, el nombre, y el texto se escribe solo con «blips» (`world/talk.js`). Cada toque avanza a la siguiente frase. Los personajes interactivos muestran un «!» parpadeante. Cuando no se conoce el nombre real se indica «(nombre desconocido)»; los datos deben ser verificables.

## Narración
`core/voice.js` elige voz latinoamericana (es-MX, es-US, es-419…) y evita es-ES. Si el dispositivo no tiene voces latinas instaladas, usará la española disponible.

## Cinemáticas introductorias narrativas (regla curricular obligatoria)
**La primera lección de cada sección de cada unidad de cada curso o programa educativo debe comenzar con una cinemática introductoria**, presentada antes de abrir el primer ejercicio. No debe ser una pantalla ornamental: funciona como prólogo de una historia o *lore* educativo. Debe situar al estudiante en un lugar y época, presentar ideas y conceptos, protagonistas y personajes históricos cuando existan, explicar el problema que dio origen al tema y enlazar esa historia con lo que aprenderá en la sección. En Matemáticas se priorizarán los contextos históricos y epistemológicos reales: cómo surgió una pregunta, qué técnicas existían, quiénes contribuyeron, qué controversias o límites hubo y cómo se conecta con la definición moderna. Cuando los nombres o hechos no estén documentados, se debe indicar; no inventar diálogos, citas ni personajes históricos.

### Comportamiento de la experiencia
- La cinemática se reproduce **antes de la primera lección**, y al terminar abre automáticamente esa lección; el estudiante no necesita volver al mapa para pulsar «Empezar». Si cierra la cinemática antes de terminarla, la lección no se abre y podrá intentarlo de nuevo.
- Se muestra una vez por sección y queda registrada en `st.pl` mediante un ID propio y estable (`calculus-intro-<sectionId>`). La primera reproducción concede 30 EXP y 5 gemas una sola vez; el botón de inicio refleja la recompensa combinada de la cinemática y la lección. Al volver a comenzar o repasar la primera lección, se entra directamente al contenido si la cinemática ya fue vista. El estado de la introducción es independiente del ID de la lección real y no marca ejercicios como completados.
- Las escenas se navegan con «Atrás» y «Siguiente», teclado (flechas, Enter y Escape) y lectura opcional con la voz. Se respeta `prefers-reduced-motion`: se conserva la información y la navegación, reduciendo la animación.
- Objetivo narrativo: combinar escenas animadas, texto legible, conceptos visuales, contexto histórico y una misión que prepare para el aprendizaje. Cada escena debe aportar información; evitar párrafos largos o fechas sin explicación. La última escena debe expresar qué problema matemático o científico podrá resolver el estudiante.
- La fuente de cada dato histórico debe quedar indicada en comentarios del módulo de escenas y en este README o en la ficha bibliográfica de la sección. Separar hechos documentados, interpretación narrativa y analogías didácticas.

### Implementación técnica
- `features/intro/intro.js`: reproductor común, controles, narración de voz, progreso, recompensa y transición automática a la primera lección.
- `features/intro/kit.js`: utilidades de dibujo; `txt()` encola los rótulos para pintarlos nítidos en una capa separada del canvas pixelado.
- `features/intro/calculus.js`: siete cinemáticas del módulo de Cálculo, registradas por ID de sección (`newton`, `limite`, `reglas`, `extremos`, `leibniz`, `cadena`, `integral`). Cada una contiene escenas con animación, contexto histórico, concepto central y misión de aprendizaje.
- `data/calculus.js`: `withIntro(nodo, id)` adjunta `intro.lessonId` al primer nodo didáctico de cada sección. `features/path/path.js` detecta ese dato, reproduce la cinemática si aún no está registrada y después inicia el primer ejercicio.
- Para crear una sección futura: definir un ID único de cinemática en la metadata `intro`, crear sus escenas en un módulo de `features/intro/`, registrar la clave de unidad en `INTROS` (`features/intro/intro.js`) y validar que el contenido de la historia corresponde al nivel del programa. No agregar una cinemática como nodo suelto si debe abrirse automáticamente antes de la primera lección.

### Primera implementación: Cálculo en Ingeniería en Computación
Las siete secciones de Cálculo ya tienen cinemática: **Derivadas** (Newton, Woolsthorpe y la secante que se aproxima a la tangente); **Límites** (aproximación y el rigor de Cauchy en 1821); **Reglas de derivación** (potencias, series y reglas); **Movimiento y extremos** (posición, velocidad, aceleración, máximos y mínimos); **Notación y diferenciales** (Leibniz, `dx` y `dy`); **Cadena y producto** (funciones compuestas y productos); e **Integral** (Arquímedes, Newton, Leibniz, áreas y acumulación). La introducción se reproduce automáticamente al iniciar la primera lección de cada sección.

Fuentes históricas utilizadas para esta primera implementación:
- [The Newton Project — Introduction to the Texts](https://www.newtonproject.ox.ac.uk/texts/introduction): manuscritos matemáticos, tangentes, fluxiones, series y trabajos de Newton de 1665–1666.
- [Isaac Newton Institute — Isaac Newton y la historia del cálculo](https://www.newton.ac.uk/about/isaac-newton/): desarrollo independiente de los métodos de Newton y Leibniz y contexto histórico.
- [Open University — Introduction to differentiation](https://www.open.edu/openlearn/science-maths-technology/introduction-differentiation/content-section-3.4.1): desarrollo histórico del cálculo, Newton, Leibniz y reglas de derivación.
- [MacTutor — Cauchy's Calculus](https://mathshistory.st-andrews.ac.uk/Extras/Cauchy_Calculus/): `Cours d’Analyse` (1821) y definición de límite.
- [Mathematical Association of America — Leibniz's Papers on Calculus](https://old.maa.org/node/641727): manuscritos, notación diferencial y regla del producto.
- [University of British Columbia — The Method of Exhaustion](https://www.math.ubc.ca/~cass/courses/m446-03/exhaustion.pdf): antecedentes geométricos del cálculo integral en la matemática griega.

## Texto de las animaciones
El lienzo pixelado no dibuja texto: `features/intro/kit.js` encola las etiquetas y `intro.js` las pinta nítidas en una capa superpuesta a la resolución real.

## Fin de lección
Los desafíos del día solo aparecen si esa lección hizo avanzar alguno. Una lección es «perfecta» solo si no hubo ningún error (`S.bad`); `check()` se bloquea tras comprobar para no contar dos veces con Enter.

## Lecciones en modo aventura (`src/game/`)
Las lecciones ya no son un examen: tu personaje (el avatar del perfil, con su piel, pelo, peinado, lentes, camiseta y accesorio) camina en horizontal por el paisaje isométrico de la unidad.
- `game/run.js` (lecciones y prácticas de la vida real): cada ejercicio es un **enemigo** que te cierra el paso. Aciertas → se desvanece y sigues; fallas → te golpea, pierdes ❤️ y no pasas (puedes reintentar). Al final hay un **trofeo** y tu personaje celebra. Controles: ◀ / AVANZAR ▶ (o flechas, A/D, o mantener pulsada una mitad de la pantalla).
- `game/boss.js` (nodo `kind:'boss'` al final de cada unidad): **jefe final** en una arena de movimiento libre (flechas/WASD o cruceta táctil). Dos armas por tema (`1` cuerpo a cuerpo, `2` a distancia; ESPACIO ataca). Cada 20 % de vida que pierde el jefe se detiene y hace una **pregunta abierta** (respuesta escrita): aciertas → golpe extra de 5 %; fallas → −1 ❤️ y repites. Constante `BOSS_HURTS_HERO` (boss.js): si es `true`, los golpes del jefe también quitan vida (ahora solo empujan y aturden). Al vencerlo cae un trofeo.
- `game/scene.js`: escenario sin DOM (192×108). Reutiliza el dibujo del bioma (`world/*.js`: suelo, camino, árboles, casas…) y añade cielo y horizonte lejano. `world/biomes.js` es el registro de biomas.
- `game/themes.js`: por bioma, cielo, horizonte, **enemigos** (nombre, tipo `golem|beast|bird`, paleta), **jefe** y **armas**. Para un bioma nuevo basta una entrada.
- `game/sprites.js`: héroe, enemigos, trofeo y proyectiles dibujados por código (pixel art). `game/kit.js`: partículas, entrada, bucle. `game/ui.js`: marco HTML y panel de preguntas (reutiliza `features/exercises/types.js`: `mc`, `type`, `order`, `slide`).
- `features/lesson/lesson.js` conserva toda la lógica (XP, combo, vidas, desafíos, logros, resumen final): las vistas solo reciben un `ctl` (`focus`, `grade`, `retry`, `win`, `dead`).
- Jefes: `data/bosses.js` (`boss-conteo`, `boss-uruk`, `boss-newton`, `boss-leibniz`), 4 preguntas abiertas cada uno; las respuestas aceptadas van normalizadas (minúsculas, sin espacios, `x^2`). Se enlazan en los módulos `data/engineering.js` y `data/calculus.js` con `kind:'boss'`.

### Arreglo de las animaciones introductorias
La capa de texto (`canvas.lab`) heredaba `background:#000` de `#intro canvas` y tapaba el lienzo pixelado (solo se veían las etiquetas «1», «2»). Corregido en `styles/intro.css`.

## Edificios con curiosidades
Viven en el **paisaje del camino** (mundo isométrico), no en las lecciones: los edificios de `world/<bioma>.js` con `bld:1` llevan un ❗ y, al hacer clic, abren una caja estilo Undertale con datos de la época y sus personajes. El texto está en `game/facts.js` (`fact` = clave, por defecto el `kind` del edificio; `mk` = altura del ❗).

## Saltar preguntas
Cada pregunta (enemigo y jefe) tiene el botón «Saltar pregunta»: `lesson.js → skip()` cambia esa ranura por otra al azar de la misma unidad (luego del curso, luego de cualquiera), sin repetir las ya vistas ni las de la lección. El enemigo no se va hasta que se acierte una. No cuesta vidas. Para penalizarlo (p. ej. quitar el «perfecto» o bajar el EXP), hazlo dentro de `skip()`.

## Mascota
Toro (`ui/mascot.js`), dibujado por código: `bullSvg('worried'|'happy')`. Sale en el aviso de salir de la lección y en el resumen final.

## Social: rankings, perfiles, amigos, clanes, bloquear y reportar
Toda la interfaz habla con **`services/social.js`**, que ahora consulta el API real: rankings, perfiles, amigos, clanes, bloqueos y reportes son de **personas reales** (ya no hay jugadores simulados). Los invitados no tienen perfil ni hacen peticiones.
- **Ligas** (`features/leagues/leagues.js`): pestañas *Mi grupo · Mundial · Nacional*. Mundial y Nacional se filtran por **liga** (selector de las 17 insignias), por país (en Nacional) y se ordenan por EXP total o de la semana. Tocar un nombre abre su perfil. El país propio se elige en *Editar perfil* (por defecto México).
- **Perfil de otra persona** (`features/social/player.js`): estadísticas, puesto mundial/nacional en su liga, **programas educativos con nivel y score**, **EXP por Día / Mes / Año** comparado contigo (`social/xp.js` + `social/chart.js`, SVG sin librerías), botones **Agregar amigo · Reportar · Bloquear**. Se abre desde cualquier elemento con `data-player="<id>"` (lo captura `main.js`); `data-clan="<id>"` abre un clan.
- **Historial de EXP**: `addXp(n)` en `store.js` es la única vía para ganar EXP y guarda `st.xh` (EXP por día). Lecciones e intros ya lo usan.
- **Score y nivel por curso** (`features/score/score.js`): cada lección completada da `LESSON_SCORE = 10` en su curso (`st.sc`). Pasar del nivel 1 al 2 cuesta 50, del 2 al 3 cuesta 60, y así +10 por nivel (`FIRST_LEVEL`, `STEP`). Las prácticas de la sección *Practicar* no dan score. Al subir de nivel sale un aviso.
- **Amigos**: añadir/quitar, búsqueda por nombre o usuario y sugerencias (mismo país y liga cercana) en el Perfil. Los amigos aceptan al instante en esta versión.
- **Clanes** (`features/clans/clans.js`): explorar (búsqueda, filtro «solo con espacio»), crear, unirse, salir, invitar y expulsar. **Máximo 50 miembros** (`CLAN_MAX`), validado en el servicio (`joinClan`, `invite`). Un jugador, un clan. Si el fundador sale, el clan se disuelve.
- **Bloquear y reportar**: bloquear oculta a la persona en rankings, búsquedas y sugerencias y la quita de amigos y de tu clan (se gestiona en Perfil → *Bloqueados*). Reportar pide un motivo (obligatorio) y detalles opcionales; se guarda en `st.rp` (listo para enviarse al backend).

## Ventanas del encabezado (arriba a la derecha)
`features/header/pop.js`: al pasar el cursor (o tocar) por los íconos de programa, racha, gemas y vidas se abre su ventana: programas disponibles con nivel y programas próximos (sin selección), semana de la racha (`st.act` = días con actividad), gemas con acceso a la tienda y vidas (recuperar por 💎, vidas ilimitadas, practicar).

## Ligas por ciclos de 5 días
`features/leagues/cycle.js` refleja el estado que decide el **servidor**: cada 5 días (UTC) el grupo de hasta 30 personas se liquida una sola vez; el top 5 asciende y los 3 últimos descienden (proporcional si el grupo es menor). `st.lg`, `st.wk` y `st.lres` son un espejo de lo que dice `GET /api/league`; el resultado se confirma con `POST /api/league/ack`.

## Cuentas e ingreso
`boot.js`: sin sesión muestra `landing.js`; con sesión pregunta al servidor (`GET /api/me`), reúne perfil, liga, EXP y progreso (`services/account.js → prepare`) y recién entonces abre la app.
- **Google es el único ingreso real.** El navegador obtiene un `nonce` de un solo uso (`POST /api/auth/nonce`), Google firma un ID token con ese nonce y el **servidor verifica la firma RS256, emisor, audiencia, vigencia y nonce** (`server/src/auth/google.js`) antes de crear la sesión. La sesión es una cookie `HttpOnly` + `SameSite=Lax`; la base solo guarda su SHA-256.
- Las cuentas de correo/contraseña **locales** se retiraron: no eran cuentas reales (vivían en `localStorage`).
- **Invitado**: sigue disponible, sin perfil ni peticiones al servidor.
- **Perfil automático**: al primer ingreso se crea con tu nombre de Google, país del dispositivo y un usuario libre; se edita en Perfil → ✏️. El progreso y el EXP de invitado se importan una vez, con los topes diarios del servidor.
- **Progreso entre dispositivos**: `PUT /api/state` con control de versión; si dos dispositivos chocan gana el de más EXP (no hay fusión campo por campo).
- **EXP**: `addXp` lo encola (`services/xp-sync.js`) y se envía por lotes numerados e idempotentes. Es informado por el cliente; el servidor lo acota (600 por lote, 4 000 por día). **No hay verificación de lecciones en el servidor**: un cliente modificado podría subir hasta ese tope diario.
- **Borrar cuenta**: Preferencias → BORRAR MI CUENTA (`DELETE /api/me`, borra todo en cascada).

## Invitados: sin perfil ni personaje
Quien elige «Probar sin cuenta» (`session.js → isGuest`) **no puede crear personaje ni tener perfil** hasta que ingrese: Perfil muestra la pantalla «Crea tu perfil» (`auth/gate.js`), la pestaña Skins de la tienda también, y en el perfil de otras personas no puede agregar amigos, reportar ni bloquear. «Crear mi perfil» lleva al registro (`leaveGuest`); al crear la cuenta, el progreso del invitado (`cq2`) pasa a la cuenta nueva si esta no tenía nada.


## Rendimiento y ciclo de dibujo
El paisaje del camino puede ocupar varios miles de píxeles de alto. `world/engine.js` no redibuja todo ese lienzo en cada fotograma: procesa solo las filas de mosaicos correspondientes al viewport más una **precarga vertical del 75% de la altura de pantalla (mínimo 560 px) hacia arriba y hacia abajo**. Este margen evita que la rueda del ratón revele franjas oscuras o bordes rectangulares entre fotogramas. El evento de scroll puede adelantar el siguiente dibujo, pero comparte el límite global de 30 FPS para no duplicar trabajo. Las posiciones de hitos y los datos de zona/luz por fila se preparan al redimensionar el canvas, no en cada frame. La preferencia de movimiento reducido conserva el redibujado estático al desplazarse.

`features/path/path.js` mantiene un solo `IntersectionObserver` para las unidades y destruye los observadores y el render anterior al reconstruir el camino. `world/engine.js` apaga el ciclo de animación cuando no hay canvas visible y limita el render animado a 30 FPS para equilibrar fluidez y consumo. Limpia listeners, observadores y el diálogo al desmontarse.

`main.js` actualiza las estadísticas globales y vuelve a renderizar **solo la pantalla activa**. Perfiles, rankings, clanes, tienda y logros no se reconstruyen en segundo plano en cada cambio de EXP. En el camino, `updatePath()` actualiza las clases, el avance de las lecciones, los nodos y los controles de salto existentes sin volver a crear el canvas ni registrar observadores nuevos. Solo se reconstruye el mapa cuando cambia el programa seleccionado o se monta por primera vez. Esto evita trabajo DOM y la inicialización anticipada de la población social simulada cuando el usuario todavía está en el camino de aprendizaje.

---

# Ajustes de traducción educativa y pistas seguras (30 de noviembre de 2026)

- La traducción de cada ejercicio es recursiva: toda cadena visible dentro del objeto de la lección se envía a localización, incluidas propiedades nuevas o anidadas. Las claves de corrección y notación se protegen para que traducir no altere la evaluación.
- Un error temporal del servicio local no desactiva globalmente la traducción: se aplica una pausa por idioma y después se reintenta. El DOM continúa detectando textos añadidos durante la navegación.
- Las pistas tras el primer y segundo fallo son progresivas y conceptuales. Ni el juego ni el tutor deben revelar la respuesta, el resultado o la solución completa por acumular errores. Las pistas específicas solo se aceptan si el contenido incluye `safeHintsReviewed: true`; una pista no revisada se sustituye por una guía genérica.
- La validación de pistas compara respuestas de varios campos (`a`, `answer`, `correctAnswer`, `expected`, etc.), explicaciones completas y números; normaliza texto Unicode para no depender del alfabeto. Las pistas genéricas nunca se construyen a partir de `why`.
- La regla curricular de retos avanzados ya está implementada en los bancos cargados: cada banco registrado recibe un reto de profundidad adaptado al nivel y otro contraintuitivo. Los programas futuros la heredarán cuando incorporen sus propios bancos.
- La conmutación de idioma desde **Ajustes** guarda la preferencia y vuelve a ejecutar la internacionalización del documento. Los ejercicios se localizan antes de abrir el panel; la observación del DOM cubre elementos que se montan después.
- La verificación local actual cubre los bancos activos de Conteo y Cálculo; los programas futuros heredarán la misma localización recursiva al incorporar sus bancos. `npm test` ejecuta 41 pruebas automatizadas, incluidas pruebas estáticas de la pila Nginx local y el proxy al servicio de traducción.

# Internacionalización y recuperación de arranque (30 de noviembre de 2026)

## Recuperación de errores de arranque

`src/boot.js` captura rechazos de importación, errores globales y promesas rechazadas. Muestra una pantalla de recuperación con el detalle técnico y un botón para recargar, en lugar de fallar silenciosamente.


## Diseño de preguntas de profundidad y pensamiento contraintuitivo

Esta norma aplica a **cada lección de todos los programas educativos**, desde Preescolar y educación básica hasta carreras universitarias, posgrados y formación profesional. El banco completo de cada lección deberá incorporar periódicamente dos familias de retos, además de sus ejercicios ordinarios:

1. **Reto de frontera, olimpiada o nivel doctoral.** Una pregunta no rutinaria que exija transferir conceptos, demostrar, construir una estrategia, generalizar o conectar ideas. La exigencia debe escalar con el programa: en Preescolar será un acertijo lógico o patrón de descubrimiento adecuado a la edad; en Primaria y Secundaria, un problema de enriquecimiento u olimpiada escolar; en Preparatoria y licenciatura, un reto de olimpiada avanzada, demostración o aplicación no rutinaria; en posgrado, un problema de frontera, lectura crítica o razonamiento próximo a investigación doctoral. No se impondrán contenidos doctorales literales a estudiantes pequeños.
2. **Reto capcioso, intuitivo o contraintuitivo.** Una pregunta diseñada para revelar una intuición equivocada, una generalización precipitada, una confusión de unidades, un caso límite o una trampa conceptual frecuente. Debe ser rigurosa y justa: el enunciado no puede ser ambiguo, la respuesta debe poder justificarse y la explicación posterior debe identificar por qué la intuición inicial parecía plausible y dónde falla.

### Frecuencia y presentación

- Cada lección tendrá en su **banco de preguntas** al menos un reto de cada familia. Se encontrarán de vez en cuando durante la experiencia; no deben aparecer todos seguidos ni dominar cada sesión.
- En una sesión se presenta normalmente **uno de los dos retos**, elegido al azar; aproximadamente una de cada cinco sesiones muestra ambos. Su posición cambia entre preguntas ordinarias y, si aparecen los dos, quedan separados. Así son ocasionales y no dominan la práctica.
- Los retos no serán requisito de bloqueo para avanzar ni se usarán para castigar al estudiante por no resolverlos. Servirán como enriquecimiento, curiosidad y comprobación profunda; se podrá volver a ellos en otro momento.
- La pregunta avanzada debe indicar sus prerrequisitos y el nivel para el que fue diseñada. Si requiere herramientas que el programa aún no ha enseñado, debe presentarse como extensión voluntaria y proporcionar el contexto mínimo necesario.

### Implementación en los bancos actuales

- `src/data/advanced-challenges.js` añade los retos a los **70 bancos ya cargados**. En la instantánea actual representa **140 preguntas nuevas** (una de profundidad y una contraintuitiva por banco) y aumenta el total de **290 a 430 ejercicios**. Los bancos de contenido escolar futuro que ya existen en el repositorio también quedan preparados; un banco nuevo sin familia curricular definida hace fallar la prueba, para que no se omita accidentalmente.
- Las preguntas se parametrizan por identificador de lección para evitar que todas las lecciones de una materia repitan literalmente el mismo enunciado. Los retos de Preescolar priorizan patrones y razonamiento lógico apropiado a la edad; los bancos universitarios actuales de Cálculo reciben extensión de olimpiada universitaria. No se etiquetan como doctorales problemas que no lo son: los retos doctorales reales se incorporarán cuando existan programas de posgrado y sus prerrequisitos.
- `src/features/lesson/challenge-order.js` selecciona uno de los dos retos en cada sesión y, ocasionalmente, ambos. Los intercala en posiciones variables, mantiene el orden relativo de los ejercicios ordinarios, los separa si aparecen juntos y conserva sus IDs para estadísticas y progreso. Los retos no dependen de una API ni de una IA: sus respuestas se califican con el motor determinista de BiblioCode.
- Las pruebas comprueban que cada banco tiene exactamente un reto de cada familia y que el motor acepta la respuesta correcta de todos los retos, incluidos los ejercicios de respuesta abierta de los jefes.

### Metadatos y calidad pedagógica

Al crear o ampliar bancos de ejercicios, usar `challengeKind: 'depth' | 'counterintuitive'` para la familia funcional y `challengeType: 'olympiad' | 'doctoral' | 'counterintuitive'` para la clasificación pedagógica. Añadir `challengeLevel`, `challengeLabel`, `challengeId`, `difficulty` (escala de 1 a 5), `prerequisites`, `misconceptionTarget`, `source` y una explicación de la solución. Los metadatos internos y las claves de corrección no se traducen; la etiqueta visible sí. Las pistas pueden usar `safeHints` únicamente si se marcan con `safeHintsReviewed: true`; deben guiar el siguiente paso sin revelar la opción correcta, el resultado numérico ni la expresión final. La explicación completa se muestra después de acertar o en un recurso de estudio separado, no como pista tras acumular errores.

**Regla de pistas tras errores:** el primer fallo ofrece orientación conceptual; el segundo ofrece un siguiente paso más concreto, pero no la opción correcta, el resultado numérico, la expresión final ni una explicación que resuelva el ejercicio. `nonRevealingHint()` no consulta `why` para construir una pista. Solo admite `safeHints` cuando se ha marcado `safeHintsReviewed: true` y, aun así, compara sus textos con las respuestas conocidas (`a`, `answer`, `correctAnswer`, `expected`, `expectedValue`, etc.) y con la explicación completa. Si la pista revela una respuesta, se descarta y se muestra una guía genérica. La comprobación de respuestas usa caracteres Unicode y números, incluidos valores de una sola grafía en escrituras como Han, kana y hangul. La solución y la explicación completa aparecen después de acertar.

Toda pregunta debe superar revisión de exactitud, adecuación etaria, claridad, unicidad de respuesta cuando aplique, sesgos culturales y calidad de traducción. En matemáticas, ciencias y programación se preservarán símbolos, unidades, código y notación; la redacción localizada se revisará para que no cambie las condiciones del problema. Los retos contraintuitivos deben enseñar una distinción conceptual, nunca depender de un juego de palabras o de una interpretación oculta.


## Selector de idioma y traducción de contenido académico

- El idioma puede elegirse desde la pantalla de bienvenida o desde **Ajustes → Idioma de la interfaz**. La selección se conserva en `localStorage` (`bc_lang`) y ajusta la dirección de escritura para idiomas RTL.
- El catálogo `src/i18n/languages.json` conserva 7 910 identificadores ISO 639-3. El catálogo permite buscar y seleccionar una preferencia; **no representa 7 910 traducciones completas**.
- Los paquetes locales cubren etiquetas básicas para español, inglés, portugués, francés, alemán, italiano, ruso, chino, japonés, coreano, hindi y árabe e indonesio. Inglés, chino, francés, portugués, hindi, alemán, ruso e indonesio tienen el paquete completo de etiquetas de interfaz (incluido tutor IA y preferencias) traducido a mano; italiano, japonés, coreano y árabe aún no incluyen las 21 claves más recientes. El catálogo de lecciones traducido a mano (`en-catalog.js`) existe solo para inglés. Para el resto del contenido se usa el servicio en línea del backend (Gemini, Google Translate o MyMemory) cuando el idioma está admitido.
- El endpoint predeterminado del cliente es `/api/translation` (`src/config.js`). El sistema observa todo el árbol DOM visible, incluidos nodos creados después de navegar, textos dentro de SVG, etiquetas accesibles y atributos traducibles. Al cambiar el idioma desde Ajustes, `setPref()` ejecuta `applyPrefs()` y `applyLanguage()` sobre el documento completo; no basta con guardar el código ISO. Además, antes de renderizar cada ejercicio, `lesson-content.js` recorre recursivamente **todos sus campos textuales y subobjetos**, no una lista cerrada de nombres: incluye enunciados, opciones, instrucciones, captions, narración, diálogos, pistas y explicaciones, así como campos textuales que se agreguen en futuras lecciones. Solo excluye claves de respuesta/corrección, IDs, índices, secuencias numéricas, expresiones, fórmulas, código y notación que no debe tocarse. Los valores de corrección quedan intactos. Los párrafos largos se dividen en fragmentos de hasta 420 caracteres para reducir el riesgo de truncamiento y luego se reconstruyen conservando el texto original. No traduce lo que el estudiante escribe en campos personales ni componentes marcados explícitamente `data-no-translate`.
- Las escenas de cinemática también están cubiertas: `intro.js` traduce título, etiqueta y narración antes del efecto de escritura; `intro/kit.js` solicita traducción para rótulos dibujados en la capa de texto del canvas; `world/talk.js` traduce el diálogo de los personajes como un bloque. Los símbolos y trazos matemáticos del canvas se conservan como notación, no como prosa.
- El texto que se traduce dinámicamente se guarda en una caché local limitada en el navegador y, además, en la caché compartida del servidor. Las cadenas visibles se envían a `/api/translation/translate` por lotes pequeños.

### Cobertura de campos de las lecciones

La prueba de regresión carga los bancos de los programas activos y los módulos ya registrados: **70 bancos/IDs de lección, 430 ejercicios (290 originales + 140 retos nuevos) y 2 380 campos textuales traducibles** en la instantánea curricular actual. Verifica que todos los textos no protegidos se envían al traductor y que las claves de respuesta y corrección permanecen idénticas. La cifra cambiará conforme crezcan los temarios.

El traductor de ejercicios no depende de una lista fija de propiedades. `translateExerciseContent()` recorre recursivamente los strings de cada objeto/array de lección, de modo que una futura propiedad visible como `dialog`, `caption`, `narration`, `hint`, `steps`, `feedback` o `metadata.description` también se localiza sin añadir un caso especial. La lista protegida (`PROTECTED_KEYS`) conserva las respuestas (`a`, `answer`, `correctAnswer`), objetivos y valores de evaluación, IDs, índices de orden, fórmulas, expresiones, LaTeX y código. Esta separación es obligatoria: se traduce la presentación, nunca la clave con la que BiblioCode califica.

## Traducción automática con API gratuita (sin ejecutar nada en local)
El cliente llama a `/api/translation/{healthz,languages,translate}` del propio servidor de BiblioCode (`server/src/translation/`). El servidor traduce con una **cadena de proveedores gratuitos** y una **caché compartida en PostgreSQL + memoria**:

1. **Gemini** (capa gratuita de Google AI Studio, la misma `GEMINI_API_KEY` del tutor). Modelos en `TRANSLATION_MODELS` (por defecto `gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite`; ajústalos a los que tu clave tenga disponibles).
2. **Google Cloud Translation** (opcional, `GOOGLE_TRANSLATE_API_KEY`; 500 000 caracteres/mes gratis y requiere facturación activada en el proyecto).
3. **MyMemory** (sin clave, cupo diario muy pequeño; con `MYMEMORY_EMAIL` sube). Solo como último recurso.

Por qué aguanta muchos usuarios con cupo gratuito: cada par (idioma, texto) se traduce **una sola vez para todos** (`translation_cache`), las peticiones iguales simultáneas se unen en una llamada y, si un proveedor agota su cupo, se «enfría» y se usa el siguiente (si todos están al límite, el servidor responde `429` con `Retry-After` y el cliente espera). El gasto depende de cuántos textos distintos tiene la app × idiomas pedidos, no de cuántas personas la usan. Aun así, **una capa gratuita tiene tope**: el contenido completo de varios idiomas nuevos puede tardar días en llenar la caché; si el uso crece, activa facturación en Google o añade más proveedores.

- Idiomas: se admiten ~130 (lista de Google Translate); el resto devuelve `422` y la app deja el texto en español. `TRANSLATION_LANGS=all` quita el filtro (la calidad en lenguas poco comunes puede ser mala).
- Protección contra abuso: máx. 8 textos de 1 200 caracteres por petición, 90 peticiones/min por IP, tope diario opcional `TRANSLATION_DAILY_CHAR_BUDGET`, instrucciones al modelo para tratar el texto solo como contenido a traducir y descarte de respuestas con formato o longitud sospechosos.
- Privacidad: solo se envían textos de la interfaz y de las lecciones, nunca datos de personas. En la capa gratuita de Gemini, Google puede usar el contenido para mejorar sus productos.
- El servicio local anterior (`translation-service/`: FastAPI + MADLAD-400 + Docker/Nginx) **se eliminó**.


## Alcance real y limitaciones

El catálogo permite elegir miles de identificadores, pero ningún servicio de traducción cubre todos los idiomas conocidos: se admiten unas 130 lenguas y el resto se queda en español. La calidad de la traducción automática varía según el idioma y no sustituye una revisión humana del contenido académico.

## Backend

Node 20+ y PostgreSQL 14+ (probado con 16). Única dependencia: `pg`.

```bash
npm install
cp .env.example .env        # DATABASE_URL, GOOGLE_CLIENT_ID, GEMINI_API_KEY…
npm run migrate             # aplica server/migrations (también corre solo al arrancar; hay candado entre servidores)
npm start                   # API en :8080 (en desarrollo también sirve la app web)
npm run start:rust          # candidato Rust en :8080 (requiere DATABASE_URL)
npm run worker              # mantenimiento: liquida ligas vencidas, limpia sesiones, crea particiones (o WORKER_EMBEDDED=1)
TEST_DATABASE_URL=postgres://usuario:clave@localhost/postgres npm test   # incluye las pruebas de integración
```

`npm run start:rust` sirve el frontend estático en desarrollo y arranca el proxy del tutor Rust integrado. Es un objetivo de verificación, no el reemplazo predeterminado: antes de usarlo en producción falta ejecutar la suite de integración PostgreSQL contra Rust y completar la comprobación de paridad de rutas. En producción, el candidato requiere `SERVE_STATIC=1` si también debe servir los estáticos.

**Producción**: sirve los archivos estáticos desde un CDN/Nginx y reenvía `/api` al servidor Node **en el mismo dominio** (la cookie de sesión es `SameSite=Lax`). Define `NODE_ENV=production`, `TRUST_PROXY=1` (nº de proxies delante), `ALLOWED_ORIGINS` y `DATABASE_URL`. En Google Cloud Console crea un ID de cliente OAuth «Aplicación web» y pon tu dominio en «Orígenes autorizados de JavaScript».

### Qué hay
`/api/auth/*` (nonce, Google, logout) · `/api/me`, `/api/profile`, `/api/state` · `/api/xp`, `/api/xp/series` · `/api/league`, `/api/boards` · `/api/players/:id`, `/api/friends`, `/api/blocks`, `/api/reports`, `/api/search`, `/api/suggestions` · `/api/clans*` · `/api/translation/*` · `/healthz`, `/readyz`.

### Pensado para decenas de millones de usuarios
- Identidad siempre desde la sesión del servidor; el navegador nunca manda su `user_id`.
- Sesiones: token aleatorio, solo se guarda su hash, caché en memoria (60 s) para no consultar la base en cada petición, máx. 10 por persona.
- Consultas con índice y `LIMIT`; puestos y conteos con tope (`rankCap`, 100 000 → «100 000+»); rankings visibles hasta el puesto 1 000; búsqueda de personas por **prefijo** de usuario o nombre (la de subcadena obligaba a leer todas las coincidencias).
- `xp_daily` particionada por mes; ligas en grupos de 30 que se liquidan una vez por ciclo con `FOR UPDATE SKIP LOCKED` (varios workers a la vez); orden global de candados grupo → perfil → clan; las transacciones reintentan ante interbloqueos.
- Reloj de la base de datos como referencia común (ciclos y días iguales en todos los servidores).
- Límite de tasa por IP, por persona y por ruta **en memoria de cada proceso**: frena abusos, pero con varios servidores no es una cuota exacta (para eso, pon un límite en el borde/WAF o Redis).
- Escalado esperable: réplicas del API sin estado detrás de un balanceador; PostgreSQL con réplicas de lectura (rankings y perfiles) y un pooler (PgBouncer) cuando haya muchas instancias. Esto no se probó con carga real: **mide antes de lanzar** (en particular las actualizaciones de `profiles`, que tocan varios índices de ranking en cada lote de EXP).

### Lo que NO está resuelto
- EXP y progreso los informa el cliente (ver «Cuentas e ingreso»); sin validación de lecciones en servidor la competencia de ligas es vulnerable a clientes modificados.
- Los reportes se guardan, pero no hay panel de moderación.
- La analítica educativa por lección (migraciones 002/003) sigue sin conectarse al cliente.
- El tutor (`server/tutor-proxy.js`) sigue siendo un proxy aparte, sin autenticación, solo para localhost.

---

# Practicar con modelo del estudiante, teoría, chat y guerra de clanes, duelos 1vs1 (10 de diciembre de 2026)

## Practicar: del «semáforo» a un modelo del estudiante (`src/services/mastery.js`)

Practicar ya no ordena temas con umbrales fijos: estima, **por lección y sobre tus propios eventos** (los de `learning-analytics.js`), tres cosas con métodos clásicos y explicables:

| Señal | Método | Qué significa |
|---|---|---|
| Dominio | Bayesian Knowledge Tracing (prior 0.30, aprende 0.12, desliz 0.10; «adivinar» depende del tipo: opción múltiple 0.25, escribir 0.05) | Probabilidad de que sepas el tema. Solo cuentan los **primeros intentos**. |
| Olvido | Curva de retención `2^(−días / h)` con vida media `h` por lección: sube ×1.4–2.2 si repasas con éxito (más si dejaste olvidar algo: efecto de espaciado), se divide a la mitad si fallas | Cuánto recuerdas hoy y cuándo cae por debajo del 70 % (fecha de repaso) |
| Fluidez | Tu mediana de tiempo en aciertos al primer intento contra **tu** mediana global (se activa con ≥ 8 datos) | «Aciertas, pero con mucho esfuerzo» |

`fuerza = dominio × retención`. La **prioridad de repaso** combina la brecha de fuerza (50 %), fluidez (14 %), dependencia de pistas (10 %), tendencia a la baja (10 %), falta de evidencia (8 %) y atraso (8 %). La razón dominante se muestra con palabras (errores, olvido, lentitud, pistas, caída, pocos datos). Un tema es «punto débil» con prioridad ≥ 0.36 **y** al menos 3 respuestas.

**Sesión adaptativa** (`composeSession`): 60 % de puntos débiles, 25 % de repasos que ya tocan, 15 % de exploración de lecciones completadas con pocos datos; dentro de cada grupo se prefieren los ejercicios que más sueles fallar o que llevas más tiempo sin ver; comienza con un ejercicio fácil de calentamiento y **nunca pone dos seguidos de la misma lección** si hay alternativa (práctica intercalada). Se puede fijar el azar (`rand`) para reproducir sesiones en las pruebas.

Panel «Tu plan de hoy»: retención estimada hoy y **proyectada a 7 días si no repasas**. El plan siempre existe en versión local (reglas sobre las cifras). El botón «Mejorar mi plan con IA» pide al tutor que lo redacte; **solo se envían cifras agregadas por tema** (porcentajes, conteos, nombre del tema del temario): jamás respuestas, texto escrito, identificadores, nombre o correo (hay una prueba que lo verifica). Si el tutor no está disponible se usa el plan local. El resultado se guarda por día en `st.coach`.

## Teoría con tarjetas (`src/services/theory.js`, `features/practice/theory.js`)
Cada ejercicio con explicación (`why`) se vuelve una tarjeta: **frente** = pregunta sin opciones, **reverso** = respuesta correcta + explicación. Te calificas (Otra vez / Difícil / Bien / Fácil) y el siguiente repaso se programa con una variante de SM-2 (1 → 3 → ~7 días… según calificación; «Otra vez» reaparece en 10 min). Se estudian primero las vencidas y después hasta 4 nuevas por sesión, priorizando lecciones débiles. El estado vive en `st.theory.cards` y se sincroniza con la cuenta como el resto del progreso.

## Colíderes y chat del clan
* **Colíderes** (`clan_members.role`): el fundador nombra o quita hasta `CLAN_MAX_COLEADERS` (5). Pueden **buscar guerra** y **borrar mensajes** del chat. Invitar y expulsar siguen siendo solo del fundador.
* **Chat** (`services/clan-chat.js`): solo miembros; mensajes de una línea (≤ 500 caracteres, sin caracteres de control), límite de velocidad (`CHAT_MIN_GAP_MS`, 800 ms) y sin repetir el mismo texto en 15 s. Se consulta por sondeo cada 3 s con `?after=<id>` (sin sockets). Los mensajes de personas bloqueadas (en cualquier sentido) no se muestran. Se purgan a los `CHAT_RETENTION_DAYS` (30). Quien quiera reportar a alguien toca su nombre y usa el reporte del perfil. El inicio y fin de guerra se anuncian como mensajes de sistema.

## Guerra de clanes (`services/clan-war.js`)
1. El fundador o un colíder elige el tamaño (3, 5, 10, 15, 20, 30, 40 o 50 contra el mismo número) y pulsa **Buscar guerra**. El clan necesita al menos ese número de miembros.
2. Se empareja con otro clan que busque **el mismo tamaño** (cola con caducidad de 6 h, emparejamiento serializado por tamaño con candado consultivo). Participan los `N` miembros con más EXP del ciclo.
3. Dura `WAR_HOURS` (24). **Gana el clan que termine más lecciones** de Aprender (los repasos de Practicar no cuentan; los jefes sí). Empate = empate.
4. Reglas anti-abuso: cada persona aporta como máximo `WAR_MAX_LESSONS` (12) lecciones, con al menos `WAR_MIN_GAP_SEC` (45 s) entre una y otra, y cada sesión cuenta una sola vez (`clan_war_lessons`, clave primaria). Un clan no puede estar en dos guerras activas (índice único parcial).
5. La guerra se liquida sola: la primera lectura o aviso después del final la cierra (idempotente) y el worker barre las olvidadas. Si un clan se disuelve a mitad de guerra, esta sigue con los datos guardados.

**Límite conocido:** las lecciones las informa el cliente (igual que el EXP). El servidor deduplica y aplica topes, pero no puede comprobar que la lección se hizo de verdad; por eso existe el reporte «hace trampa». Verificar lecciones en el servidor exigiría mover la calificación de ejercicios al servidor.

## Duelos 1vs1 (`services/duels.js`, `src/duel/`)
* Mismo problema para las dos personas; gana cada punto quien lo resuelve **primero** (reloj del servidor). Al mejor de 3 (se corta antes si ya nadie alcanza); si empatan, hasta 2 problemas de desempate; si sigue igual, empate. Fallar bloquea esa ronda `DUEL_LOCKOUT_SEC` (5 s) y hay máximo 10 intentos por ronda. Una respuesta que no se entiende (paréntesis sin cerrar…) no cuenta como intento. Abandonar = perder.
* **Según el programa de estudios** (`src/duel/problems.js`): *Ingeniería en Computación* → Cálculo (nivel 1: polinomios; 2: trigonometría, exponenciales y regla del producto; 3: sustitución y por partes; incluye integrales definidas y derivadas); *Preescolar* → conteo y sumas. Cada problema sale de `(programa, nivel, semilla, ronda)`, así que el servidor lo regenera y **nunca manda la solución** al navegador; tampoco entrega el problema antes de la cuenta regresiva.
* **Calificación sin álgebra simbólica** (`src/duel/expr.js`, analizador propio, sin `eval`): una antiderivada es correcta si su derivada numérica coincide con el integrando en 7 puntos (cualquier constante `C` sirve); una derivada se compara con la esperada; los valores numéricos aceptan `3/4`, `e-1` o decimales con ≥ 3 cifras. Se acepta `sen`/`sin`, `x²`, `3x`, `2(x+1)`; las funciones llevan paréntesis (`sin(x)`, `e^(2x)`) y la pantalla muestra «Se lee: …» mientras escribes para evitar malentendidos como `e^2x` (= (e²)·x). Los problemas están definidos para x > 0.
* Formas de jugar: **Buscar rival** (cola por programa y nivel) o **Retar a un amigo** (reto pendiente 10 min). Estado perezoso: cada lectura o respuesta avanza el duelo según el reloj, no hay temporizadores en el servidor. El cliente sondea cada segundo y usa el reloj del servidor para las cuentas regresivas.
* **Añadir un programa** (p. ej. Primaria): agrega una entrada a `PROGRAMS` en `src/duel/problems.js` con generadores por nivel y tiempos; ya aparece en el catálogo, y `tests-duel-problems.test.js` verifica solo que cada solución propia pasa, que las respuestas falsas no, y que las integrales definidas coinciden con una cuadratura numérica.

## API nueva
`PUT /api/clans/members/:id/role` · `GET|POST /api/clans/:id/messages` · `DELETE /api/clans/:id/messages/:mid` · `GET /api/clans/war` · `POST|DELETE /api/clans/war/search` · `POST /api/clans/war/lesson` · `GET /api/clans/:id/wars` · `GET /api/duels/catalog|current|history` · `POST|DELETE /api/duels/queue` · `POST /api/duels` · `GET|DELETE /api/duels/:id` · `POST /api/duels/:id/accept|decline|forfeit|answer`. Migración: `005_clan_chat_war_duels.sql` (se aplica sola al arrancar: `npm run migrate`).

## Despliegue y pruebas
* El servidor importa `src/duel/` (misma lógica que el cliente). Si despliegas el servidor en un contenedor, copia también esa carpeta.
* Variables nuevas (todas opcionales): `CLAN_MAX_COLEADERS`, `CHAT_MIN_GAP_MS`, `CHAT_RETENTION_DAYS`, `WAR_HOURS`, `WAR_MAX_LESSONS`, `WAR_MIN_GAP_SEC`, `DUEL_COUNTDOWN_SEC`, `DUEL_GAP_SEC`, `DUEL_LOCKOUT_SEC`.
* Pruebas sin base de datos: `tests-duel-problems.test.js` (analizador y generadores), `tests-practice-model.test.js` (BKT, olvido, compositor, teoría, entrenador), `tests-practice-ui.test.js`.
* Pruebas de integración (requieren `TEST_DATABASE_URL`): `server/test/clan-features.test.js` controla el tiempo reemplazando `db.clock`, así prueba una guerra de 24 h y rondas de duelo sin esperar.
