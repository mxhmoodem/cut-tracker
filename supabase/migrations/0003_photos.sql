-- Progress photos.
--
-- Photos live in Storage rather than in a table. They are the only thing the app
-- holds that is measured in megabytes, and none of the sync machinery is worth
-- paying for them: no row, no `updated_at`, no place in the last-write-wins
-- merge. A photo is written when you pick it and read when the Progress screen
-- opens, and that is the whole lifecycle.
--
-- The bucket is private. Every read goes through a signed URL the client mints
-- for itself, and the policies below decide whose folder it may mint one for:
-- the first path segment must be the caller's own user id, so an object path is
--
--   photos/<user id>/day-1.jpg
--
-- Uploads are re-encoded to bounded JPEG in the browser before they get here;
-- the size and mime limits are a backstop, not the mechanism.
--
-- Safe to re-run.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- One policy per verb rather than the `for all` shape the tables use: an insert
-- is checked by `with check` and a select by `using`, and spelling them out
-- separately is what makes that readable here.
do $$
declare
  v    text;
  own  text := $own$
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  $own$;
begin
  foreach v in array array['select', 'insert', 'update', 'delete'] loop
    execute format('drop policy if exists %I on storage.objects', 'photos_own_' || v);
  end loop;

  execute format(
    'create policy photos_own_select on storage.objects for select to authenticated using (%s)',
    own);
  execute format(
    'create policy photos_own_insert on storage.objects for insert to authenticated with check (%s)',
    own);
  execute format(
    'create policy photos_own_update on storage.objects for update to authenticated using (%s) with check (%s)',
    own, own);
  execute format(
    'create policy photos_own_delete on storage.objects for delete to authenticated using (%s)',
    own);
end $$;
