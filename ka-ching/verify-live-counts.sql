-- Existing Capiq Development only. Aggregates, no customer rows or balances.
-- Confirm the exact dashboard project first: srylmabptotkxfsyrtgd.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';

SELECT current_setting('transaction_read_only') = 'on' AS read_only,
       statement_timestamp() AS observed_at_utc,
       (SELECT count(*) FROM public.debts) AS debts,
       (SELECT count(*) FROM public.debt_payments) AS debt_payments,
       (SELECT count(*) FROM public.debt_history) AS debt_history,
       (SELECT count(*) FROM public.finance_ledgers) AS finance_ledgers,
       (SELECT count(*) FROM public.finance_profile_memberships) AS memberships,
       (SELECT count(*) FROM public.debt_payments p
          WHERE NOT EXISTS (SELECT 1 FROM public.debts d WHERE d.id=p.debt_id)) AS orphan_payments,
       (SELECT count(*) FROM (
          SELECT debt_id,due_date FROM public.debt_payments
          GROUP BY debt_id,due_date HAVING count(*)>1
        ) repeated) AS duplicate_payment_keys;

-- This matrix does not identify any individual account; authenticate actual
-- CAPIQ and EISYA app sessions separately to verify their effective scope.
SELECT person AS profile,
       count(*) AS memberships,
       count(*) FILTER (WHERE can_manage) AS management_enabled
FROM public.finance_profile_memberships
GROUP BY person
ORDER BY person;

ROLLBACK;
