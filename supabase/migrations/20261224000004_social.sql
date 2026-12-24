-- SHOODO 4/6: friends, blocking, friend-visible data, activity, leaderboard

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (sender_id <> receiver_id)
);
-- One row per pair, whoever asked first.
create unique index friendships_pair on public.friendships (least(sender_id, receiver_id), greatest(sender_id, receiver_id));
create index friendships_sender on public.friendships (sender_id, status);
create index friendships_receiver on public.friendships (receiver_id, status);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

create table public.activity_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  data jsonb not null default '{}',
  dedupe_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index activity_user on public.activity_events (user_id, id desc);

create function private.me() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  return auth.uid();
end $$;

create function private.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships where status = 'accepted'
    and least(sender_id, receiver_id) = least(a, b) and greatest(sender_id, receiver_id) = greatest(a, b))
$$;

create function private.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

create function private.friend_ids(uid uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select case when sender_id = uid then receiver_id else sender_id end
  from public.friendships where status = 'accepted' and (sender_id = uid or receiver_id = uid)
$$;

create function private.person_json(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', id, 'username', username, 'display_name', display_name, 'avatar_url', avatar_url)
  from public.profiles where id = uid
$$;

create function private.log_activity(uid uuid, p_kind text, p_data jsonb, p_dedupe text) returns void
language sql security definer set search_path = '' as $$
  insert into public.activity_events (user_id, kind, data, dedupe_key, created_at)
  values (uid, p_kind, p_data, p_dedupe, private.now()) on conflict (user_id, dedupe_key) do nothing
$$;

-- What someone is focusing on right now, or null. Respects their focus and task privacy.
create function private.focus_status(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('type', t.session_type,
      'task', (select case when k.is_private or s.task_visibility <> 'titles' then null else k.title end
               from public.tasks k where k.id = s.focus_task_id))
  from public.focus_participants p
  join public.timers t on t.session_id = p.session_id and t.status = 'running'
  join public.user_settings s on s.user_id = p.user_id and s.share_focus
  where p.user_id = uid and (t.user_id is not null or p.last_seen_at > private.now() - interval '5 minutes')
    and t.started_at + make_interval(secs => (t.duration_s * 1000 - t.accumulated_ms) / 1000.0) > private.now()
  limit 1
$$;

-- Productivity summary of one person. The caller must check friendship first.
create function private.summary(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.person_json(uid)
    || jsonb_build_object('shares_progress', s.share_progress, 'focus', private.focus_status(uid))
    || case when s.share_progress then
         private.streak_json(uid) || jsonb_build_object(
           'today', private.day_json(uid, private.local_today(uid)),
           'week_pct', private.week_pct(uid),
           'week_tasks', w.tasks, 'week_focus_seconds', w.secs, 'week_pomodoros', w.pomos)
       else '{}'::jsonb end
  from public.user_settings s
  cross join lateral (
    select coalesce(sum(completed_tasks), 0)::int tasks, coalesce(sum(focus_seconds), 0)::int secs, coalesce(sum(pomodoros), 0)::int pomos
    from public.daily_progress where user_id = uid and date between private.local_today(uid) - 6 and private.local_today(uid)) w
  where s.user_id = uid
$$;

create function public.search_users(q text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.me(); k text;
begin
  k := lower(btrim(ltrim(btrim(q), '@')));
  if char_length(k) < 2 then return '[]'; end if;
  k := replace(replace(replace(k, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return (select coalesce(jsonb_agg(x.j), '[]') from (
    select private.person_json(p.id) || jsonb_build_object('relation', case
        when f.status = 'accepted' then 'friend' when f.sender_id = me then 'sent' when f.receiver_id = me then 'received' else 'none' end,
        'friendship_id', f.id) j
    from public.profiles p
    left join public.friendships f on least(f.sender_id, f.receiver_id) = least(p.id, me) and greatest(f.sender_id, f.receiver_id) = greatest(p.id, me)
    where p.id <> me and p.onboarded_at is not null and (p.username like k or lower(p.display_name) like k)
      and not private.is_blocked(me, p.id)
    order by p.username limit 20) x);
end $$;

create function public.send_friend_request(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); f public.friendships;
begin
  if p_user = me or private.is_blocked(me, p_user) or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;
  if (select count(*) from public.friendships where sender_id = me and status = 'pending') >= 50 then
    raise exception 'too_many_requests' using errcode = 'P0001';
  end if;
  insert into public.friendships (sender_id, receiver_id) values (me, p_user) on conflict do nothing returning * into f;
  if found then
    perform private.notify(p_user, 'friends', 'friend_request', '{}', me, 'freq:' || f.id);
    return 'sent';
  end if;
  -- They had already asked us: asking back is accepting.
  update public.friendships set status = 'accepted', accepted_at = private.now()
    where sender_id = p_user and receiver_id = me and status = 'pending' returning * into f;
  if found then
    perform private.notify(p_user, 'friends', 'friend_accepted', '{}', me, 'facc:' || f.id);
    return 'friend';
  end if;
  return 'sent';
end $$;

create function public.respond_friend_request(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); f public.friendships;
begin
  select * into f from public.friendships where id = p_id and receiver_id = me and status = 'pending' for update;
  if not found then raise exception 'request_not_found' using errcode = 'P0002'; end if;
  if p_accept then
    update public.friendships set status = 'accepted', accepted_at = private.now() where id = p_id;
    perform private.notify(f.sender_id, 'friends', 'friend_accepted', '{}', me, 'facc:' || f.id);
  else
    delete from public.friendships where id = p_id;
  end if;
end $$;

-- Also cancels a request that is still pending.
create function public.remove_friend(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships where least(sender_id, receiver_id) = least(private.me(), p_user)
    and greatest(sender_id, receiver_id) = greatest(private.me(), p_user)
$$;

create function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.blocks (blocker_id, blocked_id) values (private.me(), p_user) on conflict do nothing;
  perform public.remove_friend(p_user);
end $$;

create function public.unblock_user(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.blocks where blocker_id = private.me() and blocked_id = p_user
$$;

create function public.get_friends() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'friends', (select coalesce(jsonb_agg(private.summary(i) order by private.person_json(i) ->> 'display_name'), '[]')
                from (select i from private.friend_ids(private.me()) i limit 200) z),
    'incoming', (select coalesce(jsonb_agg(private.person_json(sender_id) || jsonb_build_object('friendship_id', id) order by created_at desc), '[]')
                 from public.friendships where receiver_id = private.me() and status = 'pending'),
    'outgoing', (select coalesce(jsonb_agg(private.person_json(receiver_id) || jsonb_build_object('friendship_id', id) order by created_at desc), '[]')
                 from public.friendships where sender_id = private.me() and status = 'pending'),
    'blocked', (select coalesce(jsonb_agg(private.person_json(blocked_id)), '[]') from public.blocks where blocker_id = private.me()))
$$;

create function public.get_leaderboard() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j), '[]') from (
    select private.summary(i) j from (
      select private.me() i union select f from private.friend_ids(private.me()) f limit 200) z) x
  where (x.j ->> 'shares_progress')::boolean or x.j ->> 'id' = private.me()::text
$$;

create function public.get_activity(p_before bigint default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j), '[]') from (
    select jsonb_build_object('id', a.id, 'kind', a.kind, 'data', a.data, 'created_at', a.created_at, 'person', private.person_json(a.user_id)) j
    from public.activity_events a join public.user_settings s on s.user_id = a.user_id
    where (a.user_id = private.me() or (s.share_progress and a.user_id in (select private.friend_ids(private.me()))))
      and (p_before is null or a.id < p_before)
    order by a.id desc limit 15) x
$$;

alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.activity_events enable row level security;
create policy "own friendships: read" on public.friendships for select to authenticated
  using ((select auth.uid()) in (sender_id, receiver_id));
create policy "own blocks: read" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "own activity: read" on public.activity_events for select to authenticated using (user_id = (select auth.uid()));

---------------------------------------------------------------- room functions

create function private.room_card(r public.study_rooms) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'name', r.name, 'description', r.description, 'room_type', r.room_type,
    'visibility', r.visibility, 'max_participants', r.max_participants, 'owner_id', r.owner_id,
    'members', (select coalesce(jsonb_agg(private.person_json(m.user_id) order by m.joined_at), '[]')
                from public.room_members m where m.room_id = r.id and m.left_at is null),
    'timer_status', (select case when t.status = 'running' and t.started_at + make_interval(secs => (t.duration_s * 1000 - t.accumulated_ms) / 1000.0) <= private.now()
                      then 'idle' else t.status end from public.timers t where t.room_id = r.id),
    'timer_type', (select t.session_type from public.timers t where t.room_id = r.id))
$$;

-- Capacity is checked while holding the room row, so the last seat cannot be taken twice.
create function private.join_room(rid uuid, uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.study_rooms;
begin
  select * into r from public.study_rooms where id = rid and archived_at is null for update;
  if not found or private.is_blocked(uid, r.owner_id) then raise exception 'room_not_found' using errcode = 'P0002'; end if;
  if private.is_member(rid, uid) then return; end if;
  if (select count(*) from public.room_members where room_id = rid and left_at is null) >= r.max_participants then
    raise exception 'room_full' using errcode = 'P0001';
  end if;
  insert into public.room_members (room_id, user_id, joined_at) values (rid, uid, private.now())
    on conflict (room_id, user_id) do update set left_at = null, role = 'member', joined_at = private.now();
  delete from public.room_invites where room_id = rid and user_id = uid;
end $$;

create function public.create_room(p_name text, p_description text, p_type text, p_visibility text, p_max int, p_goal text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); rid uuid;
begin
  if (select count(*) from public.study_rooms where owner_id = me and archived_at is null) >= 20 then
    raise exception 'too_many_rooms' using errcode = 'P0001';
  end if;
  insert into public.study_rooms (owner_id, name, description, room_type, visibility, max_participants, shared_goal)
    values (me, btrim(p_name), btrim(p_description), p_type, p_visibility, case when p_type = 'couple' then 2 else p_max end, btrim(p_goal))
    returning id into rid;
  insert into public.room_members (room_id, user_id, role, joined_at) values (rid, me, 'owner', private.now());
  insert into public.timers (room_id, focus_min, break_min, duration_s)
    select rid, default_focus_min, default_break_min, default_focus_min * 60 from public.user_settings where user_id = me;
  insert into public.room_music (room_id) values (rid);
  return rid;
end $$;

create function private.assert_owner(rid uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.study_rooms where id = rid and owner_id = private.me() and archived_at is null) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end $$;

create function public.update_room(p_room uuid, p_name text, p_description text, p_visibility text, p_goal text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_owner(p_room);
  update public.study_rooms set name = btrim(p_name), description = btrim(p_description), visibility = p_visibility, shared_goal = btrim(p_goal),
    -- Closing link access retires links already shared.
    invite_code = case when visibility = 'link' and p_visibility <> 'link' then replace(gen_random_uuid()::text, '-', '') else invite_code end
  where id = p_room;
end $$;

create function public.archive_room(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_owner(p_room);
  update public.study_rooms set archived_at = private.now() where id = p_room;
end $$;

create function public.leave_room(p_room uuid) returns void
language sql security definer set search_path = '' as $$
  update public.room_members set left_at = private.now(), role = 'member'
  where room_id = p_room and user_id = private.me() and left_at is null
$$;

create function public.remove_room_member(p_room uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_owner(p_room);
  if p_user = private.me() then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.room_members set left_at = private.now(), role = 'member' where room_id = p_room and user_id = p_user and left_at is null;
end $$;

create function public.invite_to_room(p_room uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); r public.study_rooms;
begin
  select * into r from public.study_rooms where id = p_room;
  if not private.is_member(p_room, me) or (r.visibility = 'private' and r.owner_id <> me) or not private.are_friends(me, p_user) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if private.is_member(p_room, p_user) then return; end if;
  insert into public.room_invites (room_id, user_id, invited_by) values (p_room, p_user, me) on conflict do nothing;
  if found then
    delete from public.notifications where user_id = p_user and dedupe_key = 'room:' || p_room;
    perform private.notify(p_user, 'rooms', 'room_invite', jsonb_build_object('room_id', p_room, 'room', r.name), me, 'room:' || p_room);
  end if;
end $$;

create function public.respond_room_invite(p_room uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.room_invites where room_id = p_room and user_id = private.me()) then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;
  if p_accept then perform private.join_room(p_room, private.me());
  else delete from public.room_invites where room_id = p_room and user_id = private.me(); end if;
end $$;

create function public.preview_invite(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', r.name, 'room_type', r.room_type, 'owner', private.person_json(r.owner_id) ->> 'display_name',
    'members', (select count(*) from public.room_members where room_id = r.id and left_at is null), 'max', r.max_participants)
  from public.study_rooms r where r.invite_code = p_code and r.visibility = 'link' and r.archived_at is null
    and not private.is_blocked(private.me(), r.owner_id)
$$;

create function public.join_by_code(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  select id into rid from public.study_rooms where invite_code = p_code and visibility = 'link' and archived_at is null;
  if rid is null then raise exception 'room_not_found' using errcode = 'P0002'; end if;
  perform private.join_room(rid, private.me());
  return rid;
end $$;

create function public.get_rooms() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'rooms', (select coalesce(jsonb_agg(private.room_card(r) order by r.updated_at desc), '[]') from public.study_rooms r
              join public.room_members m on m.room_id = r.id and m.user_id = private.me() and m.left_at is null where r.archived_at is null),
    'invites', (select coalesce(jsonb_agg(private.room_card(r) || jsonb_build_object('invited_by', private.person_json(i.invited_by))), '[]')
                from public.room_invites i join public.study_rooms r on r.id = i.room_id and r.archived_at is null where i.user_id = private.me()))
$$;

create function public.get_room(p_room uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); r public.study_rooms; t public.timers; today date;
begin
  if not private.is_member(p_room, me) then return null; end if;
  select * into r from public.study_rooms where id = p_room;
  select * into t from public.timers where room_id = p_room for update;
  t := private.settle_timer(t);
  today := private.local_today(me);
  return private.room_card(r) || jsonb_build_object(
    'shared_goal', r.shared_goal,
    'invite_code', case when r.visibility = 'link' then r.invite_code end,
    'members', (select jsonb_agg(private.person_json(m.user_id) || jsonb_build_object('role', m.role,
        'focus_task', case when k.is_private and k.user_id <> me then 'Private task' else k.title end) order by m.joined_at)
      from public.room_members m join public.user_settings s on s.user_id = m.user_id
      left join public.tasks k on k.id = s.focus_task_id where m.room_id = p_room and m.left_at is null),
    'timer', private.timer_json(t),
    'music', (select private.music_json(x) from public.room_music x where x.room_id = p_room),
    'stats', (select jsonb_build_object(
        'sessions_today', count(*) filter (where (f.started_at at time zone s.timezone)::date = today),
        'seconds_today', coalesce(sum(f.duration_s) filter (where (f.started_at at time zone s.timezone)::date = today), 0),
        'sessions_total', count(*), 'seconds_total', coalesce(sum(f.duration_s), 0))
      from public.user_settings s left join public.focus_sessions f on f.room_id = p_room and f.status = 'completed' and f.session_type = 'focus'
      where s.user_id = me));
end $$;

create function public.get_messages(p_room uuid, p_before bigint default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.id), '[]') from (
    select m.id, jsonb_build_object('id', m.id, 'user_id', m.user_id, 'message', m.message, 'created_at', m.created_at, 'author', p.display_name) j
    from public.room_messages m join public.profiles p on p.id = m.user_id
    where m.room_id = p_room and private.is_member(p_room, private.me()) and (p_before is null or m.id < p_before)
    order by m.id desc limit 50) x
$$;

create function public.send_message(p_room uuid, p_message text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); mid bigint;
begin
  if not private.is_member(p_room, me) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select count(*) from public.room_messages where user_id = me and created_at > private.now() - interval '10 seconds') >= 8 then
    raise exception 'slow_down' using errcode = 'P0001';
  end if;
  insert into public.room_messages (room_id, user_id, message, created_at) values (p_room, me, btrim(p_message), private.now()) returning id into mid;
  return mid;
end $$;

create function public.set_room_music(p_room uuid, p_sound text, p_playing boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.room_music; n timestamptz := private.now();
begin
  if not private.is_member(p_room, private.me()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into m from public.room_music where room_id = p_room for update;
  if p_sound <> m.sound_id then m.position_ms := 0;
  elsif m.playing then m.position_ms := m.position_ms + private.ms(n) - private.ms(m.started_at); end if;
  update public.room_music set sound_id = p_sound, playing = p_playing, position_ms = m.position_ms,
    started_at = case when p_playing then n end, updated_by = private.me()
  where room_id = p_room returning * into m;
  return private.music_json(m);
end $$;
