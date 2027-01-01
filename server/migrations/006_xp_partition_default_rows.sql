CREATE OR REPLACE FUNCTION bc_ensure_xp_partition(month_start date) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  nm text := 'xp_daily_' || to_char(month_start, 'YYYY_MM');
  month_end date := (month_start + interval '1 month')::date;
BEGIN
  LOCK TABLE xp_daily IN ACCESS EXCLUSIVE MODE;
  IF to_regclass(nm) IS NOT NULL THEN
    RETURN;
  END IF;

  CREATE TEMP TABLE IF NOT EXISTS bc_xp_partition_move (
    user_id uuid NOT NULL,
    day date NOT NULL,
    xp integer NOT NULL
  ) ON COMMIT DROP;
  TRUNCATE pg_temp.bc_xp_partition_move;

  WITH moved AS (
    DELETE FROM xp_daily_default
    WHERE day >= month_start AND day < month_end
    RETURNING user_id, day, xp
  )
  INSERT INTO pg_temp.bc_xp_partition_move (user_id, day, xp)
  SELECT user_id, day, xp FROM moved;

  ALTER TABLE xp_daily DETACH PARTITION xp_daily_default;
  EXECUTE format(
    'CREATE TABLE %I PARTITION OF xp_daily FOR VALUES FROM (%L) TO (%L)',
    nm, month_start, month_end
  );
  ALTER TABLE xp_daily ATTACH PARTITION xp_daily_default DEFAULT;

  INSERT INTO xp_daily (user_id, day, xp)
  SELECT user_id, day, xp FROM pg_temp.bc_xp_partition_move;
END $$;
