-- BiblioCode · eventos de aprendizaje y estado de dominio.
-- Preparación para sincronización multi-dispositivo. El cliente actual guarda el aprendizaje
-- en el espacio local de cada cuenta; estas tablas NO se conectan hasta implementar la API autenticada.
-- No almacenar texto escrito por el estudiante, correos ni prompts completos.

CREATE TABLE learning_events (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  client_event_id    uuid        NOT NULL, -- ID generado por el cliente para evitar duplicados al sincronizar lotes
  user_id            uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type         text        NOT NULL CHECK (event_type IN ('answer','hint')),
  occurred_at        timestamptz NOT NULL,
  program_id         text,
  subject_id         text,
  unit_id            text,
  unit_number        integer CHECK (unit_number IS NULL OR unit_number > 0),
  section_id         text,
  section_number     integer CHECK (section_number IS NULL OR section_number > 0),
  section_title      text,
  lesson_id          text,
  exercise_id        text,
  skill_id           text        NOT NULL,
  learning_mode      text        CHECK (learning_mode IS NULL OR learning_mode IN ('lesson','practice')),
  answer_type        text,
  is_correct         boolean,
  attempt_number     smallint CHECK (attempt_number IS NULL OR attempt_number > 0),
  response_ms        integer CHECK (response_ms IS NULL OR response_ms BETWEEN 0 AND 600000),
  difficulty         real CHECK (difficulty IS NULL OR difficulty BETWEEN 0 AND 1),
  CONSTRAINT learning_event_user_idempotency UNIQUE (user_id, client_event_id),
  CONSTRAINT learning_event_shape CHECK (
    (event_type = 'answer' AND is_correct IS NOT NULL AND attempt_number IS NOT NULL)
    OR (event_type = 'hint' AND is_correct IS NULL AND attempt_number IS NULL)
  )
);

-- Consultas principales: historial por habilidad y panel agregado de un programa.
CREATE INDEX learning_events_user_skill_time
  ON learning_events (user_id, skill_id, occurred_at DESC);
CREATE INDEX learning_events_user_program_time
  ON learning_events (user_id, program_id, occurred_at DESC);
CREATE INDEX learning_events_user_time
  ON learning_events (user_id, occurred_at DESC);

CREATE TABLE learning_skill_states (
  user_id              uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id             text        NOT NULL,
  mastery_score        real        NOT NULL CHECK (mastery_score BETWEEN 0 AND 100),
  confidence_score     real        NOT NULL CHECK (confidence_score BETWEEN 0 AND 100),
  attempts             integer     NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  unique_exercises     integer     NOT NULL DEFAULT 0 CHECK (unique_exercises >= 0),
  correct_count        integer     NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  wrong_count          integer     NOT NULL DEFAULT 0 CHECK (wrong_count >= 0),
  first_try_rate       real        CHECK (first_try_rate IS NULL OR first_try_rate BETWEEN 0 AND 100),
  hints_count          integer     NOT NULL DEFAULT 0 CHECK (hints_count >= 0),
  avg_response_ms      integer     CHECK (avg_response_ms IS NULL OR avg_response_ms >= 0),
  avg_difficulty       real        CHECK (avg_difficulty IS NULL OR avg_difficulty BETWEEN 0 AND 1),
  recent_accuracy      real        CHECK (recent_accuracy IS NULL OR recent_accuracy BETWEEN 0 AND 100),
  retention_score      real        CHECK (retention_score IS NULL OR retention_score BETWEEN 0 AND 100),
  trend                real        NOT NULL DEFAULT 0,
  last_seen_at         timestamptz,
  next_review_at       timestamptz,
  model_version        text        NOT NULL DEFAULT 'bkt-v1',
  updated_at           timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, skill_id)  -- la competencia se comparte entre programas del mismo estudiante
);
CREATE INDEX learning_skill_review_due
  ON learning_skill_states (user_id, next_review_at);

CREATE TABLE learning_program_states (
  user_id       uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id    text        NOT NULL,
  attempts      integer     NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  correct_count integer     NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  wrong_count   integer     NOT NULL DEFAULT 0 CHECK (wrong_count >= 0),
  hints_count   integer     NOT NULL DEFAULT 0 CHECK (hints_count >= 0),
  last_activity timestamptz,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, program_id)
);
