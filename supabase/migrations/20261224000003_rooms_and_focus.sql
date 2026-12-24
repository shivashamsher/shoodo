-- SHOODO 3/6: study rooms, the shared timer engine, chat and music

create table public.study_rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 300),
  room_type text not null default 'study' check (room_type in ('study', 'work', 'focus', 'couple', 'friends', 'group_goal')),
  visibility text not null default 'invite' check (visibility in ('private', 'invite', 'link')),
  max_participants int not null default 8 check (max_participants in (2, 4, 8, 15)),
  shared_goal text not null default '' check (char_length(shared_goal) <= 140),
  invite_code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (room_type <> 'couple' or max_participants = 2)
);
create index study_rooms_owner on public.study_rooms (owner_id);
create trigger rooms_touch before update on public.study_rooms
  for each row execute function private.touch_updated_at();

create table public.room_members (
  room_id uuid not null references public.study_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (room_id, user_id)
);
create index room_members_user on public.room_members (user_id) where left_at is null;

create table public.room_invites (
  room_id uuid not null references public.study_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index room_invites_user on public.room_invites (user_id);

create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.study_rooms (id) on delete set null,
  started_by uuid references public.profiles (id) on delete set null,
  session_type text not null check (session_type in ('focus', 'short_break', 'long_break')),
  duration_s int not null check (duration_s between 60 and 10800),
  started_at timestamptz not null,
  ended_at timestamptz,
  status text not null default 'running' check (status in ('running', 'completed', 'cancelled'))
);
create index focus_sessions_room on public.focus_sessions (room_id, started_at desc);

-- Live timer state. One per room, or one per user for solo focus.
-- Written only when someone acts, never per second.
create table public.timers (
  id uuid primary key default gen_random_uuid(),
  room_id uuid unique references public.study_rooms (id) on delete cascade,
  user_id uuid unique references public.profiles (id) on delete cascade,
  status text not null default 'idle' check (status in ('idle', 'running', 'paused')),
  session_type text not null default 'focus' check (session_type in ('focus', 'short_break', 'long_break')),
  duration_s int not null default 1500 check (duration_s between 60 and 10800),
  started_at timestamptz,
  paused_at timestamptz,
  accumulated_ms bigint not null default 0,
  revision int not null default 0,
  focus_min int not null default 25,
  break_min int not null default 5,
  long_break_min int not null default 15,
  focus_count int not null default 0,
  session_id uuid references public.focus_sessions (id) on delete set null,
  last_completed_id uuid,
  last_completed_type text,
  last_completed_s int,
  updated_by uuid references public.profiles (id) on delete set null,
  check (num_nonnulls(room_id, user_id) = 1),
  check ((status = 'running') = (started_at is not null))
);
create index timers_running on public.timers (started_at) where status = 'running';

create table public.focus_participants (
  session_id uuid not null references public.focus_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  credited_ms bigint not null default 0,
  last_seen_at timestamptz not null,
  primary key (session_id, user_id)
);
create index focus_participants_user on public.focus_participants (user_id, last_seen_at desc);

create table public.room_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.study_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  message text not null check (char_length(btrim(message)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index room_messages_room on public.room_messages (room_id, id desc);
create index room_messages_rate on public.room_messages (user_id, created_at desc);

create table public.room_music (
  room_id uuid primary key references public.study_rooms (id) on delete cascade,
  sound_id text not null default 'rain' check (sound_id in ('lofi', 'rain', 'cafe', 'brown', 'fire', 'forest', 'ocean')),
  playing boolean not null default false,
  started_at timestamptz,
  position_ms bigint not null default 0,
  updated_by uuid references public.profiles (id) on delete set null
);

create function private.is_member(rid uuid, uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.room_members m join public.study_rooms r on r.id = m.room_id
    where m.room_id = rid and m.user_id = uid and m.left_at is null and r.archived_at is null)
$$;

create function private.ms(t timestamptz) returns bigint
language sql immutable set search_path = '' as $$ select floor(extract(epoch from t) * 1000)::bigint $$;

---------------------------------------------------------------- timer engine

create function private.timer_json(t public.timers) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', t.id, 'room_id', t.room_id, 'status', t.status, 'session_type', t.session_type,
    'duration_s', t.duration_s, 'started_at_ms', private.ms(t.started_at),
    'accumulated_ms', t.accumulated_ms, 'revision', t.revision,
    'focus_min', t.focus_min, 'break_min', t.break_min, 'long_break_min', t.long_break_min,
    'focus_count', t.focus_count, 'last_completed_id', t.last_completed_id,
    'last_completed_type', t.last_completed_type, 'last_completed_s', t.last_completed_s,
    'updated_by', t.updated_by, 'server_now_ms', private.ms(private.now()))
$$;

-- Credits a participant for the running time since they were last seen.
-- In rooms, a gap of over five minutes means they had left, so it earns nothing.
create function private.credit(t public.timers, uid uuid, at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare seg_end timestamptz; upto timestamptz;
begin
  if t.status <> 'running' or t.session_id is null then return; end if;
  seg_end := t.started_at + make_interval(secs => (t.duration_s * 1000 - t.accumulated_ms) / 1000.0);
  upto := least(at, seg_end);
  update public.focus_participants p
     set credited_ms = p.credited_ms + case
           when t.room_id is not null and upto - p.last_seen_at > interval '5 minutes' then 0
           else greatest(0, private.ms(upto) - private.ms(greatest(p.last_seen_at, t.started_at))) end,
         last_seen_at = greatest(p.last_seen_at, at)
   where p.session_id = t.session_id and p.user_id = uid;
end $$;

-- Ends the current session once and books each person's time.
create function private.finish_session(t public.timers, p_status text, at timestamptz) returns public.timers
language plpgsql security definer set search_path = '' as $$
declare p record; s public.focus_sessions; done_focus boolean; nxt text; d date;
begin
  if t.session_id is null then return t; end if;
  for p in select user_id, last_seen_at from public.focus_participants where session_id = t.session_id loop
    -- Only people still around at the end are credited up to the end.
    if t.room_id is null or at - p.last_seen_at <= interval '5 minutes' then
      perform private.credit(t, p.user_id, at);
    end if;
  end loop;

  update public.focus_sessions set status = p_status, ended_at = at
   where id = t.session_id and status = 'running' returning * into s;
  if found and s.session_type = 'focus' then
    for p in select user_id, credited_ms from public.focus_participants
             where session_id = s.id and credited_ms >= 60000 order by user_id loop
      select greatest((s.started_at at time zone u.timezone)::date, u.closed_through + 1) into d
        from public.user_settings u where u.user_id = p.user_id;
      insert into public.daily_progress as dp (user_id, date, threshold, focus_seconds, pomodoros)
      select p.user_id, d, u.streak_threshold, p.credited_ms / 1000,
             case when p_status = 'completed' and p.credited_ms >= s.duration_s * 500 then 1 else 0 end
        from public.user_settings u where u.user_id = p.user_id
      on conflict (user_id, date) do update
        set focus_seconds = dp.focus_seconds + excluded.focus_seconds,
            pomodoros = dp.pomodoros + excluded.pomodoros, updated_at = private.now();
    end loop;
  end if;

  done_focus := p_status = 'completed' and t.session_type = 'focus';
  if p_status = 'completed' then
    t.last_completed_id := t.session_id;
    t.last_completed_type := t.session_type;
    t.last_completed_s := t.duration_s;
    if done_focus then t.focus_count := t.focus_count + 1; end if;
    nxt := case when not done_focus then 'focus'
                when t.focus_count % 4 = 0 then 'long_break' else 'short_break' end;
  else
    nxt := t.session_type;
  end if;
  t.session_type := nxt;
  t.duration_s := 60 * case nxt when 'focus' then t.focus_min when 'short_break' then t.break_min else t.long_break_min end;
  t.status := 'idle'; t.started_at := null; t.paused_at := null;
  t.accumulated_ms := 0; t.session_id := null; t.revision := t.revision + 1;
  return t;
end $$;

create function private.save_timer(t public.timers) returns void
language sql security definer set search_path = '' as $$
  update public.timers set status = t.status, session_type = t.session_type, duration_s = t.duration_s,
    started_at = t.started_at, paused_at = t.paused_at, accumulated_ms = t.accumulated_ms, revision = t.revision,
    focus_min = t.focus_min, break_min = t.break_min, long_break_min = t.long_break_min,
    focus_count = t.focus_count, session_id = t.session_id, last_completed_id = t.last_completed_id,
    last_completed_type = t.last_completed_type, last_completed_s = t.last_completed_s, updated_by = t.updated_by
  where id = t.id
$$;

-- Completes a session whose time has run out, dated at the moment it ran out.
create function private.settle_timer(t public.timers) returns public.timers
language plpgsql security definer set search_path = '' as $$
declare seg_end timestamptz;
begin
  if t.status = 'running' then
    seg_end := t.started_at + make_interval(secs => (t.duration_s * 1000 - t.accumulated_ms) / 1000.0);
    if private.now() >= seg_end then
      t := private.finish_session(t, 'completed', seg_end);
      perform private.save_timer(t);
    end if;
  end if;
  return t;
end $$;

create function private.lock_timer(p_timer uuid) returns public.timers
language plpgsql security definer set search_path = '' as $$
declare t public.timers;
begin
  select * into t from public.timers where id = p_timer for update;
  if not found or auth.uid() is null
     or not (t.user_id is not distinct from auth.uid() or (t.room_id is not null and private.is_member(t.room_id, auth.uid()))) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return t;
end $$;

-- p_revision is the state the caller was looking at. If someone else acted
-- first, nothing happens and the caller simply receives the newer state.
create function public.timer_command(p_timer uuid, p_action text, p_revision int,
  p_type text default null, p_focus_min int default null, p_break_min int default null, p_long_min int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.timers; n timestamptz := private.now(); uid uuid := auth.uid();
begin
  t := private.settle_timer(private.lock_timer(p_timer));
  if t.revision <> p_revision then return private.timer_json(t); end if;

  if p_action = 'configure' and t.status = 'idle' then
    if p_type is not null and p_type not in ('focus', 'short_break', 'long_break') then
      raise exception 'invalid_input' using errcode = '22023';
    end if;
    t.focus_min := least(180, greatest(1, coalesce(p_focus_min, t.focus_min)));
    t.break_min := least(60, greatest(1, coalesce(p_break_min, t.break_min)));
    t.long_break_min := least(60, greatest(1, coalesce(p_long_min, t.long_break_min)));
    t.session_type := coalesce(p_type, t.session_type);
    t.duration_s := 60 * case t.session_type when 'focus' then t.focus_min when 'short_break' then t.break_min else t.long_break_min end;
  elsif p_action = 'start' and t.status = 'idle' then
    insert into public.focus_sessions (room_id, started_by, session_type, duration_s, started_at)
      values (t.room_id, uid, t.session_type, t.duration_s, n) returning id into t.session_id;
    insert into public.focus_participants (session_id, user_id, last_seen_at) values (t.session_id, uid, n);
    t.status := 'running'; t.started_at := n; t.paused_at := null; t.accumulated_ms := 0;
  elsif p_action = 'pause' and t.status = 'running' then
    declare p uuid; begin
      for p in select user_id from public.focus_participants
        where session_id = t.session_id and (t.user_id is not null or n - last_seen_at <= interval '5 minutes')
      loop perform private.credit(t, p, n); end loop;
    end;
    t.accumulated_ms := t.accumulated_ms + private.ms(n) - private.ms(t.started_at);
    t.status := 'paused'; t.started_at := null; t.paused_at := n;
  elsif p_action = 'resume' and t.status = 'paused' then
    -- Whoever resumes is here; others count from their next check-in.
    insert into public.focus_participants (session_id, user_id, last_seen_at) values (t.session_id, uid, n)
      on conflict (session_id, user_id) do update set last_seen_at = n;
    t.status := 'running'; t.started_at := n; t.paused_at := null;
  elsif p_action = 'stop' and t.status <> 'idle' then
    t.updated_by := uid;
    t := private.finish_session(t, 'cancelled', n);
    perform private.save_timer(t);
    return private.timer_json(t);
  else
    return private.timer_json(t);
  end if;
  t.revision := t.revision + 1;
  t.updated_by := uid;
  perform private.save_timer(t);
  return private.timer_json(t);
end $$;

-- Called on join, every two minutes, and when the local countdown hits zero.
create function public.timer_checkin(p_timer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.timers; n timestamptz := private.now();
begin
  t := private.lock_timer(p_timer);
  if t.session_id is not null then
    perform private.credit(t, auth.uid(), n);
    insert into public.focus_participants (session_id, user_id, last_seen_at) values (t.session_id, auth.uid(), n)
      on conflict (session_id, user_id) do update set last_seen_at = greatest(focus_participants.last_seen_at, n);
  end if;
  t := private.settle_timer(t);
  return private.timer_json(t);
end $$;

create function public.get_my_timer() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.timers; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  insert into public.timers (user_id, focus_min, break_min, duration_s)
    select uid, default_focus_min, default_break_min, default_focus_min * 60 from public.user_settings where user_id = uid
    on conflict (user_id) do nothing;
  select * into t from public.timers where user_id = uid for update;
  return private.timer_json(private.settle_timer(t));
end $$;

create function private.sweep_timers() returns void
language plpgsql security definer set search_path = '' as $$
declare t public.timers;
begin
  for t in select * from public.timers where status = 'running'
    and started_at + make_interval(secs => (duration_s * 1000 - accumulated_ms) / 1000.0) < private.now() - interval '30 seconds'
    for update skip locked
  loop perform private.settle_timer(t); end loop;
end $$;

---------------------------------------------------------------- realtime
-- room:<id>  server to client only. Members cannot forge timer or chat events.
-- live:<id>  presence and quick reactions, sent by members.

create function private.can_use_topic(topic text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if topic !~ '^(room|live):[0-9a-f-]{36}$' then return false; end if;
  return private.is_member(split_part(topic, ':', 2)::uuid, auth.uid());
end $$;

create policy "room members receive" on realtime.messages for select to authenticated
  using (private.can_use_topic((select realtime.topic())));
create policy "room members send live events" on realtime.messages for insert to authenticated
  with check ((select realtime.topic()) like 'live:%' and private.can_use_topic((select realtime.topic())));

create function private.broadcast(rid uuid, evt text, payload jsonb) returns void
language sql security definer set search_path = '' as $$
  select realtime.send(payload, evt, 'room:' || rid::text, true)
$$;

create function private.timers_broadcast() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.room_id is not null and new.revision <> old.revision then
    perform private.broadcast(new.room_id, 'timer', private.timer_json(new));
  end if;
  return null;
end $$;
create trigger timers_broadcast after update on public.timers for each row execute function private.timers_broadcast();

create function private.music_json(m public.room_music) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('sound_id', m.sound_id, 'playing', m.playing, 'started_at_ms', private.ms(m.started_at),
    'position_ms', m.position_ms, 'server_now_ms', private.ms(private.now()))
$$;

create function private.music_broadcast() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.broadcast(new.room_id, 'music', private.music_json(new));
  return null;
end $$;
create trigger music_broadcast after update on public.room_music for each row execute function private.music_broadcast();

create function private.message_broadcast() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.broadcast(new.room_id, 'message',
    jsonb_build_object('id', new.id, 'user_id', new.user_id, 'message', new.message, 'created_at', new.created_at));
  return null;
end $$;
create trigger message_broadcast after insert on public.room_messages for each row execute function private.message_broadcast();

create function private.room_broadcast() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.broadcast(case when tg_table_name = 'study_rooms' then (to_jsonb(new) ->> 'id')::uuid
                                 else (to_jsonb(new) ->> 'room_id')::uuid end, 'room', '{}');
  return null;
end $$;
create trigger rooms_broadcast after update on public.study_rooms for each row execute function private.room_broadcast();
create trigger members_broadcast after insert or update on public.room_members for each row execute function private.room_broadcast();

create function private.focus_task_broadcast() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.broadcast(m.room_id, 'room', '{}') from public.room_members m
    where m.user_id = new.user_id and m.left_at is null;
  return null;
end $$;
create trigger focus_task_broadcast after update of focus_task_id on public.user_settings
  for each row when (old.focus_task_id is distinct from new.focus_task_id) execute function private.focus_task_broadcast();

---------------------------------------------------------------- ownership
-- Runs however a membership ends: leaving, removal, or account deletion.
create function private.after_member_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
declare heir uuid;
begin
  if tg_op = 'UPDATE' and (new.left_at is null or old.left_at is not null) then return null; end if;
  perform 1 from public.study_rooms where id = old.room_id for update;
  if not found then return null; end if;
  if exists (select 1 from public.room_members where room_id = old.room_id and left_at is null and role = 'owner') then return null; end if;
  select user_id into heir from public.room_members
    where room_id = old.room_id and left_at is null order by joined_at, user_id limit 1;
  if heir is null then
    update public.study_rooms set archived_at = coalesce(archived_at, private.now()) where id = old.room_id;
  else
    update public.room_members set role = 'owner' where room_id = old.room_id and user_id = heir;
    update public.study_rooms set owner_id = heir where id = old.room_id;
  end if;
  return null;
end $$;
create trigger member_left after update of left_at on public.room_members for each row execute function private.after_member_gone();
create trigger member_deleted after delete on public.room_members for each row execute function private.after_member_gone();

alter table public.study_rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_invites enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.focus_participants enable row level security;
alter table public.timers enable row level security;
alter table public.room_messages enable row level security;
alter table public.room_music enable row level security;

create policy "members read room" on public.study_rooms for select to authenticated using (private.is_member(id, (select auth.uid())));
create policy "members read members" on public.room_members for select to authenticated using (private.is_member(room_id, (select auth.uid())));
create policy "own invites: read" on public.room_invites for select to authenticated using (user_id = (select auth.uid()));
create policy "members read timer" on public.timers for select to authenticated
  using (user_id = (select auth.uid()) or private.is_member(room_id, (select auth.uid())));
create policy "own participation: read" on public.focus_participants for select to authenticated using (user_id = (select auth.uid()));
create policy "members read sessions" on public.focus_sessions for select to authenticated
  using (started_by = (select auth.uid()) or private.is_member(room_id, (select auth.uid())));
create policy "members read messages" on public.room_messages for select to authenticated using (private.is_member(room_id, (select auth.uid())));
create policy "members read music" on public.room_music for select to authenticated using (private.is_member(room_id, (select auth.uid())));
