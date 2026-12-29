-- Family import: guardians and the guardian-to-pupil links
--
-- The pupil and staff importers already exist. Without these two, a school can
-- load 1,000 pupils and still have no parent able to see a child, because a
-- family only ever sees a child through a student_guardians row plus a login
-- attached to that guardian.
--
-- Both imports are additive: an adult whose phone is already on file is reused,
-- and an existing link is left untouched.

ALTER TABLE data_import_jobs DROP CONSTRAINT IF EXISTS data_import_jobs_entity_type_check;
ALTER TABLE data_import_jobs ADD CONSTRAINT data_import_jobs_entity_type_check
  CHECK (entity_type IN ('STUDENTS', 'STAFF', 'GUARDIANS', 'FAMILY_LINKS'));

-- One canonical mobile form so 0803…, +234803… and 234803… compare equal.
CREATE OR REPLACE FUNCTION upwa_normalise_phone(p_value TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN d = '' THEN ''
    WHEN d LIKE '234%' AND length(d) >= 13 THEN d
    WHEN d LIKE '0%' AND length(d) = 11 THEN '234' || substr(d, 2)
    ELSE d
  END
  FROM (SELECT regexp_replace(coalesce(p_value, ''), '[^0-9]', '', 'g') AS d) s;
$$;

CREATE OR REPLACE FUNCTION upwa_import_guardians(p_job_id UUID, p_division_id UUID, p_records JSONB)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_job data_import_jobs%ROWTYPE;
  v_record JSONB;
  v_phone TEXT;
  v_id UUID;
  v_matched INTEGER := 0;
  v_total INTEGER;
BEGIN
  IF NOT upwa_has_permission('registry.manage', p_division_id) THEN RAISE EXCEPTION 'Permission denied'; END IF;
  SELECT * INTO v_job FROM data_import_jobs WHERE id = p_job_id AND division_id = p_division_id
    AND imported_by = auth.uid() AND entity_type = 'GUARDIANS' AND status = 'PREVIEW' FOR UPDATE;
  IF NOT FOUND OR v_job.error_rows > 0 OR v_job.total_rows <> jsonb_array_length(p_records) THEN
    RAISE EXCEPTION 'The import preview is invalid, stale, or contains errors';
  END IF;
  v_total := jsonb_array_length(p_records);

  FOR v_record IN SELECT value FROM jsonb_array_elements(p_records)
  LOOP
    v_phone := upwa_normalise_phone(v_record->>'phone');
    IF v_phone = '' THEN RAISE EXCEPTION 'A guardian row has no usable phone number'; END IF;

    SELECT id INTO v_id FROM guardians WHERE upwa_normalise_phone(phone) = v_phone LIMIT 1;
    IF v_id IS NULL THEN
      INSERT INTO guardians (full_name, email, phone)
      VALUES (
        trim(v_record->>'full_name'),
        nullif(lower(trim(v_record->>'email')), ''),
        trim(v_record->>'phone')
      )
      RETURNING id INTO v_id;
    ELSE
      -- Never overwrite an adult already on file; count it as matched instead.
      v_matched := v_matched + 1;
    END IF;
  END LOOP;

  UPDATE data_import_jobs
  SET status = 'COMPLETED', inserted_rows = v_total - v_matched, duplicate_rows = v_matched, completed_at = now()
  WHERE id = v_job.id;
  RETURN v_total - v_matched;
END;
$$;
GRANT EXECUTE ON FUNCTION upwa_import_guardians(UUID, UUID, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION upwa_import_family_links(p_job_id UUID, p_division_id UUID, p_records JSONB)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_job data_import_jobs%ROWTYPE;
  v_record JSONB;
  v_student_id UUID;
  v_guardian_id UUID;
  v_phone TEXT;
  v_inserted INTEGER := 0;
  v_matched INTEGER := 0;
  v_total INTEGER;
BEGIN
  IF NOT upwa_has_permission('registry.manage', p_division_id) THEN RAISE EXCEPTION 'Permission denied'; END IF;
  SELECT * INTO v_job FROM data_import_jobs WHERE id = p_job_id AND division_id = p_division_id
    AND imported_by = auth.uid() AND entity_type = 'FAMILY_LINKS' AND status = 'PREVIEW' FOR UPDATE;
  IF NOT FOUND OR v_job.error_rows > 0 OR v_job.total_rows <> jsonb_array_length(p_records) THEN
    RAISE EXCEPTION 'The import preview is invalid, stale, or contains errors';
  END IF;
  v_total := jsonb_array_length(p_records);

  FOR v_record IN SELECT value FROM jsonb_array_elements(p_records)
  LOOP
    SELECT id INTO v_student_id FROM students
      WHERE lower(admission_number) = lower(trim(v_record->>'admission_number'))
        AND current_division_id = p_division_id;
    IF v_student_id IS NULL THEN RAISE EXCEPTION 'A pupil in the preview is not in this division'; END IF;

    v_phone := upwa_normalise_phone(v_record->>'guardian_phone');
    SELECT id INTO v_guardian_id FROM guardians WHERE upwa_normalise_phone(phone) = v_phone LIMIT 1;
    IF v_guardian_id IS NULL THEN
      RAISE EXCEPTION 'A guardian in the preview is not on file; import guardians before links';
    END IF;

    INSERT INTO student_guardians (student_id, guardian_id, relationship, is_primary_payer, can_authorize_pickup)
    VALUES (
      v_student_id,
      v_guardian_id,
      coalesce(nullif(trim(v_record->>'relationship'), ''), 'Guardian'),
      lower(trim(coalesce(v_record->>'is_primary_payer', 'NO'))) IN ('yes', 'y', 'true', '1'),
      lower(trim(coalesce(v_record->>'can_authorize_pickup', 'YES'))) IN ('yes', 'y', 'true', '1')
    )
    ON CONFLICT (student_id, guardian_id) DO NOTHING;

    IF FOUND THEN v_inserted := v_inserted + 1; ELSE v_matched := v_matched + 1; END IF;
  END LOOP;

  UPDATE data_import_jobs
  SET status = 'COMPLETED', inserted_rows = v_inserted, duplicate_rows = v_matched, completed_at = now()
  WHERE id = v_job.id;
  RETURN v_inserted;
END;
$$;
GRANT EXECUTE ON FUNCTION upwa_import_family_links(UUID, UUID, JSONB) TO authenticated;
