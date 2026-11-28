-- Private, immutable source imports. Existing bank reconciliation and payment
-- records remain the source of truth; these RPCs do not confirm a parent claim.
CREATE TABLE statement_imports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reconciliation_id uuid NOT NULL UNIQUE REFERENCES bank_reconciliations(id),
 division_id uuid NOT NULL REFERENCES school_divisions(id),
 sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
 filename text NOT NULL,
 original_csv text NOT NULL CHECK (octet_length(original_csv) <= 2097152),
 imported_by uuid NOT NULL REFERENCES auth.users(id),
 imported_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(division_id, sha256)
);
ALTER TABLE statement_imports ENABLE ROW LEVEL SECURITY;
CREATE POLICY statement_import_read ON statement_imports FOR SELECT TO authenticated
 USING (upwa_has_permission('finance.read',division_id) OR upwa_has_permission('executive.read',division_id));
GRANT SELECT ON statement_imports TO authenticated;
-- All mutations are mediated by constrained, transactional functions.
REVOKE INSERT,UPDATE,DELETE ON bank_reconciliations,bank_statement_lines FROM authenticated;
CREATE UNIQUE INDEX bank_line_payment_once ON bank_statement_lines(matched_payment_id) WHERE matched_payment_id IS NOT NULL;

CREATE OR REPLACE FUNCTION upwa_import_statement(p_division uuid,p_account text,p_start date,p_end date,p_open numeric,p_close numeric,p_filename text,p_csv text,p_hash text,p_lines jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r uuid; line jsonb; total numeric;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(upwa_has_permission('finance.reconcile',p_division),false) THEN RAISE EXCEPTION 'Not authorised'; END IF;
 IF p_account IS NULL OR length(trim(p_account)) NOT BETWEEN 2 AND 120 OR p_end < p_start OR p_start IS NULL OR p_end IS NULL OR p_open IS NULL OR p_close IS NULL THEN RAISE EXCEPTION 'Invalid statement metadata'; END IF;
 IF jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'Invalid statement lines'; END IF;
 SELECT sum((x->>'amount')::numeric) INTO total FROM jsonb_array_elements(p_lines) x;
 IF round(p_open+total,2) <> round(p_close,2) THEN RAISE EXCEPTION 'Opening balance plus transactions must equal closing balance'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_division::text || trim(p_account),0));
 INSERT INTO bank_reconciliations(division_id,account_reference,period_start,period_end,opening_balance,closing_balance,prepared_by,status)
 VALUES(p_division,trim(p_account),p_start,p_end,p_open,p_close,auth.uid(),'IN_REVIEW') RETURNING id INTO r;
 INSERT INTO statement_imports(reconciliation_id,division_id,sha256,filename,original_csv,imported_by) VALUES(r,p_division,p_hash,left(p_filename,200),p_csv,auth.uid());
 FOR line IN SELECT * FROM jsonb_array_elements(p_lines) LOOP
  IF (line->>'date')::date NOT BETWEEN p_start AND p_end OR (line->>'amount')::numeric=0 OR length(trim(line->>'reference')) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION 'Invalid line'; END IF;
  -- Overlapping statements must not duplicate the same bank transaction.
  IF EXISTS(SELECT 1 FROM bank_statement_lines b JOIN bank_reconciliations h ON h.id=b.reconciliation_id WHERE h.division_id=p_division AND h.account_reference=trim(p_account) AND upper(trim(b.reference))=upper(trim(line->>'reference'))) THEN RAISE EXCEPTION 'Duplicate bank reference in an earlier statement'; END IF;
  INSERT INTO bank_statement_lines(reconciliation_id,transaction_date,description,reference,amount)
  VALUES(r,(line->>'date')::date,left(line->>'description',1000),trim(line->>'reference'),(line->>'amount')::numeric);
 END LOOP;
 RETURN r;
END $$;

CREATE TABLE reconciliation_decisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 division_id uuid NOT NULL REFERENCES school_divisions(id),
 line_id uuid NOT NULL REFERENCES bank_statement_lines(id),
 payment_id uuid NOT NULL REFERENCES payment_transactions(id),
 reviewer_id uuid NOT NULL REFERENCES auth.users(id),
 note text NOT NULL CHECK (length(trim(note)) BETWEEN 5 AND 1000),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE reconciliation_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY reconciliation_decisions_read ON reconciliation_decisions FOR SELECT TO authenticated USING(upwa_has_permission('finance.read',division_id) OR upwa_has_permission('executive.read',division_id));
GRANT SELECT ON reconciliation_decisions TO authenticated;
CREATE OR REPLACE FUNCTION upwa_match_statement_line(p_line uuid,p_payment uuid,p_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b bank_statement_lines; r bank_reconciliations; p payment_transactions;
BEGIN
 SELECT * INTO b FROM bank_statement_lines WHERE id=p_line FOR UPDATE;
 SELECT * INTO r FROM bank_reconciliations WHERE id=b.reconciliation_id FOR UPDATE;
 IF auth.uid() IS NULL OR NOT coalesce(upwa_has_permission('finance.reconcile',r.division_id),false) THEN RAISE EXCEPTION 'Not authorised'; END IF;
 SELECT * INTO p FROM payment_transactions WHERE id=p_payment FOR UPDATE;
 IF p.id IS NULL OR r.id IS NULL OR b.matched_payment_id IS NOT NULL OR r.status='RECONCILED' OR p.division_id<>r.division_id OR b.amount<=0 OR p.amount<>b.amount OR p.status<>'VERIFIED' THEN RAISE EXCEPTION 'Only unmatched positive credits and equal verified payments in the same division may be linked'; END IF;
 IF r.prepared_by=auth.uid() OR p.verified_by=auth.uid() THEN RAISE EXCEPTION 'An independent reviewer must approve this match'; END IF;
 IF length(trim(p_note)) NOT BETWEEN 5 AND 1000 OR p_note IS NULL THEN RAISE EXCEPTION 'A review note is required'; END IF;
 UPDATE bank_statement_lines SET matched_payment_id=p.id,matched_at=now(),matched_by=auth.uid() WHERE id=b.id;
 INSERT INTO reconciliation_decisions(division_id,line_id,payment_id,reviewer_id,note) VALUES(r.division_id,b.id,p.id,auth.uid(),p_note);
END $$;
REVOKE ALL ON FUNCTION upwa_import_statement(uuid,text,date,date,numeric,numeric,text,text,text,jsonb),upwa_match_statement_line(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION upwa_import_statement(uuid,text,date,date,numeric,numeric,text,text,text,jsonb),upwa_match_statement_line(uuid,uuid,text) TO authenticated;
CREATE POLICY reconciliation_executive_read ON bank_reconciliations FOR SELECT TO authenticated USING(upwa_has_permission('executive.read',division_id));
CREATE POLICY bank_lines_executive_read ON bank_statement_lines FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM bank_reconciliations r WHERE r.id=reconciliation_id AND upwa_has_permission('executive.read',r.division_id)));
