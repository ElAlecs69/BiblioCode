# Revisión docente · Unidad 3: El ingeniero y su entorno socioeconómico

Generado automáticamente con `node scripts-revision-unidad-3.mjs`. Cada fila: pregunta · respuesta correcta · justificación mostrada al estudiante.
Los retos «profundidad» y «contraintuitivo» se generan con variaciones numéricas; aquí se muestra una instancia. Marca ✔ lo revisado y anota correcciones.

## Sección 1 · La ingeniería y su profesión
_Coalbrookdale, Shropshire (Reino Unido) · 1779_

### La ingeniería y sus restricciones · banco `ps1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | ¿Cuál describe mejor la diferencia entre ciencia e ingeniería? | La ciencia busca explicar fenómenos; la ingeniería usa ese conocimiento para diseñar soluciones con restricciones | Se complementan: la ciencia pregunta «¿por qué ocurre?»; la ingeniería, «¿cómo lo construyo para que funcione, cueste poco y sea seguro?». |
| ☐ | Abraham Darby I fundió hierro con coque en 1709 y lo abarató. Eso permitió el Puente de Hierro (1779). ¿Qué ilustra? | Que la ingeniería depende de lo que la técnica y la economía hacen posible en cada época | Un material más barato hizo viable una obra que antes habría sido impensable por costo. |
| ☐ | Un cliente pide un sistema «rápido, barato y perfecto». ¿Qué debe hacer el ingeniero? | Explicar que hay compromisos (trade-offs) y acordar prioridades y restricciones | Todo diseño real equilibra costo, tiempo, calidad y seguridad; hacerlo explícito es parte de la profesión. |
| ☐ | Capciosa: ¿una solución técnicamente correcta es siempre una buena solución de ingeniería? | No: también debe ser viable, segura, económica y aceptable para quienes la usarán | Los criterios de acreditación como ABET piden considerar factores globales, culturales, sociales, ambientales y económicos, no solo el técnico. |
| ☐ | Una pieza falla a 100 kN y se usa con 20 kN. ¿Cuál es su factor de seguridad? _(reto depth)_ | 5 | Factor = carga de falla / carga de uso = 100/20 = 5. |
| ☐ | Un diseño tiene factor de seguridad 4. Si la carga real resulta el doble de la prevista, ¿cuál es el nuevo factor de seguridad? _(reto counterintuitive)_ | 2 | La resistencia no cambia y la carga se duplica, así que el factor se reduce a la mitad: 2. |

### La ingeniería y sus restricciones · banco `ps2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | ¿En qué año se fundó en Londres la Institution of Civil Engineers, considerada la primera sociedad profesional de ingeniería del mundo? Escribe el año. | 1818 | Se fundó en 1818 y Thomas Telford fue su primer presidente, desde 1820. |
| ☐ | La palabra «ingeniero» procede del latín ingenium, que significa… | talento o ingenio | En la Edad Media el «ingeniator» construía ingenios, como máquinas de asedio; después el término se amplió. |
| ☐ | ¿Cuál de estas ramas es la más reciente como carrera diferenciada? | Ingeniería en computación | La ingeniería militar y la civil son antiguas; la computación como carrera aparece en la segunda mitad del siglo XX. |
| ☐ | Capciosa: «La Revolución Industrial fue obra de ingenieros individuales brillantes». ¿Qué matiz añade la historia? | Dependió también de capital, mercados, carbón, canales, mano de obra y cambios sociales | Las técnicas se difundieron porque había demanda, dinero para invertir y redes de transporte: la ingeniería siempre ocurre dentro de una sociedad. |
| ☐ | Una pieza falla a 40 kN y se usa con 10 kN. ¿Cuál es su factor de seguridad? _(reto depth)_ | 4 | Factor = carga de falla / carga de uso = 40/10 = 4. |
| ☐ | Un diseño tiene factor de seguridad 2. Si la carga real resulta el doble de la prevista, ¿cuál es el nuevo factor de seguridad? _(reto counterintuitive)_ | 1 | La resistencia no cambia y la carga se duplica, así que el factor se reduce a la mitad: 1. |

### La profesión hoy · banco `ps3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | En México, para ejercer legalmente una profesión regulada como la ingeniería se necesita… | la cédula profesional, expedida por la SEP | El título se registra ante la Secretaría de Educación Pública, que expide la cédula profesional. |
| ☐ | CACEI (Consejo de Acreditación de la Enseñanza de la Ingeniería) se dedica a… | acreditar la calidad de programas de ingeniería | Los organismos de acreditación (CACEI en México, ABET en EE. UU.) revisan que un programa cumpla criterios de calidad y resultados de aprendizaje. |
| ☐ | IEEE y ACM son… | sociedades profesionales que publican normas, revistas y códigos de ética | La ACM se fundó en 1947 y el IEEE se formó en 1963 al fusionarse dos instituciones anteriores. |
| ☐ | Capciosa: ¿un título universitario garantiza por sí solo que una persona seguirá siendo competente dentro de 20 años? | No: la tecnología cambia y exige aprendizaje continuo | El aprendizaje a lo largo de la vida es un resultado esperado de los programas de ingeniería: tecnologías y normas se actualizan. |
| ☐ | Una pieza falla a 90 kN y se usa con 30 kN. ¿Cuál es su factor de seguridad? _(reto depth)_ | 3 | Factor = carga de falla / carga de uso = 90/30 = 3. |
| ☐ | Un diseño tiene factor de seguridad 6. Si la carga real resulta el doble de la prevista, ¿cuál es el nuevo factor de seguridad? _(reto counterintuitive)_ | 3 | La resistencia no cambia y la carga se duplica, así que el factor se reduce a la mitad: 3. |

### Práctica: el factor de seguridad · banco `real-puente`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Un puente debe soportar con seguridad 50 kN. Si se diseña con factor de seguridad 3, ¿a qué carga, en kN, debe fallar? Escribe el número. | 150 | Factor de seguridad = carga de falla / carga de uso; 50 × 3 = 150 kN. |
| ☐ | Una viga falla a 90 kN y se espera una carga de 30 kN. ¿Cuánto vale su factor de seguridad? Escribe el número. | 3 | 90 / 30 = 3. |
| ☐ | Dos diseños cuestan igual; uno tiene factor de seguridad 1,05 y otro 2. En un puente público conviene… | el de 2, por la incertidumbre en cargas y materiales | Las cargas reales y la calidad del material varían; un margen de 5 % es peligrosamente justo en una obra pública. |
| ☐ | Capciosa: un factor de seguridad de 10 en un puente es… | no necesariamente mejor: puede costar mucho y desperdiciar recursos | Hay un equilibrio entre seguridad y costo; las normas fijan márgenes razonables según el riesgo y el material. |
| ☐ | Una pieza falla a 100 kN y se usa con 20 kN. ¿Cuál es su factor de seguridad? _(reto depth)_ | 5 | Factor = carga de falla / carga de uso = 100/20 = 5. |
| ☐ | Un diseño tiene factor de seguridad 4. Si la carga real resulta el doble de la prevista, ¿cuál es el nuevo factor de seguridad? _(reto counterintuitive)_ | 2 | La resistencia no cambia y la carga se duplica, así que el factor se reduce a la mitad: 2. |

### Jefe final: Titán de Hierro Fundido · banco `boss-profesion`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Una pieza resiste 120 kN y la carga de uso es 40 kN. ¿Cuánto vale su factor de seguridad? Escribe el número. | 3 | 120 / 40 = 3. |
| ☐ | ¿En qué año se fundó la Institution of Civil Engineers? Escribe el año. | 1818 | Se fundó en 1818. |
| ☐ | ¿Qué combustible, en lugar de carbón vegetal, usó Abraham Darby en 1709 para fundir hierro barato? Escribe una palabra. | coque | Darby usó coque, carbón mineral purificado. |
| ☐ | Una carga de 25 kN actúa sobre un cable con factor de seguridad 4. ¿A qué carga debe fallar, en kN? Escribe el número. | 100 | 25 × 4 = 100. |
| ☐ | Capciosa: un diseño tiene factor de seguridad 2 para una carga de 10 kN. Si la carga real resulta ser 20 kN, ¿cuánto vale ahora el factor de seguridad? Escribe el número. | 1 | La resistencia es 20 kN; con carga 20 kN el factor cae a 1: no queda margen. |
| ☐ | Una pieza falla a 80 kN y se usa con 20 kN. ¿Cuál es su factor de seguridad? _(reto depth)_ | 4 | Factor = carga de falla / carga de uso = 80/20 = 4. |
| ☐ | Un diseño tiene factor de seguridad 4. Si la carga real resulta el doble de la prevista, ¿cuál es el nuevo factor de seguridad? _(reto counterintuitive)_ | 2 | La resistencia no cambia y la carga se duplica, así que el factor se reduce a la mitad: 2. |

## Sección 2 · Ética y responsabilidad profesional
_Centro Espacial Kennedy, Florida · enero de 1986_

### Dilemas éticos y códigos · banco `et1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Un ingeniero descubre que su empresa ocultará un defecto que podría lastimar a los usuarios. Según los códigos de ética de ACM e IEEE, su prioridad es… | la seguridad y el bienestar del público | Los códigos profesionales ponen la seguridad, la salud y el bienestar públicos por encima de intereses privados. |
| ☐ | El utilitarismo evalúa una decisión por… | sus consecuencias: busca el mayor bienestar total | La deontología se centra en deberes y reglas; el utilitarismo, en resultados; la ética de la virtud, en el carácter. |
| ☐ | Un código deontológico es… | un conjunto de normas que una profesión se compromete a respetar | Define deberes hacia el público, los clientes y la propia profesión. |
| ☐ | Capciosa: «Si algo es legal, entonces es ético». Esto es… | falso: hay conductas legales que dañan y la ética puede exigir más que la ley | La ley es un mínimo; la ética profesional pregunta además si la decisión es justa y si causa daño evitable. |
| ☐ | Un sistema falla en 5 % de las operaciones. En 1000 operaciones independientes, ¿cuántas fallas se esperan en promedio? _(reto depth)_ | 50 | Valor esperado = 1000 × 5/100 = 50. |
| ☐ | Un sistema funcionó 4000 veces sin fallar. ¿Eso demuestra que su probabilidad de falla es exactamente 0? Escribe sí o no. _(reto counterintuitive)_ | No | Sin fallas observadas solo se acota la probabilidad; no se demuestra que sea cero. |

### Dilemas éticos y códigos · banco `et2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | ¿En qué año se desintegró el transbordador Challenger, 73 segundos después del despegue? Escribe el año. | 1986 | Ocurrió el 28 de enero de 1986 y murieron sus siete tripulantes. |
| ☐ | La comisión investigadora identificó como causa técnica directa… | la falla de un sello (junta tórica) del cohete de combustible sólido en clima frío | El anillo de goma perdió flexibilidad con el frío y dejó escapar gases calientes. El ingeniero Roger Boisjoly, de Morton Thiokol, había advertido por escrito sobre este riesgo en 1985. |
| ☐ | La noche anterior, ingenieros de Morton Thiokol recomendaron no lanzar con tanto frío, pero la gerencia revirtió la recomendación. ¿Qué lección ética destaca? | Las preocupaciones técnicas deben pesar más que la presión del calendario y de la imagen | La Comisión Rogers criticó el proceso de decisión y la comunicación del riesgo entre el contratista y la NASA. |
| ☐ | Capciosa: «Varios vuelos anteriores salieron bien pese a daños en las juntas, así que el diseño era seguro». ¿Qué falla? | Confunde «no pasó nada» con «poco probable» y normaliza señales de daño | La socióloga Diane Vaughan llamó a esto «normalización de la desviación»: se acepta el daño repetido porque no hubo catástrofe todavía. |
| ☐ | Un sistema falla en 4 % de las operaciones. En 1000 operaciones independientes, ¿cuántas fallas se esperan en promedio? _(reto depth)_ | 40 | Valor esperado = 1000 × 4/100 = 40. |
| ☐ | Un sistema funcionó 3000 veces sin fallar. ¿Eso demuestra que su probabilidad de falla es exactamente 0? Escribe sí o no. _(reto counterintuitive)_ | No | Sin fallas observadas solo se acota la probabilidad; no se demuestra que sea cero. |

### Responsabilidad y tecnología · banco `et3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | El Therac-25, una máquina de radioterapia controlada por software, causó al menos cuántos accidentes graves entre 1985 y 1987? Escribe el número. | 6 / seis | Se documentan seis accidentes con sobredosis de radiación: fallas de software (condiciones de carrera) y retiro de protecciones por hardware. |
| ☐ | Un modelo de IA para contratar discrimina sin que nadie lo haya programado así. La causa más probable es… | datos históricos con sesgos que el modelo aprendió | La toma de decisiones algorítmica y el sesgo son un eje de cursos como CS 182 de Stanford. |
| ☐ | Un ingeniero detecta una falla grave, no es escuchado dentro de su empresa y la informa a una autoridad externa. Esto se llama… | denuncia de irregularidades (whistleblowing) | Muchos códigos profesionales apoyan informar cuando hay riesgo grave para el público; la protección legal varía según el país. |
| ☐ | Capciosa: «Yo solo escribí el código; la responsabilidad es de quien lo usa». Según los códigos profesionales… | quien diseña también responde por prever usos y riesgos razonables | La responsabilidad es compartida: diseñar implica anticipar fallas y abusos previsibles. |
| ☐ | Un sistema falla en 3 % de las operaciones. En 1000 operaciones independientes, ¿cuántas fallas se esperan en promedio? _(reto depth)_ | 30 | Valor esperado = 1000 × 3/100 = 30. |
| ☐ | Un sistema funcionó 2000 veces sin fallar. ¿Eso demuestra que su probabilidad de falla es exactamente 0? Escribe sí o no. _(reto counterintuitive)_ | No | Sin fallas observadas solo se acota la probabilidad; no se demuestra que sea cero. |

### Práctica: ¿lanzar o no lanzar? · banco `real-lanzamiento`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Si cada vuelo tiene 1 % de probabilidad de falla catastrófica y se hacen 25 vuelos independientes, ¿cuál es la probabilidad aproximada, en %, de al menos una falla? Escribe el número entero. | 22 | 1 − 0,99²⁵ ≈ 0,222: cerca de 22 %. |
| ☐ | Una probabilidad de falla de 1 % por vuelo parece pequeña, pero en 100 vuelos independientes… | la probabilidad de al menos una falla es alta (≈ 63 %) | 1 − 0,99¹⁰⁰ ≈ 0,634. |
| ☐ | Antes de aprobar un lanzamiento, ¿qué evidencia debería exigir un ingeniero responsable? | Datos de pruebas en las condiciones reales de uso, incluidas las extremas | Sin datos con frío no se podía afirmar que el sello fuera seguro. |
| ☐ | Capciosa: si no hay pruebas de que un diseño sea seguro ni de que vaya a fallar, la decisión responsable es… | no asumir que es seguro: quien propone el riesgo debe demostrar seguridad | Según testimonios recogidos en la investigación, a los ingenieros se les pidió demostrar que el lanzamiento NO era seguro: se invirtió la carga de la prueba. |
| ☐ | Un sistema falla en 4 % de las operaciones. En 1000 operaciones independientes, ¿cuántas fallas se esperan en promedio? _(reto depth)_ | 40 | Valor esperado = 1000 × 4/100 = 40. |
| ☐ | Un sistema funcionó 3000 veces sin fallar. ¿Eso demuestra que su probabilidad de falla es exactamente 0? Escribe sí o no. _(reto counterintuitive)_ | No | Sin fallas observadas solo se acota la probabilidad; no se demuestra que sea cero. |

### Jefe final: Guardián de la Cuenta Atrás · banco `boss-etica`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | ¿En qué año ocurrió el accidente del Challenger? Escribe el año. | 1986 | 28 de enero de 1986. |
| ☐ | Si hay 2 % de falla por operación y haces 10 operaciones independientes, ¿cuál es aproximadamente la probabilidad, en %, de al menos una falla? Escribe el número entero. | 18 | 1 − 0,98¹⁰ ≈ 0,183. |
| ☐ | ¿En qué año actualizó la ACM su Código de Ética y Conducta Profesional por última vez en la versión citada en la unidad? Escribe el año. | 2018 | La ACM adoptó su código actualizado en 2018 (el anterior databa de 1992). |
| ☐ | ¿Qué ingeniero de Morton Thiokol advirtió por escrito en 1985 sobre las juntas del cohete? Escribe su apellido. | boisjoly | Roger Boisjoly escribió memorandos de advertencia en 1985. |
| ☐ | Capciosa: un sistema funcionó 1000 veces sin fallar. ¿Eso demuestra que su probabilidad de falla es exactamente 0? Escribe sí o no. | no | Mil éxitos solo acotan la probabilidad; una falla rara podría no haberse visto todavía. |
| ☐ | Un sistema falla en 3 % de las operaciones. En 1000 operaciones independientes, ¿cuántas fallas se esperan en promedio? _(reto depth)_ | 30 | Valor esperado = 1000 × 3/100 = 30. |
| ☐ | Un sistema funcionó 2000 veces sin fallar. ¿Eso demuestra que su probabilidad de falla es exactamente 0? Escribe sí o no. _(reto counterintuitive)_ | no | Sin fallas observadas solo se acota la probabilidad; no se demuestra que sea cero. |

## Sección 3 · Mercados, costos y precios
_Soho, Birmingham (Reino Unido) · 1776_

### Oferta, demanda y elasticidad · banco `me1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Si sube el precio de un bien normal y todo lo demás permanece igual, la cantidad demandada… | disminuye | Ley de la demanda: relación inversa entre precio y cantidad demandada, ceteris paribus. |
| ☐ | El precio de equilibrio es aquel en que… | la cantidad ofrecida es igual a la demandada | Si el precio es mayor hay excedente; si es menor, escasez; el mercado tiende al equilibrio. |
| ☐ | Demanda Qd = 100 − 2P y oferta Qs = 20 + 2P. ¿Cuál es el precio de equilibrio? Escribe el número. | 20 | 100 − 2P = 20 + 2P → 80 = 4P → P = 20 (y Q = 60). |
| ☐ | Capciosa: una tecnología reduce los costos de producir chips. Con demanda constante, el precio de equilibrio… | baja y la cantidad aumenta | La oferta se desplaza a la derecha: a cada precio se ofrece más. |
| ☐ | Qd = 37 − 2P y Qs = 10 + P. ¿Cuál es el precio de equilibrio? _(reto depth)_ | 9 | 37 − 2P = 10 + P → 3P = 27 → P = 9. |
| ☐ | La demanda de un bien es inelástica. Si el vendedor sube el precio, su ingreso total, ¿aumenta o disminuye? _(reto counterintuitive)_ | Aumenta | Con \|E\| < 1 la cantidad cae proporcionalmente menos de lo que sube el precio. |

### Oferta, demanda y elasticidad · banco `me2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | El precio sube de 10 a 11 (10 %) y la cantidad baja de 100 a 90 (10 %). ¿Cuánto vale el valor absoluto de la elasticidad precio de la demanda (cálculo simple)? Escribe el número. | 1 | Cambio % en cantidad / cambio % en precio = 10 / 10 = 1 (elasticidad unitaria). |
| ☐ | Si la demanda es inelástica (\|E\| < 1), subir el precio hace que el ingreso total… | aumente | La cantidad cae proporcionalmente menos de lo que sube el precio. |
| ☐ | Un costo fijo es aquel que… | no cambia con la cantidad producida en el corto plazo | La renta o una licencia son fijas; la materia prima por unidad es variable. |
| ☐ | Capciosa: un software tiene costo marginal casi cero por copia adicional. ¿Significa que debe regalarse siempre? | No: hay que recuperar costos fijos de desarrollo y mantenimiento | Con costo marginal bajo, el precio debe cubrir costos fijos de otras formas: licencias, suscripciones o publicidad. |
| ☐ | Qd = 40 − 2P y Qs = 10 + P. ¿Cuál es el precio de equilibrio? _(reto depth)_ | 10 | 40 − 2P = 10 + P → 3P = 30 → P = 10. |
| ☐ | La demanda de un bien es inelástica. Si el vendedor sube el precio, su ingreso total, ¿aumenta o disminuye? _(reto counterintuitive)_ | Aumenta | Con \|E\| < 1 la cantidad cae proporcionalmente menos de lo que sube el precio. |

### Estructuras de mercado · banco `me3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Un mercado con un solo vendedor y barreras de entrada es un… | monopolio | Con un solo oferente, este tiene poder para fijar el precio. |
| ☐ | Las economías de escala significan que… | el costo medio baja al producir más | Los costos fijos se reparten entre más unidades. |
| ☐ | Los efectos de red hacen que un producto sea más valioso cuando… | más personas lo usan | Teléfonos, redes sociales y estándares tienden a concentrar usuarios. |
| ☐ | Capciosa: ¿una empresa con la mayor cuota de mercado es siempre un monopolio? | No: puede tener competidores y no fijar el precio libremente | Un monopolio exige ser el único oferente (o tener poder dominante sin sustitutos cercanos). |
| ☐ | Qd = 25 − 2P y Qs = 10 + P. ¿Cuál es el precio de equilibrio? _(reto depth)_ | 5 | 25 − 2P = 10 + P → 3P = 15 → P = 5. |
| ☐ | La demanda de un bien es inelástica. Si el vendedor sube el precio, su ingreso total, ¿aumenta o disminuye? _(reto counterintuitive)_ | Aumenta | Con \|E\| < 1 la cantidad cae proporcionalmente menos de lo que sube el precio. |

### Práctica: cobrar por el ahorro · banco `real-precio`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Una mina gastaba £400 al año en carbón con una máquina Newcomen y £100 con una de Watt. Boulton y Watt cobraban un tercio del ahorro. ¿Cuántas libras pagaba la mina al año? Escribe el número. | 100 | Ahorro: 400 − 100 = 300; un tercio = 100. |
| ☐ | Cobrar según el ahorro que obtiene el cliente es un ejemplo de… | fijación de precios basada en el valor | El precio se liga al valor entregado, no solo al costo de producir. |
| ☐ | Con ese esquema, si el ahorro fuera de £600 al año, ¿cuánto cobrarían? Escribe el número. | 200 | Un tercio de 600 = 200. |
| ☐ | Capciosa: para que cobrar por el ahorro funcione, es indispensable… | poder medir de forma creíble el ahorro | Sin una medición confiable surgen disputas; por eso las máquinas llevaban un contador de emboladas. |
| ☐ | Qd = 25 − 2P y Qs = 10 + P. ¿Cuál es el precio de equilibrio? _(reto depth)_ | 5 | 25 − 2P = 10 + P → 3P = 15 → P = 5. |
| ☐ | La demanda de un bien es inelástica. Si el vendedor sube el precio, su ingreso total, ¿aumenta o disminuye? _(reto counterintuitive)_ | Aumenta | Con \|E\| < 1 la cantidad cae proporcionalmente menos de lo que sube el precio. |

### Jefe final: Coloso de la Demanda · banco `boss-mercados`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Qd = 80 − P y Qs = 2P − 10. ¿Cuál es el precio de equilibrio? Escribe el número. | 30 | 80 − P = 2P − 10 → 90 = 3P → P = 30. |
| ☐ | Con ese precio de equilibrio, ¿cuánto vale la cantidad intercambiada? Escribe el número. | 50 | Q = 80 − 30 = 50. |
| ☐ | ¿En qué año se publicó «La riqueza de las naciones», de Adam Smith? Escribe el año. | 1776 | Se publicó en 1776. |
| ☐ | Un costo fijo de 600 se reparte entre 30 unidades. ¿Cuánto vale el costo fijo medio por unidad? Escribe el número. | 20 | 600 / 30 = 20. |
| ☐ | Capciosa: el precio de un bien sube 5 % y la cantidad demandada baja 10 %. ¿La demanda es elástica o inelástica? Escribe una palabra. | elastica / elástica | \|E\| = 10 / 5 = 2 > 1: es elástica. |
| ☐ | Qd = 34 − 2P y Qs = 10 + P. ¿Cuál es el precio de equilibrio? _(reto depth)_ | 8 | 34 − 2P = 10 + P → 3P = 24 → P = 8. |
| ☐ | La demanda de un bien es inelástica. Si el vendedor sube el precio, su ingreso total, ¿aumenta o disminuye? _(reto counterintuitive)_ | aumenta | Con \|E\| < 1 la cantidad cae proporcionalmente menos de lo que sube el precio. |

## Sección 4 · Economía nacional y global
_Bretton Woods, New Hampshire (EE. UU.) · julio de 1944_

### PIB, crecimiento y medición · banco `ma1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | En el PIB por gasto, PIB = C + I + G + (X − M). La «G» es… | el gasto del gobierno en bienes y servicios | C consumo, I inversión, G gasto público, X exportaciones, M importaciones. |
| ☐ | Si C = 600, I = 150, G = 200, X = 120 y M = 100, ¿cuánto vale el PIB? Escribe el número. | 970 | 600 + 150 + 200 + (120 − 100) = 970. |
| ☐ | El PIB real se distingue del nominal porque el real… | descuenta el efecto de los cambios de precios | Con inflación el PIB nominal puede subir aunque la producción no aumente. |
| ☐ | Capciosa: ¿un PIB per cápita alto garantiza que todas las personas vivan bien? | No: el promedio oculta la desigualdad y no mide todo el bienestar | Se complementa con indicadores como el índice de desarrollo humano, el coeficiente de Gini o la calidad del empleo. |
| ☐ | Con C = 550, I = 100, G = 150, X = 63 y M = 50, ¿cuánto vale el PIB? _(reto depth)_ | 813 | 550 + 100 + 150 + (63 − 50) = 813. |
| ☐ | El salario sube 5 % y los precios también 5 %. El poder adquisitivo, ¿sube, baja o queda igual? _(reto counterintuitive)_ | Igual | Salario y precios crecen en la misma proporción, así que la relación entre ambos no cambia. |

### PIB, crecimiento y medición · banco `ma2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Si el índice de precios pasa de 100 a 108 en un año, ¿cuál es la inflación anual en %? Escribe el número. | 8 | (108 − 100) / 100 = 8 %. |
| ☐ | Una persona gana 5 % más de salario, pero los precios suben 8 %. Su poder adquisitivo… | disminuye aproximadamente 2,8 % | 1,05 / 1,08 ≈ 0,972. Sumar o restar porcentajes directamente solo es una aproximación. |
| ☐ | Cuando un banco central sube la tasa de interés de referencia, normalmente busca… | enfriar la demanda para frenar la inflación | Créditos más caros reducen consumo e inversión; en México lo hace el Banco de México, autónomo desde 1994. |
| ☐ | Capciosa: una tasa de interés nominal de 10 % con inflación de 10 % implica una tasa real de… | 0 % | Tasa real exacta: 1,10 / 1,10 − 1 = 0. |
| ☐ | Con C = 600, I = 100, G = 150, X = 64 y M = 50, ¿cuánto vale el PIB? _(reto depth)_ | 864 | 600 + 100 + 150 + (64 − 50) = 864. |
| ☐ | El salario sube 6 % y los precios también 6 %. El poder adquisitivo, ¿sube, baja o queda igual? _(reto counterintuitive)_ | Igual | Salario y precios crecen en la misma proporción, así que la relación entre ambos no cambia. |

### Inflación, comercio y empleo · banco `ma3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | La ventaja comparativa (Ricardo, 1817) dice que dos países ganan comerciando cuando cada uno… | se especializa en lo que produce con menor costo de oportunidad | Aun si un país es mejor en todo, comerciar puede beneficiar a ambos. |
| ☐ | Si el peso mexicano se deprecia frente al dólar, las importaciones en dólares… | se vuelven más caras en pesos | Se necesitan más pesos por cada dólar. |
| ☐ | El T-MEC, que sustituyó al TLCAN, entró en vigor en… | 2020 | Entró en vigor el 1 de julio de 2020; el TLCAN lo había hecho en 1994. |
| ☐ | Capciosa: ¿una baja tasa de desempleo implica buenos empleos para todos? | No: puede haber informalidad, bajos salarios o subempleo | La calidad del empleo (formalidad, salario, seguridad social) es otra dimensión. |
| ☐ | Con C = 650, I = 100, G = 150, X = 65 y M = 50, ¿cuánto vale el PIB? _(reto depth)_ | 915 | 650 + 100 + 150 + (65 − 50) = 915. |
| ☐ | El salario sube 7 % y los precios también 7 %. El poder adquisitivo, ¿sube, baja o queda igual? _(reto counterintuitive)_ | Igual | Salario y precios crecen en la misma proporción, así que la relación entre ambos no cambia. |

### Práctica: salario real e inflación · banco `real-inflacion`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Un servicio cuesta 100 hoy. Con 10 % de inflación anual, ¿cuánto costará dentro de 1 año? Escribe el número. | 110 | 100 × 1,10 = 110. |
| ☐ | Con 10 % de inflación anual constante, ¿cuánto costará ese servicio dentro de 2 años? Escribe el número. | 121 | 100 × 1,10² = 121 (no 120: el segundo año el 10 % se aplica sobre 110). |
| ☐ | Tu salario sube 10 % y la inflación es 10 %. Tu poder adquisitivo… | queda igual | Salario y precios crecen en la misma proporción. |
| ☐ | Capciosa: la inflación baja de 8 % a 4 %. ¿Los precios bajaron? | No: siguen subiendo, pero más lento | Menor inflación (desinflación) no es deflación: el nivel de precios sigue aumentando. |
| ☐ | Con C = 600, I = 100, G = 150, X = 64 y M = 50, ¿cuánto vale el PIB? _(reto depth)_ | 864 | 600 + 100 + 150 + (64 − 50) = 864. |
| ☐ | El salario sube 6 % y los precios también 6 %. El poder adquisitivo, ¿sube, baja o queda igual? _(reto counterintuitive)_ | Igual | Salario y precios crecen en la misma proporción, así que la relación entre ambos no cambia. |

### Jefe final: Titán del Patrón Oro · banco `boss-macro`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Con C = 500, I = 100, G = 150, X = 80 y M = 90, ¿cuánto vale el PIB? Escribe el número. | 740 | 500 + 100 + 150 + (80 − 90) = 740. |
| ☐ | El índice de precios pasa de 100 a 112. ¿Cuál es la inflación, en %? Escribe el número. | 12 | (112 − 100) / 100 = 12 %. |
| ☐ | ¿En qué año adquirió el Banco de México su autonomía constitucional? Escribe el año. | 1994 | La autonomía entró en vigor en 1994. |
| ☐ | ¿En qué año se celebró la conferencia de Bretton Woods? Escribe el año. | 1944 | Del 1 al 22 de julio de 1944. |
| ☐ | Capciosa: la inflación es 3 % y la economía crece 3 % real. Si el PIB nominal fue 1000, ¿cuánto vale el del año siguiente, redondeado al entero más cercano (1000 × 1,03 × 1,03)? Escribe el número. | 1061 | El nominal crece por producción e inflación a la vez: 1,03² = 1,0609, es decir ≈ 6,09 %. |
| ☐ | Con C = 550, I = 100, G = 150, X = 63 y M = 50, ¿cuánto vale el PIB? _(reto depth)_ | 813 | 550 + 100 + 150 + (63 − 50) = 813. |
| ☐ | El salario sube 5 % y los precios también 5 %. El poder adquisitivo, ¿sube, baja o queda igual? _(reto counterintuitive)_ | igual | Salario y precios crecen en la misma proporción, así que la relación entre ambos no cambia. |

## Sección 5 · Ingeniería económica
_Pisa, Italia · 1202_

### Valor del dinero en el tiempo · banco `ie1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Recibir $1,000 hoy suele ser mejor que recibirlos dentro de un año porque… | puedes invertirlos y ganar interés, y la inflación erosiona su valor | Es el valor del dinero en el tiempo, base de la ingeniería económica. |
| ☐ | Inviertes 1,000 al 10 % anual con interés compuesto. ¿Cuánto tendrás al cabo de 2 años? Escribe el número. | 1210 | 1,000 × 1,1² = 1,210. |
| ☐ | Con interés simple de 10 % anual sobre 1,000, ¿cuánto tendrás después de 2 años? Escribe el número. | 1200 | Interés simple: 1,000 + 2 × 100 = 1,200. |
| ☐ | Capciosa: ¿un 10 % mensual compuesto equivale a 120 % anual? | No: equivale a más de 213 % anual | 1,1¹² ≈ 3,138: el rendimiento efectivo anual es ≈ 213,8 %. |
| ☐ | Inviertes 1000 al 10 % anual compuesto durante 2 años. ¿Cuánto tendrás? _(reto depth)_ | 1210.0000000000002 | 1000 × 1,10² = 1210.0000000000002. |
| ☐ | Si puedes invertir al 8 % anual, ¿qué conviene más: recibir 1000 hoy o 1050 dentro de un año? Escribe hoy o un año. _(reto counterintuitive)_ | Hoy | El valor presente de 1050 al 8 % es menor que 1000. |

### Valor del dinero en el tiempo · banco `ie2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | ¿Cuál es el valor presente de 1,100 que recibirás dentro de 1 año si la tasa es 10 %? Escribe el número. | 1000 | 1,100 / 1,1 = 1,000. |
| ☐ | ¿Cuál es el valor presente de 1,210 recibidos dentro de 2 años con tasa de 10 %? Escribe el número. | 1000 | 1,210 / 1,1² = 1,000. |
| ☐ | La regla del 72 estima que a una tasa de 6 % anual el dinero se duplica en… | 12 años | 72 / 6 = 12 (aproximación; el valor exacto es ≈ 11,9). |
| ☐ | Capciosa: una tasa nominal anual de 12 % capitalizada mensualmente es… | mayor que 12 % efectiva anual | (1 + 0,12/12)¹² ≈ 1,1268: efectiva de ≈ 12,68 %. |
| ☐ | Inviertes 1000 al 20 % anual compuesto durante 2 años. ¿Cuánto tendrás? _(reto depth)_ | 1440 | 1000 × 1,20² = 1440. |
| ☐ | Si puedes invertir al 9 % anual, ¿qué conviene más: recibir 1000 hoy o 1050 dentro de un año? Escribe hoy o un año. _(reto counterintuitive)_ | Hoy | El valor presente de 1050 al 9 % es menor que 1000. |

### Evaluar proyectos: VPN y TIR · banco `ie3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Una regla común para aceptar un proyecto es que su valor presente neto (VPN) sea… | mayor que cero | VPN > 0 significa que el proyecto rinde más que la tasa mínima exigida. |
| ☐ | Inviertes 2,100 hoy y recibes 1,100 en el año 1 y 1,210 en el año 2. Con tasa de 10 %, ¿cuánto vale el VPN? Escribe el número (puede ser negativo). | -100 | Valor presente de los ingresos = 1,000 + 1,000 = 2,000; VPN = 2,000 − 2,100 = −100. |
| ☐ | La tasa interna de retorno (TIR) es la tasa que hace que… | el VPN sea cero | Si la TIR supera la tasa mínima aceptable, el proyecto suele ser atractivo. |
| ☐ | Capciosa: dos proyectos mutuamente excluyentes; A tiene mayor TIR y B mayor VPN. Para maximizar valor, con la misma tasa de descuento, suele elegirse… | el de mayor VPN, revisando la escala de la inversión | La TIR ignora la escala; el VPN mide cuánto valor se crea en unidades monetarias. |
| ☐ | Inviertes 1000 al 30 % anual compuesto durante 2 años. ¿Cuánto tendrás? _(reto depth)_ | 1690.0000000000002 | 1000 × 1,30² = 1690.0000000000002. |
| ☐ | Si puedes invertir al 10 % anual, ¿qué conviene más: recibir 1000 hoy o 1050 dentro de un año? Escribe hoy o un año. _(reto counterintuitive)_ | Hoy | El valor presente de 1050 al 10 % es menor que 1000. |

### Práctica: el costo de un préstamo · banco `real-prestamo`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Pides un préstamo de 10,000 al 10 % anual compuesto, pagadero en un solo pago a los 2 años. ¿Cuánto pagarás? Escribe el número. | 12100 | 10,000 × 1,1² = 12,100. |
| ☐ | A igual tasa, ¿qué forma de pago acumula MENOS interés total? | Pagar parte del capital en cada periodo | El interés se calcula sobre el saldo; reducirlo antes reduce el interés. |
| ☐ | Compras una laptop de 12,000 en 12 mensualidades de 1,100. ¿Cuánto pagas en total? Escribe el número. | 13200 | 12 × 1,100 = 13,200: el costo financiero es 1,200. |
| ☐ | Capciosa: «sin intereses a 12 meses» significa… | que el costo financiero puede estar incluido en el precio o en comisiones | Siempre hay un costo del dinero; compara el precio total con el de contado. |
| ☐ | Inviertes 1000 al 10 % anual compuesto durante 2 años. ¿Cuánto tendrás? _(reto depth)_ | 1210.0000000000002 | 1000 × 1,10² = 1210.0000000000002. |
| ☐ | Si puedes invertir al 8 % anual, ¿qué conviene más: recibir 1000 hoy o 1050 dentro de un año? Escribe hoy o un año. _(reto counterintuitive)_ | Hoy | El valor presente de 1050 al 8 % es menor que 1000. |

### Jefe final: Hidra del Interés Compuesto · banco `boss-ingeco`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Inviertes 1,000 al 20 % anual compuesto durante 2 años. ¿Cuánto tendrás? Escribe el número. | 1440 | 1,000 × 1,2² = 1,440. |
| ☐ | ¿Cuál es el valor presente de 1,331 recibidos dentro de 3 años con tasa de 10 %? Escribe el número. | 1000 | 1,331 / 1,1³ = 1,000. |
| ☐ | Con la regla del 72, ¿en cuántos años se duplica el dinero a 9 % anual? Escribe el número. | 8 | 72 / 9 = 8. |
| ☐ | Inviertes 1,000 y recibes 1,100 dentro de 1 año. Con tasa de 10 %, ¿cuánto vale el VPN? Escribe el número. | 0 | 1,100 / 1,1 − 1,000 = 0. |
| ☐ | Capciosa: ¿5 % mensual compuesto es mayor o menor que 60 % efectivo anual? Escribe «mayor» o «menor». | mayor | 1,05¹² ≈ 1,796: ≈ 79,6 %, mayor que 60 %. |
| ☐ | Inviertes 1000 al 30 % anual compuesto durante 2 años. ¿Cuánto tendrás? _(reto depth)_ | 16900000000000002 | 1000 × 1,30² = 1690.0000000000002. |
| ☐ | Si puedes invertir al 10 % anual, ¿qué conviene más: recibir 1000 hoy o 1050 dentro de un año? Escribe hoy o un año. _(reto counterintuitive)_ | hoy | El valor presente de 1050 al 10 % es menor que 1000. |

## Sección 6 · Contabilidad y finanzas de la empresa
_Venecia, Italia · 1494_

### Partida doble y balance · banco `co1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | La ecuación contable básica es… | Activo = Pasivo + Capital | Lo que la empresa tiene (activos) se financia con deudas (pasivos) o con aportaciones y utilidades de los dueños (capital). |
| ☐ | Una empresa tiene activos por 800 y pasivos por 500. ¿Cuánto vale su capital? Escribe el número. | 300 | Capital = 800 − 500 = 300. |
| ☐ | En la partida doble, cada operación… | se registra con al menos un cargo y un abono por igual importe | Luca Pacioli describió el método en su Summa de 1494; ya lo usaban mercaderes italianos. |
| ☐ | Capciosa: el efectivo en caja es un… | activo | Es un recurso que la empresa posee. Un préstamo recibido aumenta el efectivo, pero también aumenta un pasivo. |
| ☐ | Costos fijos de 6000, precio de 60 y costo variable de 20. ¿Cuál es el punto de equilibrio en unidades? _(reto depth)_ | 150 | 6000 / (60 − 20) = 150. |
| ☐ | Una empresa vendió a crédito y todavía no cobra. ¿Puede tener utilidad contable positiva y efectivo cero por esa venta? Escribe sí o no. _(reto counterintuitive)_ | Sí | La utilidad contable registra la venta al realizarse; el efectivo entra cuando se cobra. |

### Partida doble y balance · banco `co2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Ingresos de 5,000 y costos y gastos de 3,800. ¿Cuánto es la utilidad? Escribe el número. | 1200 | 5,000 − 3,800 = 1,200. |
| ☐ | El estado de resultados muestra… | ingresos, costos y gastos de un periodo, y la utilidad | El balance es una foto en una fecha; el estado de resultados cubre un periodo. |
| ☐ | La utilidad de un periodo, una vez retenida, aumenta el… | capital contable | Las utilidades retenidas forman parte del capital. |
| ☐ | Capciosa: una empresa puede tener utilidad contable y quedarse sin efectivo. Esto ocurre, por ejemplo, cuando… | vende a crédito y todavía no cobra | Utilidad y flujo de efectivo no son lo mismo; muchas empresas rentables quiebran por falta de liquidez. |
| ☐ | Costos fijos de 6000, precio de 40 y costo variable de 20. ¿Cuál es el punto de equilibrio en unidades? _(reto depth)_ | 300 | 6000 / (40 − 20) = 300. |
| ☐ | Una empresa vendió a crédito y todavía no cobra. ¿Puede tener utilidad contable positiva y efectivo cero por esa venta? Escribe sí o no. _(reto counterintuitive)_ | Sí | La utilidad contable registra la venta al realizarse; el efectivo entra cuando se cobra. |

### Costos, equilibrio y depreciación · banco `co3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Costos fijos de 6,000 al mes; precio de 50; costo variable de 20 por unidad. ¿Cuántas unidades hay que vender para no ganar ni perder? Escribe el número. | 200 | 6,000 / (50 − 20) = 200. |
| ☐ | Con los mismos datos, si vendes 300 unidades, ¿cuánta utilidad mensual obtienes? Escribe el número. | 3000 | 300 × 30 = 9,000 de margen; 9,000 − 6,000 = 3,000. |
| ☐ | La depreciación en línea recta de un equipo de 10,000 con vida útil de 5 años y valor de rescate 0 es… | 2,000 por año | 10,000 / 5 = 2,000 por año. |
| ☐ | Capciosa: la depreciación es… | una distribución contable del costo; no es un pago en efectivo del periodo | El efectivo se gastó al comprar el equipo; la depreciación reparte ese costo en los años de uso. |
| ☐ | Costos fijos de 6000, precio de 50 y costo variable de 20. ¿Cuál es el punto de equilibrio en unidades? _(reto depth)_ | 200 | 6000 / (50 − 20) = 200. |
| ☐ | Una empresa vendió a crédito y todavía no cobra. ¿Puede tener utilidad contable positiva y efectivo cero por esa venta? Escribe sí o no. _(reto counterintuitive)_ | Sí | La utilidad contable registra la venta al realizarse; el efectivo entra cuando se cobra. |

### Práctica: el balance de una startup · banco `real-balance`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Una startup tiene caja de 500, equipo de 700 y deudas de 400. ¿Cuánto vale su capital? Escribe el número. | 800 | Activos 1,200 − pasivos 400 = 800. |
| ☐ | Si paga 100 de la deuda con su caja, ¿cuánto suman sus activos totales? Escribe el número. | 1100 | 1,200 − 100 = 1,100. |
| ☐ | Tras ese pago, el capital… | no cambia | Activo y pasivo bajan 100 cada uno; la diferencia sigue siendo 800. |
| ☐ | Capciosa: comprar un equipo de 300 con efectivo… | cambia la composición de los activos, pero no su total | Baja la caja 300 y sube el equipo 300. |
| ☐ | Costos fijos de 6000, precio de 60 y costo variable de 20. ¿Cuál es el punto de equilibrio en unidades? _(reto depth)_ | 150 | 6000 / (60 − 20) = 150. |
| ☐ | Una empresa vendió a crédito y todavía no cobra. ¿Puede tener utilidad contable positiva y efectivo cero por esa venta? Escribe sí o no. _(reto counterintuitive)_ | Sí | La utilidad contable registra la venta al realizarse; el efectivo entra cuando se cobra. |

### Jefe final: Gran Libro Mayor · banco `boss-contabilidad`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Una empresa tiene activo de 1,200 y capital de 700. ¿Cuánto es su pasivo? Escribe el número. | 500 | 1,200 − 700 = 500. |
| ☐ | Costos fijos de 9,000; precio de 80; costo variable de 35. ¿Cuál es el punto de equilibrio en unidades? Escribe el número. | 200 | 9,000 / 45 = 200. |
| ☐ | ¿En qué año publicó Luca Pacioli su Summa? Escribe el año. | 1494 | Se imprimió en Venecia en 1494. |
| ☐ | Un equipo de 12,000 con vida útil de 4 años y valor de rescate 0. ¿Cuánto es la depreciación anual en línea recta? Escribe el número. | 3000 | 12,000 / 4 = 3,000. |
| ☐ | Capciosa: ventas de 10,000 a crédito, de las cuales cobras 4,000 en el mes, y pagas 3,000 de costos. ¿Cuál es el flujo de efectivo del mes? Escribe el número. | 1000 | Efectivo: 4,000 − 3,000 = 1,000 (la utilidad contable sería 7,000). |
| ☐ | Costos fijos de 6000, precio de 40 y costo variable de 20. ¿Cuál es el punto de equilibrio en unidades? _(reto depth)_ | 300 | 6000 / (40 − 20) = 300. |
| ☐ | Una empresa vendió a crédito y todavía no cobra. ¿Puede tener utilidad contable positiva y efectivo cero por esa venta? Escribe sí o no. _(reto counterintuitive)_ | sí | La utilidad contable registra la venta al realizarse; el efectivo entra cuando se cobra. |

## Sección 7 · Producción, calidad y proyectos
_Highland Park, Míchigan (EE. UU.) · 1913_

### Productividad y cuellos de botella · banco `pc1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | La productividad se define como… | la relación entre lo producido y los recursos empleados | Por ejemplo, unidades por hora-persona. |
| ☐ | Una línea de tres etapas procesa 30, 20 y 25 piezas por hora. ¿Cuántas piezas por hora produce el sistema? Escribe el número. | 20 | Lo fija el cuello de botella: la etapa más lenta (20). |
| ☐ | La línea de montaje móvil de Ford (1913) redujo el montaje del chasis del Modelo T de unas 12 horas a… | menos de 2 horas | Reorganizar el proceso hizo que el trabajo llegara al obrero, no al revés. |
| ☐ | Capciosa: acelerar una etapa que NO es el cuello de botella… | casi no aumenta la producción total del sistema | La capacidad del sistema la fija la etapa más lenta. |
| ☐ | Tres etapas procesan 35, 25 y 45 piezas por hora. ¿Cuántas piezas por hora produce el sistema? _(reto depth)_ | 25 | Lo fija la etapa más lenta: 25. |
| ☐ | Aceleras 50 % una etapa que no es el cuello de botella. ¿Cambia la producción del sistema? Escribe sí o no. _(reto counterintuitive)_ | No | La producción está limitada por la etapa más lenta, que no cambió. |

### Productividad y cuellos de botella · banco `pc2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | En una distribución normal, ¿qué porcentaje de los datos cae aproximadamente dentro de ±3 desviaciones estándar? | 99,7 % | Regla 68–95–99,7. Las cartas de control de Shewhart (1924) usan límites de 3σ. |
| ☐ | El ciclo PDCA de la mejora continua (Shewhart–Deming) significa… | Planear, Hacer, Verificar, Actuar | Es un ciclo que se repite para mejorar un proceso. |
| ☐ | El principio de Pareto dice que alrededor del 80 % de los efectos proviene del ___ % de las causas. Escribe el número. | 20 | La regla 80/20 ayuda a priorizar los defectos que más pesan. |
| ☐ | Capciosa: un proceso produce piezas dentro de especificación, pero sus mediciones derivan hacia el límite. Conviene… | investigar y corregir la tendencia antes de que produzca defectos | El control estadístico busca detectar a tiempo las variaciones asignables. |
| ☐ | Tres etapas procesan 30, 20 y 40 piezas por hora. ¿Cuántas piezas por hora produce el sistema? _(reto depth)_ | 20 | Lo fija la etapa más lenta: 20. |
| ☐ | Aceleras 50 % una etapa que no es el cuello de botella. ¿Cambia la producción del sistema? Escribe sí o no. _(reto counterintuitive)_ | No | La producción está limitada por la etapa más lenta, que no cambió. |

### Gestión de proyectos · banco `pc3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | La triple restricción de un proyecto relaciona… | alcance, tiempo y costo | Cambiar uno afecta a los otros (y a la calidad). |
| ☐ | Tareas: A (3 días), B (2 días, tras A), C (4 días, tras A) y D (1 día, tras B y C). ¿Cuántos días dura el proyecto como mínimo? Escribe el número. | 8 | Ruta crítica A → C → D: 3 + 4 + 1 = 8 (la ruta A → B → D dura 6). |
| ☐ | La holgura de una tarea es… | el tiempo que puede retrasarse sin retrasar el proyecto | Las tareas de la ruta crítica tienen holgura cero. |
| ☐ | Capciosa: agregar más personas a un proyecto de software atrasado… | puede retrasarlo aún más por costos de coordinación y capacitación | Es la tesis de Brooks (1975, «El mes-hombre mítico»). |
| ☐ | Tres etapas procesan 25, 15 y 35 piezas por hora. ¿Cuántas piezas por hora produce el sistema? _(reto depth)_ | 15 | Lo fija la etapa más lenta: 15. |
| ☐ | Aceleras 50 % una etapa que no es el cuello de botella. ¿Cambia la producción del sistema? Escribe sí o no. _(reto counterintuitive)_ | No | La producción está limitada por la etapa más lenta, que no cambió. |

### Práctica: la línea y la ley de Little · banco `real-ruta`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Una fábrica arma 1,200 autos en un turno de 8 horas. ¿Cuántos por hora, en promedio? Escribe el número. | 150 | 1,200 / 8 = 150. |
| ☐ | Si cada auto pasa 3 minutos en el cuello de botella, ¿cuántos autos por hora, como máximo, puede salir? Escribe el número. | 20 | 60 / 3 = 20. |
| ☐ | Ley de Little: L = λ × W. Llegan 10 piezas por hora y cada una pasa 3 horas en el sistema. ¿Cuántas piezas hay en promedio dentro? Escribe el número. | 30 | L = 10 × 3 = 30. |
| ☐ | Capciosa: si reduces a la mitad el inventario en proceso sin cambiar la tasa de llegada, el tiempo promedio en el sistema… | se reduce a la mitad | Con λ constante, W es proporcional a L. |
| ☐ | Tres etapas procesan 30, 20 y 40 piezas por hora. ¿Cuántas piezas por hora produce el sistema? _(reto depth)_ | 20 | Lo fija la etapa más lenta: 20. |
| ☐ | Aceleras 50 % una etapa que no es el cuello de botella. ¿Cambia la producción del sistema? Escribe sí o no. _(reto counterintuitive)_ | No | La producción está limitada por la etapa más lenta, que no cambió. |

### Jefe final: Autómata de la Línea · banco `boss-produccion`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Tres etapas procesan 40, 15 y 30 piezas por hora. ¿Cuántas produce el sistema por hora? Escribe el número. | 15 | Manda el cuello de botella. |
| ☐ | ¿En qué año se introdujo la línea móvil de chasis de Ford en Highland Park? Escribe el año. | 1913 | Fue en 1913. |
| ☐ | Ley de Little: llegan 8 piezas por hora y hay 40 en el sistema. ¿Cuántas horas pasa cada una, en promedio? Escribe el número. | 5 | W = L / λ = 40 / 8 = 5. |
| ☐ | Un proyecto tiene las rutas A(2)→B(5)→D(1) y A(2)→C(3)→D(1). ¿Cuántos días dura como mínimo? Escribe el número. | 8 | La ruta crítica es A → B → D: 2 + 5 + 1 = 8. |
| ☐ | Capciosa: la ruta crítica dura 8 días y otra ruta paralela, 7. Si acortas la crítica en 2 días, ¿cuánto dura ahora el proyecto? Escribe el número. | 7 | La crítica baja a 6, pero la paralela dura 7: ahora es ella la que manda. |
| ☐ | Tres etapas procesan 35, 25 y 45 piezas por hora. ¿Cuántas piezas por hora produce el sistema? _(reto depth)_ | 25 | Lo fija la etapa más lenta: 25. |
| ☐ | Aceleras 50 % una etapa que no es el cuello de botella. ¿Cambia la producción del sistema? Escribe sí o no. _(reto counterintuitive)_ | no | La producción está limitada por la etapa más lenta, que no cambió. |

## Sección 8 · Sostenibilidad e impacto social
_Londres, Reino Unido · 1858_

### Desarrollo sostenible · banco `sx1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | El informe Brundtland (1987) define el desarrollo sostenible como el que… | satisface las necesidades presentes sin comprometer las de generaciones futuras | Se publicó como «Nuestro futuro común» por la Comisión Mundial sobre Medio Ambiente y Desarrollo. |
| ☐ | ¿Cuántos Objetivos de Desarrollo Sostenible (ODS) adoptó la ONU en 2015? Escribe el número. | 17 | La Agenda 2030 tiene 17 objetivos. |
| ☐ | Los tres pilares clásicos de la sostenibilidad son… | económico, social y ambiental | Un proyecto sostenible equilibra los tres. |
| ☐ | Capciosa: ¿un producto «digital» no tiene impacto ambiental? | Sí lo tiene: consume energía, equipos y materiales en centros de datos y dispositivos | La computación depende de infraestructura física y electricidad. |
| ☐ | Un equipo de 300 W funciona 10 horas. ¿Cuántos kWh consume? _(reto depth)_ | 3 | 0.3 kW × 10 h = 3 kWh. |
| ☐ | Un equipo reduce su consumo 50 % pero se usa 4 veces más. ¿Cuántas veces el consumo total original queda? _(reto counterintuitive)_ | 2 | Efecto rebote: 0,5 × 4 = 2 veces el consumo original. |

### Desarrollo sostenible · banco `sx2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Un servidor de 500 W funciona 24 h seguidas. ¿Cuántos kWh consume? Escribe el número. | 12 | 0,5 kW × 24 h = 12 kWh. |
| ☐ | Una externalidad negativa es… | un costo que recae sobre terceros y no se refleja en el precio | Contaminar sin pagar el daño es el ejemplo clásico; Pigou la estudió en 1920. |
| ☐ | El análisis de ciclo de vida evalúa el impacto de un producto… | desde la extracción de materias primas hasta su disposición final | Incluye fabricación, transporte, uso y fin de vida. |
| ☐ | Capciosa: un auto eléctrico tiene emisiones nulas. | No necesariamente: depende de cómo se genera la electricidad y de fabricar la batería | Hay que mirar el ciclo de vida, no solo el tubo de escape. |
| ☐ | Un equipo de 200 W funciona 10 horas. ¿Cuántos kWh consume? _(reto depth)_ | 2 | 0.2 kW × 10 h = 2 kWh. |
| ☐ | Un equipo reduce su consumo 50 % pero se usa 4 veces más. ¿Cuántas veces el consumo total original queda? _(reto counterintuitive)_ | 2 | Efecto rebote: 0,5 × 4 = 2 veces el consumo original. |

### Ingeniería, salud y sociedad · banco `sx3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | La red de drenaje que construyó Bazalgette en Londres mejoró principalmente… | la salud pública, al alejar las aguas negras del Támesis | Tras el «Gran Hedor» de 1858 se construyeron cientos de kilómetros de colectores interceptores. |
| ☐ | John Snow mostró en 1854 que el cólera en el barrio de Soho se asociaba con… | una bomba de agua contaminada | Su mapa de casos fue un hito de la epidemiología y del uso de datos. |
| ☐ | Un diseño con «accesibilidad» busca que… | pueda usarlo la mayor cantidad posible de personas, incluidas las que tienen discapacidades | Es un requisito social y, en muchos países, legal. |
| ☐ | Capciosa: «La brecha digital se cierra con solo ofrecer una app». ¿Qué falta? | Acceso a dispositivos y conectividad, habilidades y contenido relevante | Un diseño inclusivo considera la infraestructura y las capacidades de las personas. |
| ☐ | Un equipo de 500 W funciona 10 horas. ¿Cuántos kWh consume? _(reto depth)_ | 5 | 0.5 kW × 10 h = 5 kWh. |
| ☐ | Un equipo reduce su consumo 50 % pero se usa 4 veces más. ¿Cuántas veces el consumo total original queda? _(reto counterintuitive)_ | 2 | Efecto rebote: 0,5 × 4 = 2 veces el consumo original. |

### Práctica: la huella de un servidor · banco `real-huella`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Un servidor de 500 W funciona todo un año (365 días × 24 h). ¿Cuántos kWh consume? Escribe el número. | 4380 | 0,5 kW × 8,760 h = 4,380 kWh. |
| ☐ | Si cada kWh genera 0,5 kg de CO₂, ¿cuántos kg de CO₂ emite ese servidor en el año? Escribe el número. | 2190 | 4,380 × 0,5 = 2,190 kg. |
| ☐ | Si duplicas la eficiencia energética (la misma tarea con la mitad de energía), las emisiones del servidor… | se reducen a la mitad (con la misma electricidad) | Emisiones = energía × factor de emisión. |
| ☐ | Capciosa: pasar el servidor a energía 100 % renovable… | reduce mucho las emisiones de operación, pero no elimina el impacto de fabricarlo | Quedan impactos de fabricación, materiales y desecho. |
| ☐ | Un equipo de 300 W funciona 10 horas. ¿Cuántos kWh consume? _(reto depth)_ | 3 | 0.3 kW × 10 h = 3 kWh. |
| ☐ | Un equipo reduce su consumo 50 % pero se usa 4 veces más. ¿Cuántas veces el consumo total original queda? _(reto counterintuitive)_ | 2 | Efecto rebote: 0,5 × 4 = 2 veces el consumo original. |

### Jefe final: Leviatán del Támesis · banco `boss-sostenible`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | ¿Cuántos ODS adoptó la ONU en 2015? Escribe el número. | 17 | Son 17 objetivos. |
| ☐ | Un equipo de 200 W funciona 10 h. ¿Cuántos kWh consume? Escribe el número. | 2 | 0,2 kW × 10 h = 2 kWh. |
| ☐ | Consumes 1,000 kWh y el factor de emisión es 0,4 kg de CO₂ por kWh. ¿Cuántos kg de CO₂ son? Escribe el número. | 400 | 1,000 × 0,4 = 400. |
| ☐ | ¿En qué año ocurrió el «Gran Hedor» del Támesis en Londres? Escribe el año. | 1858 | Fue en el verano de 1858. |
| ☐ | Capciosa (efecto rebote): un equipo reduce su consumo 50 % pero se usa 3 veces más. ¿En qué porcentaje cambia el consumo total respecto al original (positivo si sube)? Escribe el número. | 50 | 0,5 × 3 = 1,5 veces el original: sube 50 %. |
| ☐ | Un equipo de 300 W funciona 10 horas. ¿Cuántos kWh consume? _(reto depth)_ | 3 | 0.3 kW × 10 h = 3 kWh. |
| ☐ | Un equipo reduce su consumo 50 % pero se usa 4 veces más. ¿Cuántas veces el consumo total original queda? _(reto counterintuitive)_ | 2 | Efecto rebote: 0,5 × 4 = 2 veces el consumo original. |

## Sección 9 · Innovación, propiedad intelectual y emprendimiento
_Palo Alto, California (EE. UU.) · 1939–1965_

### Innovación, tecnología y trabajo · banco `ino1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Invención e innovación se distinguen porque la innovación… | llega a usarse y a generar valor en la sociedad o el mercado | Muchas invenciones no se difunden; la innovación exige adopción. |
| ☐ | Schumpeter llamó «destrucción creativa» al proceso por el que… | nuevas tecnologías y empresas desplazan a las antiguas | Lo expuso en «Capitalismo, socialismo y democracia» (1942). |
| ☐ | La automatización suele… | cambiar tareas y empleos: elimina unos y crea otros, con costos de transición desiguales | La historia muestra efectos complejos; la capacitación y las políticas públicas importan. |
| ☐ | Capciosa: «Si una tecnología es superior, ganará el mercado». Esto… | no siempre ocurre: pesan los efectos de red, los costos de cambio y el contexto | Hay estándares dominantes que no eran técnicamente los mejores. |
| ☐ | Si algo se duplica cada 2 años, ¿cuántas veces su valor original tendrá después de 8 años? _(reto depth)_ | 16 | 4 duplicaciones: 2^4 = 16. |
| ☐ | Una app tiene 300000 usuarios y solo el 2 % paga 5 dólares al mes. ¿Cuál es su ingreso mensual en dólares? _(reto counterintuitive)_ | 30000 | 300000 × 0,02 × 5 = 30000. Usuarios no equivale a ingresos. |

### Innovación, tecnología y trabajo · banco `ino2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | ¿En qué año publicó Gordon Moore el artículo con su famosa observación sobre los circuitos integrados? Escribe el año. | 1965 | Apareció en la revista Electronics el 19 de abril de 1965. |
| ☐ | La «ley de Moore» observa que el número de transistores en un circuito integrado… | tiende a duplicarse cada cierto tiempo (alrededor de dos años) | Moore planteó en 1965 una duplicación anual y en 1975 la corrigió a unos dos años. |
| ☐ | Si algo se duplica cada 2 años, ¿cuántas veces su valor original tendrá después de 6 años? Escribe el número. | 8 | 6 años = 3 duplicaciones: 2³ = 8. |
| ☐ | Capciosa: la ley de Moore es… | una observación empírica sobre la industria, no una ley de la naturaleza | Se sostuvo por inversión, ingeniería y economía; puede dejar de cumplirse. |
| ☐ | Si algo se duplica cada 2 años, ¿cuántas veces su valor original tendrá después de 10 años? _(reto depth)_ | 32 | 5 duplicaciones: 2^5 = 32. |
| ☐ | Una app tiene 400000 usuarios y solo el 2 % paga 5 dólares al mes. ¿Cuál es su ingreso mensual en dólares? _(reto counterintuitive)_ | 40000 | 400000 × 0,02 × 5 = 40000. Usuarios no equivale a ingresos. |

### Propiedad intelectual y emprendimiento · banco `ino3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Una patente otorga… | un derecho temporal exclusivo sobre una invención a cambio de divulgarla | La primera ley de patentes conocida es el Estatuto Veneciano de 1474; hoy el plazo general es de 20 años desde la solicitud. |
| ☐ | Los derechos de autor protegen… | la expresión de una obra (por ejemplo, el código fuente escrito), no la idea en sí | Las licencias de software (propietarias, MIT, GPL) se apoyan en el derecho de autor. |
| ☐ | Una startup tiene 120,000 en caja y gasta 15,000 al mes. ¿Cuántos meses de «runway» (margen operativo) tiene? Escribe el número. | 8 | 120,000 / 15,000 = 8 meses. |
| ☐ | Capciosa: ¿publicar código con licencia de software libre significa que no tiene dueño? | No: el autor conserva derechos y la licencia fija lo que otros pueden hacer | La licencia es una concesión del titular, con condiciones (por ejemplo, atribución o compartir igual). |
| ☐ | Si algo se duplica cada 2 años, ¿cuántas veces su valor original tendrá después de 4 años? _(reto depth)_ | 4 | 2 duplicaciones: 2^2 = 4. |
| ☐ | Una app tiene 100000 usuarios y solo el 2 % paga 5 dólares al mes. ¿Cuál es su ingreso mensual en dólares? _(reto counterintuitive)_ | 10000 | 100000 × 0,02 × 5 = 10000. Usuarios no equivale a ingresos. |

### Práctica: el runway de una startup · banco `real-runway`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Un proyecto emergente vende 200 suscripciones a 9 al mes y paga 1,200 de gastos mensuales. ¿Cuánta utilidad mensual tiene? Escribe el número. | 600 | 200 × 9 = 1,800; 1,800 − 1,200 = 600. |
| ☐ | ¿Cuántas suscripciones necesita como mínimo (número entero) para cubrir sus gastos mensuales? Escribe el número. | 134 | 1,200 / 9 ≈ 133,3: con 133 aún pierde, hacen falta 134. |
| ☐ | Un producto mínimo viable (MVP) sirve para… | probar una hipótesis con clientes reales con el menor esfuerzo posible | Reduce el riesgo de construir algo que nadie necesita. |
| ☐ | Capciosa: 10,000 usuarios gratuitos… | no implican ingresos ni un negocio viable por sí solos | Hay que distinguir usuarios, clientes que pagan y márgenes. |
| ☐ | Si algo se duplica cada 2 años, ¿cuántas veces su valor original tendrá después de 4 años? _(reto depth)_ | 4 | 2 duplicaciones: 2^2 = 4. |
| ☐ | Una app tiene 100000 usuarios y solo el 2 % paga 5 dólares al mes. ¿Cuál es su ingreso mensual en dólares? _(reto counterintuitive)_ | 10000 | 100000 × 0,02 × 5 = 10000. Usuarios no equivale a ingresos. |

### Jefe final: Titán del Silicio · banco `boss-innovacion`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Si algo se duplica cada 2 años, ¿cuántas veces su valor original tendrá después de 10 años? Escribe el número. | 32 | 10 años = 5 duplicaciones: 2⁵ = 32. |
| ☐ | Una startup tiene 90,000 en caja y gasta 18,000 al mes sin ingresos. ¿Cuántos meses de runway tiene? Escribe el número. | 5 | 90,000 / 18,000 = 5. |
| ☐ | ¿En qué año se fundó Hewlett-Packard en un garaje de Palo Alto? Escribe el año. | 1939 | HP se fundó en 1939. |
| ☐ | ¿Cuántos años dura el plazo general de una patente desde su solicitud? Escribe el número. | 20 | El plazo general es de 20 años. |
| ☐ | Capciosa: ingresos mensuales de 20,000, gastos de 25,000 y 30,000 en caja. ¿Cuántos meses de runway quedan? Escribe el número. | 6 | El runway usa la pérdida neta mensual (5,000): 30,000 / 5,000 = 6. |
| ☐ | Si algo se duplica cada 2 años, ¿cuántas veces su valor original tendrá después de 10 años? _(reto depth)_ | 32 | 5 duplicaciones: 2^5 = 32. |
| ☐ | Una app tiene 400000 usuarios y solo el 2 % paga 5 dólares al mes. ¿Cuál es su ingreso mensual en dólares? _(reto counterintuitive)_ | 40000 | 400000 × 0,02 × 5 = 40000. Usuarios no equivale a ingresos. |

## Sección 10 · Derecho, normas y organización
_Querétaro, México · 1916–1917_

### Trabajo, contratos y datos · banco `dr1`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | El artículo 123 de la Constitución de 1917 estableció, entre otros derechos laborales, una jornada diurna máxima de… | ocho horas | La jornada máxima de ocho horas fue una de las conquistas laborales de la Constitución de 1917. |
| ☐ | ¿En qué año se expidió la primera Ley Federal del Trabajo de México? Escribe el año. | 1931 | La primera ley federal es de 1931; la ley que rige hoy se publicó en 1970 y se ha reformado varias veces. |
| ☐ | Un contrato de servicios profesionales (honorarios) se distingue de una relación laboral porque en el primero… | el profesionista actúa con independencia, sin subordinación | La subordinación (recibir órdenes, horario y dirección de un patrón) es el rasgo típico de la relación de trabajo. |
| ☐ | Capciosa: «Si el contrato dice honorarios, nunca puede haber relación laboral». Esto… | es falso: si hay subordinación y salario, la ley puede considerarla laboral aunque el papel diga otra cosa | Pesa lo que ocurre en los hechos (primacía de la realidad), no solo el nombre del contrato. |
| ☐ | Con salario diario de 500, ¿cuánto es el aguinaldo mínimo de 15 días? _(reto depth)_ | 7500 | 15 × 500 = 7500. |
| ☐ | Una persona factura honorarios, pero tiene horario fijo y jefe directo. ¿Puede existir relación laboral? Escribe sí o no. _(reto counterintuitive)_ | Sí | Con subordinación y salario, importa la realidad de la relación y no el nombre del contrato. |

### Trabajo, contratos y datos · banco `dr2`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | En México, los derechos de autor de una obra (por ejemplo, un programa de cómputo) se registran ante el… | Instituto Nacional del Derecho de Autor (Indautor) | El registro de autor no es indispensable para que existan los derechos, pero sirve como prueba. |
| ☐ | Las patentes y las marcas se tramitan en México ante el… | Instituto Mexicano de la Propiedad Industrial (IMPI) | IMPI: propiedad industrial (patentes, marcas, diseños). Indautor: obras con derecho de autor. |
| ☐ | El Reglamento General de Protección de Datos (RGPD o GDPR) de la Unión Europea comenzó a aplicarse en… | 2018 | Se aplica desde el 25 de mayo de 2018; en México, la ley para particulares es de 2010. |
| ☐ | Capciosa: «Los datos personales que alguien publicó en su perfil son de libre uso para cualquier fin». Esto es… | falso: usarlos exige una base legal o consentimiento y limitarlos a una finalidad | Que un dato sea visible no equivale a que pueda reutilizarse para cualquier propósito. |
| ☐ | Con salario diario de 600, ¿cuánto es el aguinaldo mínimo de 15 días? _(reto depth)_ | 9000 | 15 × 600 = 9000. |
| ☐ | Una persona factura honorarios, pero tiene horario fijo y jefe directo. ¿Puede existir relación laboral? Escribe sí o no. _(reto counterintuitive)_ | Sí | Con subordinación y salario, importa la realidad de la relación y no el nombre del contrato. |

### Normas y calidad · banco `dr3`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | ¿En qué año se fundó la Organización Internacional de Normalización (ISO)? Escribe el año. | 1947 | ISO comenzó a funcionar en 1947 con sede en Ginebra. |
| ☐ | Una Norma Oficial Mexicana (NOM) es… | una regulación técnica obligatoria emitida por dependencias del gobierno | Las normas mexicanas (NMX) son voluntarias; las NOM son de cumplimiento obligatorio en su ámbito. |
| ☐ | La norma ISO 9001 especifica requisitos para… | un sistema de gestión de la calidad | La seguridad de la información se trata en ISO/IEC 27001. |
| ☐ | Capciosa: «Un producto de una empresa certificada ISO 9001 es de calidad garantizada». Esto es… | inexacto: certifica que la organización sigue un sistema de gestión, no que cada producto sea excelente | La norma exige procesos, registros y mejora continua; el producto puede seguir teniendo defectos. |
| ☐ | Con salario diario de 700, ¿cuánto es el aguinaldo mínimo de 15 días? _(reto depth)_ | 10500 | 15 × 700 = 10500. |
| ☐ | Una persona factura honorarios, pero tiene horario fijo y jefe directo. ¿Puede existir relación laboral? Escribe sí o no. _(reto counterintuitive)_ | Sí | Con subordinación y salario, importa la realidad de la relación y no el nombre del contrato. |

### Administración de organizaciones · banco `dr4`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Henri Fayol (1916) describió funciones administrativas como… | planear, organizar, dirigir, coordinar y controlar | Su obra «Administración industrial y general» es un clásico de la teoría administrativa. |
| ☐ | ¿En qué año publicó Frederick Taylor «Principios de la administración científica»? Escribe el año. | 1911 | Taylor propuso estudiar tareas y tiempos para mejorar la eficiencia. |
| ☐ | Un organigrama representa… | la estructura de puestos y líneas de autoridad de una organización | Muestra quién depende de quién y cómo se agrupan las áreas. |
| ☐ | Capciosa: «Más niveles jerárquicos siempre mejoran el control». Esto… | es falso: pueden volver la comunicación más lenta y costosa | Hay un equilibrio entre control, rapidez de decisión y costo. |
| ☐ | Con salario diario de 500, ¿cuánto es el aguinaldo mínimo de 15 días? _(reto depth)_ | 7500 | 15 × 500 = 7500. |
| ☐ | Una persona factura honorarios, pero tiene horario fijo y jefe directo. ¿Puede existir relación laboral? Escribe sí o no. _(reto counterintuitive)_ | Sí | Con subordinación y salario, importa la realidad de la relación y no el nombre del contrato. |

### Práctica: horas extras y aguinaldo · banco `real-nomina`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | Un trabajador gana 400 diarios con jornada de 8 horas. Si trabaja 3 horas extras dentro del límite semanal (pago doble), ¿cuánto se le paga por esas horas? Escribe el número. | 300 | Hora ordinaria: 400 / 8 = 50. Doble: 100 por hora; 3 × 100 = 300. |
| ☐ | El aguinaldo mínimo legal es de 15 días de salario. Con salario diario de 400, ¿cuánto es? Escribe el número. | 6000 | 15 × 400 = 6,000. |
| ☐ | Con la reforma de «vacaciones dignas» (2023), ¿cuántos días de vacaciones corresponden tras el primer año de servicio? Escribe el número. | 12 | La reforma elevó de 6 a 12 los días del primer año. |
| ☐ | Capciosa: pagar horas extras «al doble» significa pagar… | dos veces el valor de la hora ordinaria por cada hora extra, no dos veces el salario del día | Se calcula sobre el valor de la hora ordinaria. |
| ☐ | Con salario diario de 700, ¿cuánto es el aguinaldo mínimo de 15 días? _(reto depth)_ | 10500 | 15 × 700 = 10500. |
| ☐ | Una persona factura honorarios, pero tiene horario fijo y jefe directo. ¿Puede existir relación laboral? Escribe sí o no. _(reto counterintuitive)_ | Sí | Con subordinación y salario, importa la realidad de la relación y no el nombre del contrato. |

### Jefe final: Coloso del Reglamento · banco `boss-derecho`

| ✔ | Pregunta | Respuesta | Justificación |
|---|---|---|---|
| ☐ | ¿En qué año se promulgó la Constitución Política de los Estados Unidos Mexicanos vigente? Escribe el año. | 1917 | Se promulgó el 5 de febrero de 1917. |
| ☐ | ¿Cuántas horas tiene la jornada diurna máxima según la Constitución? Escribe el número. | 8 | Ocho horas. |
| ☐ | ¿En qué año se fundó ISO? Escribe el año. | 1947 | ISO se fundó en 1947. |
| ☐ | Con salario diario de 500, ¿cuánto es el aguinaldo mínimo de 15 días? Escribe el número. | 7500 | 15 × 500 = 7,500. |
| ☐ | Capciosa: una persona factura honorarios, pero trabaja con horario fijo, jefe directo y herramientas de la empresa. ¿Puede existir relación laboral? Escribe sí o no. | si / sí | Cuando hay subordinación y salario, importa la realidad y no el nombre del contrato. |
| ☐ | Con salario diario de 600, ¿cuánto es el aguinaldo mínimo de 15 días? _(reto depth)_ | 9000 | 15 × 600 = 9000. |
| ☐ | Una persona factura honorarios, pero tiene horario fijo y jefe directo. ¿Puede existir relación laboral? Escribe sí o no. _(reto counterintuitive)_ | sí | Con subordinación y salario, importa la realidad de la relación y no el nombre del contrato. |


_Total de preguntas listadas: 316._
