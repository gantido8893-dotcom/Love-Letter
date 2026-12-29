-- Run in the Supabase dashboard → SQL Editor.
-- Creates a public storage bucket for uploaded music and policies for
-- public playback + anonymous uploads from the admin dashboard.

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

-- Note: for a public deployment, consider restricting inserts to
-- authenticated users or adding rate limiting / a server-side signed upload.
