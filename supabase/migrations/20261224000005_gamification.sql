-- SHOODO 5/6: achievements, challenges, day closing, page queries

create table public.achievements (
  id text primary key,
  name text not null,
  description text not null,
  sort int not null
);
insert into public.achievements values
  ('perfect_day', 'Perfect day', 'Finish every task you planned for a day.', 1),
  ('streak_7', 'One week strong', 'Reach a 7-day streak.', 2),
  ('perfect_week', 'Perfect week', 'Finish everything, seven days running.', 3),
  ('streak_30', 'A month of days', 'Reach a 30-day streak.', 4),
  ('streak_100', 'Hundred', 'Reach a 100-day streak.', 5),
  ('streak_365', 'Full circle', 'Reach a 365-day streak.', 6),
  ('tasks_100', 'Century', 'Complete 100 tasks.', 7),
  ('first_challenge', 'In it together', 'Finish your first challenge.', 8),
  ('comeback', 'Comeback', 'Build a 3-day streak again after losing one.', 9);

create table public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id text not null references public.achievements (id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  kind text not null check (kind in ('secured_days', 'tasks', 'focus_minutes')),
  target int not null check (target between 1 and 100000),
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on - starts_on <= 365),
  check (kind <> 'secured_days' or target <= ends_on - starts_on + 1)
);
create table public.challenge_members (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (challenge_id, user_id)
);
create index challenge_members_user on public.challenge_members (user_id);
create index challenges_creator on public.challenges (creator_id);

create function private.award(uid uuid, aid text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_achievements (user_id, achievement_id, earned_at) values (uid, aid, private.now()) on conflict do nothing;
  if found then
    perform private.notify(uid, 'all', 'achievement', jsonb_build_object('achievement', aid), null, 'ach:' || aid);
  end if;
end $$;

-- Progress is always computed from the daily rows, never stored or accepted from a client.
create function private.challenge_progress(c public.challenges, uid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(case c.kind when 'secured_days' then count(*) filter (where streak_eligible)
    when 'tasks' then sum(completed_tasks) else sum(focus_seconds) / 60 end, 0)::int
  from public.daily_progress where user_id = uid and date between c.starts_on and least(c.ends_on, private.local_today(uid))
$$;

create function private.check_challenges(uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.challenges; o uuid;
begin
  for c in select x.* from public.challenges x join public.challenge_members m on m.challenge_id = x.id
    where m.user_id = uid and m.completed_at is null and x.starts_on <= private.local_today(uid)
  loop
    if private.challenge_progress(c, uid) >= c.target then
      update public.challenge_members set completed_at = private.now() where challenge_id = c.id and user_id = uid and completed_at is null;
      if found then
        perform private.award(uid, 'first_challenge');
        perform private.log_activity(uid, 'challenge_completed', jsonb_build_object('challenge', c.name), 'chdone:' || c.id);
        for o in select user_id from public.challenge_members where challenge_id = c.id and user_id <> uid loop
          perform private.notify(o, 'challenges', 'challenge_completed', jsonb_build_object('challenge', c.name), uid, 'chdone:' || c.id || uid);
        end loop;
      end if;
    end if;
  end loop;
end $$;

-- Settles finished days exactly once. Streak and perfect-day rewards wait for the day
-- to end because a day can still be un-secured until midnight. Streak numbers
-- themselves never depend on this having run.
create function private.close_days(uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.user_settings; today date; p record; r record; f uuid;
begin
  select * into s from public.user_settings where user_id = uid for update;
  if not found then return; end if;
  today := private.local_today(uid);
  if s.processed_through is not null and s.processed_through >= today - 1 then return; end if;

  for p in select date from public.daily_progress where user_id = uid and is_perfect
    and date < today and date > coalesce(s.processed_through, '-infinity') order by date
  loop
    perform private.award(uid, 'perfect_day');
    perform private.log_activity(uid, 'perfect_day', '{}', 'perfect:' || p.date);
    if (select count(*) from public.daily_progress where user_id = uid and is_perfect and date between p.date - 6 and p.date) = 7 then
      perform private.award(uid, 'perfect_week');
    end if;
  end loop;

  for r in select x.days, x.first_day, m.n from private.streak_runs(uid, today - 1) x
    cross join (values (7), (30), (100), (365)) m (n) where x.days >= m.n
  loop
    perform private.award(uid, 'streak_' || r.n);
    if not exists (select 1 from public.activity_events where user_id = uid and dedupe_key = 'streak:' || r.n || ':' || r.first_day) then
      perform private.log_activity(uid, 'streak', jsonb_build_object('days', r.n), 'streak:' || r.n || ':' || r.first_day);
      for f in select private.friend_ids(uid) loop
        if s.share_progress then
          perform private.notify(f, 'friends', 'friend_streak', jsonb_build_object('days', r.n), uid, 'fstreak:' || uid || r.n || r.first_day);
        end if;
      end loop;
    end if;
  end loop;

  if (select count(*) from private.streak_runs(uid, today - 1) where days >= 3) >= 2 then perform private.award(uid, 'comeback'); end if;
  update public.user_settings set processed_through = today - 1 where user_id = uid;
end $$;

create function private.progress_after_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_challenges(new.user_id);
  if new.completed_tasks > old.completed_tasks
     and not exists (select 1 from public.user_achievements where user_id = new.user_id and achievement_id = 'tasks_100')
     and (select count(*) from public.tasks where user_id = new.user_id and completed) >= 100 then
    perform private.award(new.user_id, 'tasks_100');
    perform private.log_activity(new.user_id, 'tasks', '{"count": 100}', 'tasks:100');
  end if;
  return null;
end $$;
create trigger progress_after_change after update on public.daily_progress
  for each row when (old.completed_tasks <> new.completed_tasks or old.total_tasks <> new.total_tasks or old.focus_seconds <> new.focus_seconds)
  execute function private.progress_after_change();

create function private.challenge_json(c public.challenges, me uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'kind', c.kind, 'target', c.target, 'starts_on', c.starts_on, 'ends_on', c.ends_on,
    'creator_id', c.creator_id, 'today', private.local_today(me),
    'joined', exists (select 1 from public.challenge_members where challenge_id = c.id and user_id = me),
    'members', (select coalesce(jsonb_agg(private.person_json(m.user_id) || jsonb_build_object(
        'progress', private.challenge_progress(c, m.user_id), 'completed', m.completed_at is not null) order by m.joined_at), '[]')
      from public.challenge_members m where m.challenge_id = c.id))
$$;

create function public.create_challenge(p_name text, p_kind text, p_target int, p_days int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); cid uuid; d date := private.local_today(me); f uuid;
begin
  if p_days not between 1 and 366 then raise exception 'invalid_input' using errcode = '22023'; end if;
  if (select count(*) from public.challenges where creator_id = me and ends_on >= d) >= 10 then
    raise exception 'too_many_challenges' using errcode = 'P0001';
  end if;
  insert into public.challenges (creator_id, name, kind, target, starts_on, ends_on)
    values (me, btrim(p_name), p_kind, p_target, d, d + p_days - 1) returning id into cid;
  insert into public.challenge_members (challenge_id, user_id) values (cid, me);
  perform private.check_challenges(me);
  for f in select private.friend_ids(me) loop
    perform private.notify(f, 'challenges', 'challenge_new', jsonb_build_object('challenge', btrim(p_name)), me, 'chnew:' || cid);
  end loop;
  return cid;
end $$;

create function public.join_challenge(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); c public.challenges;
begin
  select * into c from public.challenges where id = p_id for update;
  if not found or not private.are_friends(me, c.creator_id) or c.ends_on < private.local_today(me) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if (select count(*) from public.challenge_members where challenge_id = p_id) >= 50 then
    raise exception 'challenge_full' using errcode = 'P0001';
  end if;
  insert into public.challenge_members (challenge_id, user_id) values (p_id, me) on conflict do nothing;
  if found then
    perform private.log_activity(me, 'challenge_joined', jsonb_build_object('challenge', c.name), 'chjoin:' || c.id);
    perform private.notify(c.creator_id, 'challenges', 'challenge_joined', jsonb_build_object('challenge', c.name), me, 'chjoin:' || c.id || me);
    perform private.check_challenges(me);
  end if;
end $$;

-- The last person out removes the challenge.
create function public.leave_challenge(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.challenge_members where challenge_id = p_id and user_id = private.me();
  if found then
    delete from public.challenges c where c.id = p_id and not exists (select 1 from public.challenge_members where challenge_id = c.id);
  end if;
end $$;

create function public.get_challenges() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j), '[]') from (
    select private.challenge_json(c, private.me()) j from public.challenges c
    where exists (select 1 from public.challenge_members where challenge_id = c.id and user_id = private.me())
       or (c.ends_on >= private.local_today(private.me()) and c.creator_id in (select private.friend_ids(private.me())))
    order by c.ends_on desc, c.created_at desc limit 50) x
$$;

---------------------------------------------------------------- page queries

create function public.get_today() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.me(); d date;
begin
  perform private.close_days(me);
  d := private.local_today(me);
  return jsonb_build_object('day', private.day_json(me, d), 'streak', private.streak_json(me),
    'focus_task_id', (select focus_task_id from public.user_settings where user_id = me));
end $$;

create function public.get_friend(p_username text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.me(); uid uuid; s public.user_settings; d date;
begin
  select id into uid from public.profiles where username = lower(p_username);
  if uid is null or private.is_blocked(me, uid) or not (uid = me or private.are_friends(me, uid)) then return null; end if;
  select * into s from public.user_settings where user_id = uid;
  d := private.local_today(uid);
  return private.summary(uid) || jsonb_build_object(
    'bio', (select bio from public.profiles where id = uid),
    'task_visibility', case when s.share_progress then s.task_visibility else 'none' end,
    -- Only these four fields. Descriptions and private tasks never leave the owner's account.
    'tasks', case when s.share_progress and s.task_visibility = 'titles' then
      (select coalesce(jsonb_agg(jsonb_build_object('title', title, 'completed', completed, 'category', category, 'priority', priority)
         order by completed, created_at), '[]') from public.tasks where user_id = uid and due_date = d and not is_private) end,
    'achievements', case when s.share_progress then
      (select coalesce(jsonb_agg(z.j), '[]') from (select jsonb_build_object('id', a.id, 'name', a.name, 'earned_at', u.earned_at) j
         from public.user_achievements u join public.achievements a on a.id = u.achievement_id
         where u.user_id = uid order by u.earned_at desc limit 5) z) end);
end $$;

create function public.get_notifications(p_before timestamptz default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j), '[]') from (
    select jsonb_build_object('id', n.id, 'kind', n.kind, 'data', n.data, 'read', n.read_at is not null, 'created_at', n.created_at,
      'actor', private.person_json(n.actor_id)) j
    from public.notifications n where n.user_id = private.me() and (p_before is null or n.created_at < p_before)
    order by n.created_at desc limit 30) x
$$;

create function public.mark_notifications_read() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = private.now() where user_id = private.me() and read_at is null
$$;

-- Closes finished days for people who have not opened the app, and sends one
-- evening reminder (from 20:00 local time) to anyone whose streak is at risk.
create function private.daily_maintenance() returns void
language plpgsql security definer set search_path = '' as $$
declare u record; day jsonb; cur int;
begin
  for u in select user_id, processed_through, (private.now() at time zone timezone) as lt from public.user_settings
    where processed_through is null or processed_through < private.local_today(user_id) - 1
       or (private.now() at time zone timezone)::time >= '20:00'
  loop
    perform private.close_days(u.user_id);
    if u.lt::time >= '20:00' then
      day := private.day_json(u.user_id, private.local_today(u.user_id));
      if (day ->> 'total')::int > 0 and not (day ->> 'secured')::boolean then
        cur := (private.streak_json(u.user_id) ->> 'current')::int;
        perform private.notify(u.user_id, 'streak', 'streak_warning',
          jsonb_build_object('needed', day -> 'needed', 'current', cur), null, 'warn:' || (day ->> 'date'));
      end if;
    end if;
  end loop;
end $$;

alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
create policy "achievements: read" on public.achievements for select to authenticated using (true);
create policy "own achievements: read" on public.user_achievements for select to authenticated using (user_id = (select auth.uid()));
create policy "own challenge membership: read" on public.challenge_members for select to authenticated using (user_id = (select auth.uid()));
create policy "joined challenges: read" on public.challenges for select to authenticated
  using (exists (select 1 from public.challenge_members m where m.challenge_id = id and m.user_id = (select auth.uid())));
