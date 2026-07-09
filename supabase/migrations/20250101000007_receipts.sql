create table public.receipts (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  branch_id uuid references public.store_branches(id) on delete set null,
  image_url text not null,
  ocr_status text not null default 'pending'
    check (ocr_status in ('pending', 'processing', 'completed', 'failed')),
  ocr_raw jsonb,
  total_amount numeric(10, 2),
  purchased_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.receipts is
  'Uploaded receipt photos. The ocr-receipt Edge Function reads image_url, calls a vision/OCR model, and writes structured line items to ocr_raw. The user then confirms which lines become prices rows (see prices.receipt_id) — OCR output is never auto-published.';

create index receipts_user_idx on public.receipts (user_id, created_at desc);
create index receipts_ocr_status_idx on public.receipts (ocr_status) where ocr_status in ('pending', 'processing');

-- Now that receipts exists, wire up the forward reference from prices.
alter table public.prices
  add constraint prices_receipt_id_fkey
  foreign key (receipt_id) references public.receipts(id) on delete set null;

create index prices_receipt_idx on public.prices (receipt_id) where receipt_id is not null;

alter table public.receipts enable row level security;

create policy "receipts_select_own_or_admin" on public.receipts for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "receipts_insert_own" on public.receipts for insert
  to authenticated
  with check (user_id = auth.uid());

-- Users can't hand-edit OCR results (that would defeat the point of OCR
-- verification); only the service-role Edge Function writes ocr_status/
-- ocr_raw, which bypasses RLS entirely. Admins retain visibility for
-- moderation via the select policy above.
