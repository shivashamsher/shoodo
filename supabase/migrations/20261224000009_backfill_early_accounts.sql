-- Gives a profile and settings to anyone who signed up before these tables existed.
-- Mirrors private.handle_new_user(), and does nothing for accounts that already have both.
insert into public.profiles (id, username, display_name)
select u.id, 'u_' || substr(replace(u.id::text, '-', ''), 1, 16),
  left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), 'New member'), 50)
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

insert into public.user_settings (user_id, timezone)
select u.id, coalesce((select z.name from pg_catalog.pg_timezone_names z where z.name = u.raw_user_meta_data ->> 'timezone' limit 1), 'UTC')
from auth.users u
where not exists (select 1 from public.user_settings s where s.user_id = u.id);
