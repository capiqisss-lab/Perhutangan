-- PROPOSAL ONLY. Do not run without project-specific schema approval.
-- Adds one audit table and one RPC. Existing legacy DML grants are untouched.
BEGIN;

CREATE TABLE public.ka_ching_debt_payment_audit (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    actor_id uuid NOT NULL,
    debt_id uuid NOT NULL,
    payment_id uuid NOT NULL,
    installment_number integer NOT NULL CHECK (installment_number > 0),
    due_date date NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);
-- Keep the append-only record even if legacy parents/users are later removed.
-- No client table access; owner/DB administrators can inspect under separate authorization.
ALTER TABLE public.ka_ching_debt_payment_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ka_ching_debt_payment_audit FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.ka_ching_mark_debt_installment_paid(
    p_debt_id uuid,
    p_installment_number integer,
    p_expected_due_date date
)
RETURNS TABLE(payment_id uuid, due_date date, outcome text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
#variable_conflict use_column
DECLARE
    v_actor uuid := auth.uid();
    v_first_due date;
    v_months integer;
    v_month_start date;
    v_month_last date;
    v_due date;
    v_payment uuid;
BEGIN
    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Finance membership required' USING ERRCODE = '42501';
    END IF;

    -- Use the exact same membership key as current finance RLS.
    -- Lock authorized debt/schedule and membership through the transition.
    SELECT d.first_due_date, d.months INTO v_first_due, v_months
    FROM public.debts AS d
    JOIN public.finance_profile_memberships AS m
      ON m.person = d.person AND m.user_id = v_actor AND m.can_manage IS TRUE
    WHERE d.id = p_debt_id
    FOR NO KEY UPDATE OF d FOR SHARE OF m;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Finance membership required' USING ERRCODE = '42501';
    END IF;

    IF p_installment_number IS NULL OR p_installment_number < 1
       OR p_installment_number > v_months OR p_installment_number > 600
       OR v_first_due IS NULL OR NOT pg_catalog.isfinite(v_first_due)
    THEN
        RAISE EXCEPTION 'Invalid installment number or schedule' USING ERRCODE = '22023';
    END IF;

    -- February does not change the anchor day for subsequent months.
    v_month_start := (pg_catalog.date_trunc('month', v_first_due::timestamp)
        + pg_catalog.make_interval(months => p_installment_number - 1))::date;
    v_month_last := (v_month_start + interval '1 month' - interval '1 day')::date;
    v_due := v_month_start + (LEAST(EXTRACT(DAY FROM v_first_due)::integer,
                                  EXTRACT(DAY FROM v_month_last)::integer) - 1);

    IF v_due IS DISTINCT FROM p_expected_due_date THEN
        RAISE EXCEPTION 'Installment schedule changed; refresh first' USING ERRCODE = '40001';
    END IF;

    -- The unique debt_id/due_date key prevents duplicates under concurrent callers.
    -- Do not fabricate provenance for a payment already marked paid.
    INSERT INTO public.debt_payments AS current_payment (id, debt_id, due_date, paid)
    VALUES (pg_catalog.gen_random_uuid(), p_debt_id, v_due, true)
    ON CONFLICT (debt_id, due_date) DO UPDATE
       SET paid = true
       WHERE current_payment.paid IS DISTINCT FROM true
    RETURNING current_payment.id INTO v_payment;

    IF NOT FOUND THEN
        SELECT p.id INTO STRICT v_payment
        FROM public.debt_payments AS p
        WHERE p.debt_id = p_debt_id AND p.due_date = v_due AND p.paid IS TRUE;
        RETURN QUERY SELECT v_payment, v_due, 'already_paid'::text;
        RETURN;
    END IF;

    INSERT INTO public.ka_ching_debt_payment_audit
        (actor_id, debt_id, payment_id, installment_number, due_date)
    VALUES (v_actor, p_debt_id, v_payment, p_installment_number, v_due);
    RETURN QUERY SELECT v_payment, v_due, 'marked_paid'::text;
END;
$function$;

REVOKE ALL ON FUNCTION public.ka_ching_mark_debt_installment_paid(uuid, integer, date)
    FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ka_ching_mark_debt_installment_paid(uuid, integer, date)
    TO authenticated;

COMMIT;
