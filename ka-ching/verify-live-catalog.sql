
-- Metadata only. Run only on the verified existing Perhutangan project.
-- No table records, credentials, writes, or schema changes.
BEGIN TRANSACTION READ ONLY;

WITH scopes AS (
  SELECT c.oid, c.relname, c.relrowsecurity, c.relforcerowsecurity
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON c.relnamespace=n.oid
  WHERE n.nspname='public' AND c.relkind IN ('r','p')
    AND c.relname IN ('finance_profile_memberships','debts','debt_payments','debt_history','finance_ledgers')
)
SELECT s.relname,s.relrowsecurity,s.relforcerowsecurity,
       has_table_privilege('anon',s.oid,'SELECT') AS anon_select,
       has_table_privilege('anon',s.oid,'INSERT') AS anon_insert,
       has_table_privilege('anon',s.oid,'UPDATE') AS anon_update,
       has_table_privilege('anon',s.oid,'DELETE') AS anon_delete,
       has_table_privilege('authenticated',s.oid,'SELECT') AS authenticated_select,
       has_table_privilege('authenticated',s.oid,'INSERT') AS authenticated_insert,
       has_table_privilege('authenticated',s.oid,'UPDATE') AS authenticated_update,
       has_table_privilege('authenticated',s.oid,'DELETE') AS authenticated_delete,
       p.policyname,p.permissive,p.roles,p.cmd,p.qual,p.with_check
FROM scopes s
LEFT JOIN pg_catalog.pg_policies p ON p.tablename=s.relname AND p.schemaname='public'
ORDER BY s.relname,p.policyname;

SELECT table_name,column_name,data_type,is_nullable
FROM information_schema.columns
WHERE table_schema='public'
  AND table_name IN ('finance_profile_memberships','debts','debt_payments','debt_history','finance_ledgers')
ORDER BY table_name,ordinal_position;

SELECT c.relname,p.conname,p.contype,pg_catalog.pg_get_constraintdef(p.oid) AS definition
FROM pg_catalog.pg_constraint p
JOIN pg_catalog.pg_class c ON c.oid=p.conrelid
WHERE c.relnamespace='public'::regnamespace
  AND c.relname IN ('finance_profile_memberships','debts','debt_payments','debt_history','finance_ledgers')
ORDER BY c.relname,p.conname;

ROLLBACK;
