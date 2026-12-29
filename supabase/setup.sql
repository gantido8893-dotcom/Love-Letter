-- Run in the Supabase dashboard → SQL Editor.
-- 1) Creates a public storage bucket for uploaded music & Polaroid images.
-- 2) Creates a public `cards` table for short share links (/#s=<id>) so
--    cards with long letters or multiple photos always fit in a QR code.

insert into storage.buckets (id, name, public, file_size_limit)
values ('card-music', 'card-music', true, 10485760)
on conflict (id) do update
set public = true, file_size_limit = 10485760;

drop policy if exists "Public read card music" on storage.objects;
create policy "Public read card music"
on storage.objects for select
using (bucket_id = 'card-music');

drop policy if exists "Upload card music" on storage.objects;
create policy "Upload card music"
on storage.objects for insert
with check (
  bucket_id = 'card-music'
  and (storage.foldername(name))[1] = 'uploads'
);

create table if not exists public.cards (
  id text primary key,
  config jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.cards enable row level security;

drop policy if exists "Public read cards" on public.cards;
create policy "Public read cards"
on public.cards for select
using (true);

drop policy if exists "Public insert cards" on public.cards;
create policy "Public insert cards"
on public.cards for insert
with check (
  char_length(id) between 6 and 24
  and char_length(config::text) <= 65536
);

-- Note: for a public deployment, consider restricting inserts to
-- authenticated users or adding rate limiting / a server-side signed upload.
