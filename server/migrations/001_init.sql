-- BiblioCode · esquema inicial.
-- Principio: las reglas de integridad viven EN la base de datos (claves, únicos, CHECK, triggers), no solo en el código.
-- Así, aunque haya un error en la aplicación o dos peticiones choquen, los datos no pueden quedar inconsistentes.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ───────────────────────── Cuentas (identidad) ─────────────────────────
-- «users» = quién inició sesión. NO implica tener perfil: sin perfil no hay liga, clan, amigos ni rankings (ver «profiles»).
CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text,
  email_verified boolean     NOT NULL DEFAULT false,
  name           text,                       -- nombre de Google (privado; el público es profiles.display_name)
  picture        text,
  status         text        NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_login_at  timestamptz
);

-- La identidad es (proveedor, sub). Nunca el correo: el correo puede cambiar en Google.
CREATE TABLE identities (
  provider   text        NOT NULL CHECK (provider IN ('google')),
  subject    text        NOT NULL,
  user_id    uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);
CREATE INDEX identities_user ON identities (user_id);

-- Sesiones opacas: en la base solo se guarda el SHA-256 del token (si se filtra la tabla, no sirven para entrar).
CREATE TABLE sessions (
  token_hash          bytea       PRIMARY KEY,
  user_id             uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at          timestamptz NOT NULL DEFAULT now(),
  last_seen_at        timestamptz NOT NULL DEFAULT now(),
  expires_at          timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  user_agent          text
);
CREATE INDEX sessions_user    ON sessions (user_id);
CREATE INDEX sessions_expires ON sessions (expires_at);

-- Nonces de un solo uso para el ingreso con Google (evitan repetir un token robado).
CREATE UNLOGGED TABLE auth_nonces (
  nonce_hash bytea       PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE INDEX auth_nonces_expires ON auth_nonces (expires_at);

-- ───────────────────────── Ligas: grupos por ciclo ─────────────────────────
-- Un grupo = hasta `capacity` personas del mismo nivel que compiten durante un ciclo.
CREATE TABLE league_groups (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cycle      integer     NOT NULL,
  level      smallint    NOT NULL CHECK (level BETWEEN 0 AND 50),
  size       smallint    NOT NULL DEFAULT 0,
  capacity   smallint    NOT NULL CHECK (capacity > 0),
  settled_at timestamptz,                    -- cuándo se calcularon ascensos/descensos (una sola vez)
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT league_groups_size_ok CHECK (size BETWEEN 0 AND capacity)   -- nunca más gente que la capacidad
);
CREATE INDEX league_groups_open      ON league_groups (cycle, level, id) WHERE size < capacity AND settled_at IS NULL;
CREATE INDEX league_groups_unsettled ON league_groups (cycle)            WHERE settled_at IS NULL;

-- ───────────────────────── Perfiles ─────────────────────────
-- Todo lo «social» (liga, clan, amigos, rankings, EXP) cuelga de esta tabla. Sin fila aquí, no se puede estar en ninguna de esas cosas:
-- las claves foráneas lo impiden y, si el perfil se borra, todo eso desaparece en cascada.
-- La liga vive en la misma fila: un perfil SIEMPRE está en exactamente un grupo (league_group NOT NULL).
CREATE TABLE profiles (
  user_id          uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  username         text        NOT NULL,
  display_name     text        NOT NULL,
  name_key         text        NOT NULL,                         -- nombre normalizado (sin acentos, minúsculas) para buscar
  country          char(2)     NOT NULL,
  tz               text        NOT NULL DEFAULT 'UTC',           -- zona horaria para agrupar el EXP por día
  avatar           jsonb       NOT NULL,
  stats            jsonb       NOT NULL DEFAULT '{}'::jsonb,     -- cosméticos informados por el cliente (racha, lecciones…); NO compiten
  created_at       timestamptz NOT NULL DEFAULT now(),
  username_changed_at timestamptz,
  imported_at      timestamptz,                                  -- cuándo se importó el EXP de invitado (solo una vez)

  xp_total         bigint      NOT NULL DEFAULT 0 CHECK (xp_total >= 0),

  league_level     smallint    NOT NULL DEFAULT 0 CHECK (league_level BETWEEN 0 AND 50),   -- liga·3 + división (0 = Papel III)
  league_idx       smallint    GENERATED ALWAYS AS ((league_level / 3)::smallint) STORED,   -- índice de liga (0..16)
  league_cycle     integer     NOT NULL,
  league_group     bigint      NOT NULL REFERENCES league_groups(id),
  league_settled   boolean     NOT NULL DEFAULT false,           -- su grupo ya se liquidó: falta pasar al ciclo siguiente
  cycle_xp         integer     NOT NULL DEFAULT 0 CHECK (cycle_xp >= 0),
  last_result      jsonb,                                        -- resultado del último ciclo, pendiente de mostrar

  CONSTRAINT profiles_username_format CHECK (username ~ '^[a-z0-9_]{3,20}$'),
  CONSTRAINT profiles_country_format  CHECK (country ~ '^[A-Z]{2}$')
);
CREATE UNIQUE INDEX profiles_username_key     ON profiles (username);
CREATE INDEX profiles_username_prefix         ON profiles (username text_pattern_ops);
CREATE INDEX profiles_name_trgm               ON profiles USING gin (name_key gin_trgm_ops);
CREATE INDEX profiles_group                   ON profiles (league_group);
-- Rankings: todos se resuelven con un recorrido de índice (los N primeros), sin ordenar millones de filas.
CREATE INDEX profiles_rank_total              ON profiles (league_idx, xp_total DESC, user_id);
CREATE INDEX profiles_rank_total_country      ON profiles (country, league_idx, xp_total DESC, user_id);
CREATE INDEX profiles_rank_cycle              ON profiles (league_cycle, league_idx, cycle_xp DESC, user_id);
CREATE INDEX profiles_rank_cycle_country      ON profiles (league_cycle, country, league_idx, cycle_xp DESC, user_id);
CREATE INDEX profiles_suggest                 ON profiles (country, league_idx, user_id);

-- ───────────────────────── EXP ─────────────────────────
-- EXP por día (en la zona horaria de cada persona). Particionada por mes: con decenas de millones de usuarios crece rápido
-- y así se puede borrar lo viejo soltando una partición entera.
CREATE TABLE xp_daily (
  user_id uuid    NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  day     date    NOT NULL,
  xp      integer NOT NULL CHECK (xp >= 0),
  PRIMARY KEY (user_id, day)
) PARTITION BY RANGE (day);
CREATE TABLE xp_daily_default PARTITION OF xp_daily DEFAULT;

-- Crea la partición de un mes si no existe (la llama el arranque y el worker).
CREATE FUNCTION bc_ensure_xp_partition(month_start date) RETURNS void LANGUAGE plpgsql AS $$
DECLARE nm text := 'xp_daily_' || to_char(month_start, 'YYYY_MM');
BEGIN
  IF to_regclass(nm) IS NULL THEN
    EXECUTE format('CREATE TABLE %I PARTITION OF xp_daily FOR VALUES FROM (%L) TO (%L)', nm, month_start, (month_start + interval '1 month')::date);
  END IF;
END $$;

-- Cursor por dispositivo: hace que reenviar el mismo lote de EXP (reintento, doble clic, red inestable) NO cuente dos veces.
CREATE TABLE xp_cursors (
  user_id    uuid        NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  device_id  text        NOT NULL,
  last_seq   bigint      NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, device_id)
);

-- ───────────────────────── Amigos, bloqueos, reportes ─────────────────────────
CREATE TABLE follows (
  follower_id uuid        NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  followee_id uuid        NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followee_id),
  CHECK (follower_id <> followee_id)
);
CREATE INDEX follows_followee ON follows (followee_id);

CREATE TABLE blocks (
  blocker_id uuid        NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  blocked_id uuid        NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX blocks_blocked ON blocks (blocked_id);

-- Los reportes sobreviven a las cuentas (moderación): al borrarse alguien se conserva un nombre de usuario como evidencia.
CREATE TABLE reports (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reporter_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  target_id       uuid REFERENCES users(id) ON DELETE SET NULL,
  target_username text        NOT NULL,
  reason          text        NOT NULL CHECK (reason IN ('name','avatar','harass','cheat','spam','other')),
  note            text        NOT NULL DEFAULT '' CHECK (char_length(note) <= 300),
  status          text        NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewed','dismissed')),
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reports_open   ON reports (created_at) WHERE status = 'open';
CREATE INDEX reports_target ON reports (target_id);
CREATE INDEX reports_recent ON reports (reporter_id, created_at DESC);

-- ───────────────────────── Clanes ─────────────────────────
CREATE TABLE clans (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text        NOT NULL CHECK (char_length(name) BETWEEN 3 AND 24),
  name_key     text        NOT NULL,                              -- único sin importar mayúsculas, acentos ni espacios dobles
  description  text        NOT NULL DEFAULT '' CHECK (char_length(description) <= 120),
  emoji        text        NOT NULL CHECK (char_length(emoji) BETWEEN 1 AND 8),
  color        text        NOT NULL CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
  leader_id    uuid        NOT NULL,
  -- Mantenido SOLO por el trigger de abajo. El CHECK es el tope duro de 50: ninguna carrera entre peticiones puede pasarlo.
  member_count smallint    NOT NULL DEFAULT 0 CONSTRAINT clans_max_members CHECK (member_count BETWEEN 0 AND 50),
  cycle_id     integer     NOT NULL DEFAULT 0,
  cycle_xp     integer     NOT NULL DEFAULT 0 CHECK (cycle_xp >= 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX clans_name_key  ON clans (name_key);
CREATE INDEX clans_rank             ON clans (cycle_id, cycle_xp DESC, id);
CREATE INDEX clans_size             ON clans (member_count DESC, created_at);
CREATE INDEX clans_name_trgm        ON clans USING gin (name_key gin_trgm_ops);

CREATE TABLE clan_members (
  user_id   uuid        PRIMARY KEY REFERENCES profiles(user_id) ON DELETE CASCADE,   -- PK: una persona, un solo clan
  clan_id   uuid        NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  cycle_id  integer     NOT NULL DEFAULT 0,
  cycle_xp  integer     NOT NULL DEFAULT 0 CHECK (cycle_xp >= 0),
  UNIQUE (user_id, clan_id)
);
CREATE INDEX clan_members_clan ON clan_members (clan_id);

-- El fundador siempre es miembro de su clan (se comprueba al confirmar la transacción, para poder crear ambos a la vez).
ALTER TABLE clans ADD CONSTRAINT clans_leader_is_member
  FOREIGN KEY (leader_id, id) REFERENCES clan_members (user_id, clan_id) DEFERRABLE INITIALLY DEFERRED;

-- member_count = cantidad real de miembros, siempre. Lo mantiene el trigger, no el código de la aplicación.
CREATE FUNCTION bc_clan_count() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE clans SET member_count = member_count + 1 WHERE id = NEW.clan_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE clans SET member_count = member_count - 1 WHERE id = OLD.clan_id;   -- si el clan se está borrando, no hay fila y no pasa nada
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER clan_members_count AFTER INSERT OR DELETE ON clan_members FOR EACH ROW EXECUTE FUNCTION bc_clan_count();

-- Invitaciones pendientes (la persona invitada debe aceptar; ya no se une al instante).
CREATE TABLE clan_invites (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clan_id    uuid        NOT NULL REFERENCES clans(id)           ON DELETE CASCADE,
  inviter_id uuid        NOT NULL REFERENCES profiles(user_id)   ON DELETE CASCADE,
  invitee_id uuid        NOT NULL REFERENCES profiles(user_id)   ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  UNIQUE (clan_id, invitee_id)
);
CREATE INDEX clan_invites_invitee ON clan_invites (invitee_id);
CREATE INDEX clan_invites_inviter ON clan_invites (inviter_id, created_at DESC);
CREATE INDEX clan_invites_expires ON clan_invites (expires_at);
