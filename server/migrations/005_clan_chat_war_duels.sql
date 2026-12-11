-- BiblioCode · colíderes, chat de clan, guerras de clanes y duelos 1vs1.
-- Mismo principio que 001: las reglas duras viven en la base (claves, únicos parciales, CHECK), no solo en el código.
-- Orden global de candados (ver league.js): league_groups → profiles → clans → clan_members → (aquí) guerras / duelos.

-- ───────────────────────── Colíderes ─────────────────────────
-- El fundador sigue siendo clans.leader_id. Un colíder es un miembro con role = 'coleader' (máximo lo fija el código bajo candado del clan).
ALTER TABLE clan_members ADD COLUMN role text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'coleader'));
CREATE INDEX clan_members_roles ON clan_members (clan_id) WHERE role = 'coleader';

-- ───────────────────────── Chat del clan ─────────────────────────
-- kind = 'system' son avisos automáticos (inicio y fin de guerra); no tienen autor.
CREATE TABLE clan_messages (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clan_id     uuid        NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  user_id     uuid        REFERENCES profiles(user_id) ON DELETE SET NULL,   -- si la cuenta se borra, el mensaje queda con el nombre guardado
  author_name text        NOT NULL DEFAULT '',
  kind        text        NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'system')),
  body        text        NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX clan_messages_clan ON clan_messages (clan_id, id DESC);
CREATE INDEX clan_messages_author ON clan_messages (user_id, id DESC) WHERE user_id IS NOT NULL;   -- límite de velocidad por autor
CREATE INDEX clan_messages_old ON clan_messages (created_at);                                      -- purga del worker

-- ───────────────────────── Guerras de clanes ─────────────────────────
-- Gana el clan que termine MÁS LECCIONES durante la guerra. Cada guerra enfrenta a dos clanes con `size` participantes (los más
-- activos del ciclo al emparejarse). Un clan está en la cola buscando rival, o en una guerra activa, nunca en ambas (lo comprueba el código).
CREATE TABLE clan_war_queue (
  clan_id    uuid PRIMARY KEY REFERENCES clans(id) ON DELETE CASCADE,
  size       smallint    NOT NULL CHECK (size IN (3, 5, 10, 15, 20, 30, 40, 50)),
  queued_by  uuid        REFERENCES profiles(user_id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX clan_war_queue_match ON clan_war_queue (size, created_at);

CREATE TABLE clan_wars (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  size        smallint    NOT NULL,
  state       text        NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'ended')),
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  settled_at  timestamptz,
  winner_side smallint    CHECK (winner_side IN (0, 1)),       -- NULL con state = 'ended' = empate
  CONSTRAINT clan_wars_time CHECK (ends_at > starts_at)
);
CREATE INDEX clan_wars_due ON clan_wars (ends_at) WHERE state = 'active';

-- Cada guerra tiene exactamente dos lados (0 y 1). Se guarda el nombre/emblema del clan para que el historial sobreviva si el clan se disuelve.
CREATE TABLE clan_war_sides (
  war_id    uuid        NOT NULL REFERENCES clan_wars(id) ON DELETE CASCADE,
  side      smallint    NOT NULL CHECK (side IN (0, 1)),
  clan_id   uuid        REFERENCES clans(id) ON DELETE SET NULL,
  clan_name text        NOT NULL,
  emoji     text        NOT NULL,
  color     text        NOT NULL,
  lessons   integer     NOT NULL DEFAULT 0 CHECK (lessons >= 0),
  active    boolean     NOT NULL DEFAULT true,
  PRIMARY KEY (war_id, side)
);
-- Un clan no puede estar en dos guerras activas a la vez: lo garantiza este índice único parcial.
CREATE UNIQUE INDEX clan_war_sides_one_active ON clan_war_sides (clan_id) WHERE active AND clan_id IS NOT NULL;
CREATE INDEX clan_war_sides_clan ON clan_war_sides (clan_id, war_id DESC);

CREATE TABLE clan_war_players (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  war_id         uuid        NOT NULL,
  side           smallint    NOT NULL,
  user_id        uuid        REFERENCES profiles(user_id) ON DELETE SET NULL,
  display_name   text        NOT NULL,
  lessons        integer     NOT NULL DEFAULT 0 CHECK (lessons BETWEEN 0 AND 100),   -- tope duro; el tope de juego (config) es menor
  last_lesson_at timestamptz,
  FOREIGN KEY (war_id, side) REFERENCES clan_war_sides (war_id, side) ON DELETE CASCADE
);
CREATE UNIQUE INDEX clan_war_players_member ON clan_war_players (war_id, user_id) WHERE user_id IS NOT NULL;
CREATE INDEX clan_war_players_user ON clan_war_players (user_id, war_id) WHERE user_id IS NOT NULL;

-- Una lección (sesión) cuenta una sola vez por guerra y persona: reenviar el mismo aviso no suma dos veces.
CREATE TABLE clan_war_lessons (
  war_id     uuid        NOT NULL REFERENCES clan_wars(id) ON DELETE CASCADE,
  user_id    uuid        NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  session_id text        NOT NULL CHECK (char_length(session_id) BETWEEN 8 AND 80),
  lesson_id  text        NOT NULL CHECK (char_length(lesson_id) BETWEEN 1 AND 120),
  counted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (war_id, user_id, session_id)
);

-- ───────────────────────── Duelos 1vs1 ─────────────────────────
-- El servidor es la autoridad: genera el problema a partir de la semilla (src/duel/problems.js), califica y mide el tiempo con SU reloj.
-- El navegador nunca recibe la solución. Estado perezoso: cada lectura/respuesta avanza el duelo según el reloj (no hay temporizadores).
CREATE TABLE duels (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id   text        NOT NULL CHECK (char_length(course_id) BETWEEN 1 AND 60),
  tier        smallint    NOT NULL CHECK (tier BETWEEN 1 AND 3),
  seed        text        NOT NULL,
  state       text        NOT NULL CHECK (state IN ('pending', 'active', 'finished', 'declined', 'cancelled', 'expired')),
  p1          uuid        REFERENCES profiles(user_id) ON DELETE SET NULL,   -- quien retó (o quien llevaba más tiempo en la cola)
  p1_name     text        NOT NULL,
  p2          uuid        REFERENCES profiles(user_id) ON DELETE SET NULL,
  p2_name     text        NOT NULL,
  score1      smallint    NOT NULL DEFAULT 0,
  score2      smallint    NOT NULL DEFAULT 0,
  round       smallint    NOT NULL DEFAULT 0,                                -- ronda actual (1..5); 0 mientras está pendiente
  round_start timestamptz,                                                   -- cuándo se puede empezar a responder la ronda actual
  round_end   timestamptz,                                                   -- tope de tiempo de la ronda
  resolved_at timestamptz,                                                   -- cuándo se resolvió la ronda (alguien acertó o se acabó el tiempo)
  result      text        CHECK (result IN ('p1', 'p2', 'draw')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  started_at  timestamptz,
  ended_at    timestamptz,
  expires_at  timestamptz NOT NULL,                                          -- un reto pendiente caduca
  CONSTRAINT duels_distinct CHECK (p1 IS DISTINCT FROM p2)
);
CREATE INDEX duels_p1 ON duels (p1, created_at DESC) WHERE p1 IS NOT NULL;
CREATE INDEX duels_p2 ON duels (p2, created_at DESC) WHERE p2 IS NOT NULL;
CREATE INDEX duels_open ON duels (expires_at) WHERE state = 'pending';

CREATE TABLE duel_rounds (
  duel_id   uuid     NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
  n         smallint NOT NULL CHECK (n BETWEEN 1 AND 5),
  winner    smallint CHECK (winner IN (1, 2)),                               -- NULL = nadie lo resolvió a tiempo
  solved_ms integer  CHECK (solved_ms IS NULL OR solved_ms >= 0),            -- milisegundos desde que empezó la ronda
  PRIMARY KEY (duel_id, n)
);

-- Intentos (acertados o no): sirven para el castigo por fallar y para limitar los intentos por ronda.
CREATE TABLE duel_attempts (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  duel_id uuid        NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
  round   smallint    NOT NULL,
  user_id uuid        NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  correct boolean     NOT NULL,
  made_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX duel_attempts_lookup ON duel_attempts (duel_id, round, user_id, made_at DESC);

-- Cola de «buscar rival»: una fila por persona.
CREATE TABLE duel_queue (
  user_id    uuid PRIMARY KEY REFERENCES profiles(user_id) ON DELETE CASCADE,
  course_id  text        NOT NULL,
  tier       smallint    NOT NULL CHECK (tier BETWEEN 1 AND 3),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX duel_queue_match ON duel_queue (course_id, tier, created_at);
