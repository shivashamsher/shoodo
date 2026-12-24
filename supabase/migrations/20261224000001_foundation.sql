-- SHOODO 1/6: identity, settings, shared helpers
-- `private` is never exposed through the API. Everything a client may call lives in `public`.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- The single clock for all business rules. Tests move time with `shoodo.now`;
-- API clients cannot set it because set_config is not exposed.
create function private.now() returns timestamptz
language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('shoodo.now', true), '')::timestamptz, now())
$$;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := private.now();
  return new;
end $$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 50),
  avatar_url text check (char_length(avatar_url) <= 500),
  bio text not null default '' check (char_length(bio) <= 200),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_username_prefix on public.profiles (username text_pattern_ops);
create index profiles_name_prefix on public.profiles (lower(display_name) text_pattern_ops);

create table public.user_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  timezone text not null default 'UTC',
  streak_threshold int not null default 75 check (streak_threshold in (70, 75, 80, 90, 100)),
  share_progress boolean not null default true,
  task_visibility text not null default 'titles' check (task_visibility in ('titles', 'counts', 'none')),
  share_focus boolean not null default true,
  notify_streak boolean not null default true,
  notify_friends boolean not null default true,
  notify_challenges boolean not null default true,
  notify_rooms boolean not null default true,
  default_focus_min int not null default 25 check (default_focus_min between 1 and 180),
  default_break_min int not null default 5 check (default_break_min between 1 and 60),
  default_room_type text not null default 'study'
    check (default_room_type in ('study', 'work', 'focus', 'couple', 'friends', 'group_goal')),
  default_room_max int not null default 8 check (default_room_max in (2, 4, 8, 15)),
  focus_task_id uuid,
  -- Days up to and including this local date can never change again.
  closed_through date not null default '-infinity',
  -- Last local date whose achievements and activity were processed.
  processed_through date,
  updated_at timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- The user's current day. Never moves backwards, even when they travel west.
create function private.local_today(uid uuid) returns date
language sql stable security definer set search_path = '' as $$
  select greatest((private.now() at time zone s.timezone)::date, s.closed_through + 1)
  from public.user_settings s where s.user_id = uid
$$;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tz text := coalesce(new.raw_user_meta_data ->> 'timezone', 'UTC');
  nm text := btrim(coalesce(new.raw_user_meta_data ->> 'display_name', ''));
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = tz) then tz := 'UTC'; end if;
  if nm = '' then nm := 'New member'; end if;
  insert into public.profiles (id, username, display_name)
  values (new.id, 'u_' || substr(replace(new.id::text, '-', ''), 1, 16), left(nm, 50));
  insert into public.user_settings (user_id, timezone) values (new.id, tz);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.settings_before_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare old_today date;
begin
  if new.timezone is distinct from old.timezone then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
      raise exception 'invalid_timezone' using errcode = '22023';
    end if;
    old_today := greatest((private.now() at time zone old.timezone)::date, old.closed_through + 1);
    new.closed_through := greatest(old.closed_through, old_today - 1);
  end if;
  new.updated_at := private.now();
  return new;
end $$;

create trigger settings_before_update before update on public.user_settings
  for each row execute function private.settings_before_update();

create function public.complete_onboarding(p_username text, p_display_name text, p_timezone text, p_threshold int)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  update public.profiles
     set username = lower(btrim(p_username)), display_name = btrim(p_display_name),
         onboarded_at = coalesce(onboarded_at, private.now())
   where id = uid;
  update public.user_settings set timezone = p_timezone, streak_threshold = p_threshold where user_id = uid;
end $$;

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;

create policy "own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own settings: read" on public.user_settings for select to authenticated using (user_id = (select auth.uid()));
create policy "own settings: update" on public.user_settings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Avatars: public to view, each user writes only inside their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;
create policy "avatars: read own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
