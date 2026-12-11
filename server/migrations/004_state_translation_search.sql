-- BiblioCode · progreso sincronizado entre dispositivos, caché compartida de traducciones y búsqueda por prefijo de nombre.

-- Progreso de cada cuenta (el mismo objeto que el cliente guardaba en localStorage). Una fila por persona; `version` evita que
-- un dispositivo con datos viejos pise a otro (control optimista: se escribe solo si la versión base coincide).
CREATE TABLE user_state (
  user_id    uuid        PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  version    bigint      NOT NULL DEFAULT 1,
  data       jsonb       NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Búsqueda de personas por PREFIJO de nombre: un recorrido de índice que devuelve los primeros resultados sin ordenar millones de filas.
-- (La búsqueda por subcadena con trigramas obligaba a leer todas las coincidencias antes de poder limitar.)
CREATE INDEX profiles_name_prefix ON profiles (name_key text_pattern_ops);

-- Caché COMPARTIDA de traducciones: cada (idioma, texto) se traduce una sola vez para todos los usuarios.
-- Es lo que permite usar una API gratuita con millones de personas: el costo depende de cuántos textos distintos hay, no de cuántos usuarios.
CREATE TABLE translation_cache (
  target     text        NOT NULL,
  src_hash   bytea       NOT NULL,                 -- SHA-256 del texto original (clave corta y de tamaño fijo)
  src        text        NOT NULL,
  out        text        NOT NULL,
  provider   text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (target, src_hash)
);
