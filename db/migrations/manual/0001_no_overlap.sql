-- The real double-booking guarantee.
--
-- Application-level availability checks are necessary but not sufficient: two
-- customers can pass the same check concurrently and both insert. This
-- constraint makes that physically impossible — the second insert raises
-- SQLSTATE 23P01 (exclusion_violation), which the booking action catches and
-- reports as "that time was just taken".
--
-- Scoped with WHERE so that cancelled appointments release their slot, and
-- so history (completed / no-show) never blocks a new booking.
--
-- btree_gist is required to combine a range operator with equality operators
-- in one GiST index; it ships with Postgres as a standard contrib module.

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE appointments
  DROP CONSTRAINT IF EXISTS appointments_no_overlap;

ALTER TABLE appointments
  ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    tstzrange(start_at, end_at, '[)') WITH &&
  )
  WHERE (status = 'confirmed');

-- Sanity guards that belong in the database rather than only in Zod.
ALTER TABLE appointments
  DROP CONSTRAINT IF EXISTS appointments_end_after_start;
ALTER TABLE appointments
  ADD CONSTRAINT appointments_end_after_start CHECK (end_at > start_at);

ALTER TABLE time_blocks
  DROP CONSTRAINT IF EXISTS time_blocks_end_after_start;
ALTER TABLE time_blocks
  ADD CONSTRAINT time_blocks_end_after_start CHECK (end_at > start_at);

ALTER TABLE business_hours
  DROP CONSTRAINT IF EXISTS business_hours_open_before_close;
ALTER TABLE business_hours
  ADD CONSTRAINT business_hours_open_before_close
  CHECK (is_closed OR (open_time IS NOT NULL AND close_time IS NOT NULL AND close_time > open_time));

ALTER TABLE business_hours
  DROP CONSTRAINT IF EXISTS business_hours_day_range;
ALTER TABLE business_hours
  ADD CONSTRAINT business_hours_day_range CHECK (day_of_week BETWEEN 0 AND 6);

-- Keep the singleton honest.
ALTER TABLE business_settings
  DROP CONSTRAINT IF EXISTS business_settings_singleton;
ALTER TABLE business_settings
  ADD CONSTRAINT business_settings_singleton CHECK (id = 1);
