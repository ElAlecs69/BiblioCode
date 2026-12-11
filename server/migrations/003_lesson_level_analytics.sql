-- BiblioCode: reemplaza el almacenamiento de dominio por habilidad por agregación
-- de actividad a nivel de lección, con visualización y recomendación a nivel materia.
-- Esta migración prepara el backend; el cliente aún guarda el historial en localStorage.

ALTER TABLE learning_events
  ALTER COLUMN skill_id DROP NOT NULL;

ALTER TABLE learning_events
  DROP CONSTRAINT IF EXISTS learning_events_event_type_check;
ALTER TABLE learning_events
  ADD CONSTRAINT learning_events_event_type_check
  CHECK (event_type IN ('answer','hint','lesson_completed'));

ALTER TABLE learning_events
  DROP CONSTRAINT IF EXISTS learning_event_shape;
ALTER TABLE learning_events
  ADD CONSTRAINT learning_event_shape CHECK (
    (event_type = 'answer' AND is_correct IS NOT NULL AND attempt_number IS NOT NULL)
    OR (event_type = 'hint' AND is_correct IS NULL AND attempt_number IS NULL)
    OR (event_type = 'lesson_completed' AND is_correct IS NULL AND attempt_number IS NULL)
  );

ALTER TABLE learning_events
  ADD COLUMN IF NOT EXISTS question_count integer CHECK (question_count IS NULL OR question_count >= 0),
  ADD COLUMN IF NOT EXISTS first_try_correct integer CHECK (first_try_correct IS NULL OR first_try_correct >= 0),
  ADD COLUMN IF NOT EXISTS lesson_accuracy real CHECK (lesson_accuracy IS NULL OR lesson_accuracy BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS duration_ms integer CHECK (duration_ms IS NULL OR duration_ms BETWEEN 0 AND 7200000);

CREATE INDEX IF NOT EXISTS learning_events_user_subject_time
  ON learning_events (user_id, program_id, subject_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS learning_events_user_lesson_time
  ON learning_events (user_id, program_id, lesson_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS learning_lesson_states (
  user_id                  uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id               text        NOT NULL,
  subject_id               text        NOT NULL,
  lesson_id                text        NOT NULL,
  attempts                 integer     NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  correct_count            integer     NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  wrong_count              integer     NOT NULL DEFAULT 0 CHECK (wrong_count >= 0),
  first_try_attempts       integer     NOT NULL DEFAULT 0 CHECK (first_try_attempts >= 0),
  first_try_correct        integer     NOT NULL DEFAULT 0 CHECK (first_try_correct >= 0),
  hints_count              integer     NOT NULL DEFAULT 0 CHECK (hints_count >= 0),
  response_time_total_ms   bigint      NOT NULL DEFAULT 0 CHECK (response_time_total_ms >= 0),
  response_samples         integer     NOT NULL DEFAULT 0 CHECK (response_samples >= 0),
  completed_sessions       integer     NOT NULL DEFAULT 0 CHECK (completed_sessions >= 0),
  practice_sessions        integer     NOT NULL DEFAULT 0 CHECK (practice_sessions >= 0),
  total_lesson_duration_ms bigint      NOT NULL DEFAULT 0 CHECK (total_lesson_duration_ms >= 0),
  lesson_duration_samples  integer     NOT NULL DEFAULT 0 CHECK (lesson_duration_samples >= 0),
  last_activity_at         timestamptz,
  last_completed_at        timestamptz,
  updated_at               timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, program_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS learning_lesson_review_lookup
  ON learning_lesson_states (user_id, program_id, last_activity_at DESC);

-- learning_skill_states se conserva para no destruir datos históricos de instalaciones
-- que ya ejecutaron 002. El nuevo cliente no consulta ni escribe esa tabla.
