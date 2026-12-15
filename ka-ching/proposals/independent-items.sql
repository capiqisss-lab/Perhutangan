-- REVIEW ONLY: separate, additive Ka-Ching storage. Do not apply without approval.
-- No migration/backfill from legacy finance or browser demo data.
BEGIN;

CREATE TABLE public.ka_ching_items (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('budget', 'goal', 'recurring_commitment', 'to_buy')),
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
    -- Amounts are integer MYR minor units. For goals this is the target.
    amount_sen bigint NOT NULL CHECK (amount_sen BETWEEN 0 AND 100000000000),
    saved_sen bigint CHECK (saved_sen BETWEEN 0 AND 100000000000),
    cadence text CHECK (cadence IN ('weekly', 'monthly', 'yearly')),
    due_on date CHECK (due_on BETWEEN DATE '1900-01-01' AND DATE '2200-12-31'),
    is_done boolean,
    archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT ka_ching_item_fields CHECK (
        (kind = 'budget' AND amount_sen > 0 AND due_on IS NOT NULL
            AND extract(day from due_on) = 1 AND saved_sen IS NULL
            AND cadence IS NULL AND is_done IS NULL)
        OR
        (kind = 'goal' AND amount_sen > 0 AND saved_sen IS NOT NULL
            AND cadence IS NULL AND is_done IS NULL)
        OR
        (kind = 'recurring_commitment' AND amount_sen > 0 AND due_on IS NOT NULL
            AND cadence IS NOT NULL AND saved_sen IS NULL AND is_done IS NULL)
        OR
        (kind = 'to_buy' AND saved_sen IS NULL AND cadence IS NULL AND is_done IS NOT NULL)
    )
);

CREATE INDEX ka_ching_items_owner_active ON public.ka_ching_items (owner_id, kind, created_at)
    WHERE NOT archived;

ALTER TABLE public.ka_ching_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ka_ching_items FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.ka_ching_items TO authenticated;
-- Client chooses a stable UUID per create intent for safe retry; never supplies owner_id.
GRANT INSERT (id, kind, title, amount_sen, saved_sen, cadence, due_on, is_done)
    ON TABLE public.ka_ching_items TO authenticated;
GRANT UPDATE (title, amount_sen, saved_sen, cadence, due_on, is_done, archived)
    ON TABLE public.ka_ching_items TO authenticated;

CREATE POLICY ka_ching_items_read_self ON public.ka_ching_items
    FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY ka_ching_items_create_self ON public.ka_ching_items
    FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY ka_ching_items_update_self ON public.ka_ching_items
    FOR UPDATE TO authenticated
    USING (owner_id = (SELECT auth.uid()))
    WITH CHECK (owner_id = (SELECT auth.uid()));

-- No DELETE grant, no Supabase Realtime publication change, no profile-membership write.
-- Store recurrence rule/anchor only; never generate payment activity automatically.
-- Avoid blind retry on a UUID conflict: read own row and confirm the requested fields.
-- Later shared access requires separate design/approval and isolated role tests;
-- it must not reinterpret a private item as a legacy shared finance record.
COMMIT;
