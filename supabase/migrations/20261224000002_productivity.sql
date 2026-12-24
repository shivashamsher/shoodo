-- SHOODO 2/6: tasks, daily progress, streaks

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 5000),
  category text not null default 'personal' check (category in ('study', 'work', 'personal', 'fitness', 'other')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_date date,
  is_private boolean not null default false,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_user_due on public.tasks (user_id, due_date);
create index tasks_user_open on public.tasks (user_id, created_at desc) where not completed;
create index tasks_user_done on public.tasks (user_id, completed_at desc) where completed;

alter table public.user_settings add constraint user_settings_focus_task_fk
  foreign key (focus_task_id) references public.tasks (id) on delete set null;

create table public.daily_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  date date not null,
  total_tasks int not null default 0,
  completed_tasks int not null default 0,
  threshold int not null default 75,
  completion_pct int not null generated always as
    (case when total_tasks = 0 then 0 else completed_tasks * 100 / total_tasks end) stored,
  streak_eligible boolean not null generated always as
    (total_tasks > 0 and completed_tasks * 100 >= threshold * total_tasks) stored,
  is_perfect boolean not null generated always as
    (total_tasks > 0 and completed_tasks = total_tasks) stored,
  focus_seconds int not null default 0,
  pomodoros int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete cascade,
  kind text not null,
  data jsonb not null default '{}',
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user on public.notifications (user_id, created_at desc);
create index notifications_unread on public.notifications (user_id) where read_at is null;

-- Creates a notification if the recipient's preferences allow that group.
create function private.notify(uid uuid, grp text, p_kind text, p_data jsonb, p_actor uuid, p_dedupe text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, actor_id, kind, data, dedupe_key, created_at)
  select uid, p_actor, p_kind, p_data, p_dedupe, private.now()
  from public.user_settings s
  where s.user_id = uid and case grp
    when 'streak' then s.notify_streak when 'friends' then s.notify_friends
    when 'challenges' then s.notify_challenges when 'rooms' then s.notify_rooms else true end
  on conflict (user_id, dedupe_key) do nothing
$$;

create function private.tasks_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.title := btrim(new.title);
  if tg_op = 'INSERT' then
    new.completed_at := case when new.completed then private.now() end;
  elsif new.completed is distinct from old.completed then
    new.completed_at := case when new.completed then private.now() end;
  else
    new.completed_at := old.completed_at;
  end if;
  new.updated_at := private.now();
  return new;
end $$;
create trigger tasks_before_write before insert or update on public.tasks
  for each row execute function private.tasks_before_write();

-- Recounts one day from the tasks themselves. Past days are frozen.
-- The day row is locked before counting, so two devices finishing tasks at the
-- same moment are serialised and the second count sees the first one's change.
create function private.refresh_day(uid uuid, d date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  today date;
  th int;
  was record;
  n int; c int;
begin
  select streak_threshold into th from public.user_settings where user_id = uid;
  if not found or d is null then return; end if;
  today := private.local_today(uid);
  if d < today then return; end if;

  insert into public.daily_progress (user_id, date, threshold) values (uid, d, th)
    on conflict (user_id, date) do nothing;
  select streak_eligible, is_perfect into was from public.daily_progress
    where user_id = uid and date = d for update;
  select count(*), count(*) filter (where completed) into n, c
    from public.tasks where user_id = uid and due_date = d;
  update public.daily_progress
     set total_tasks = n, completed_tasks = c, threshold = th, updated_at = private.now()
   where user_id = uid and date = d;

  if d = today and n > 0 then
    if c = n and not was.is_perfect then
      perform private.notify(uid, 'streak', 'perfect_day', jsonb_build_object('total', n), null, 'perfect:' || d);
    end if;
    if c * 100 >= th * n and not was.streak_eligible then
      perform private.notify(uid, 'streak', 'streak_secured', '{}', null, 'secured:' || d);
    end if;
  end if;
end $$;

create function private.tasks_after_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d date; uid uuid := coalesce(new.user_id, old.user_id);
begin
  -- Ordered, so concurrent moves between the same two days cannot deadlock.
  for d in
    select distinct x from unnest(array[
      case when tg_op <> 'INSERT' then old.due_date end,
      case when tg_op <> 'DELETE' then new.due_date end]) x
    where x is not null order by x
  loop
    perform private.refresh_day(uid, d);
  end loop;
  return null;
end $$;
create trigger tasks_after_write after insert or delete or update of completed, due_date on public.tasks
  for each row execute function private.tasks_after_write();

-- A new threshold applies from today onward.
create function private.settings_after_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d date;
begin
  for d in select date from public.daily_progress
    where user_id = new.user_id and date >= private.local_today(new.user_id) order by date
  loop perform private.refresh_day(new.user_id, d); end loop;
  perform private.refresh_day(new.user_id, private.local_today(new.user_id));
  return null;
end $$;
create trigger settings_after_update after update of streak_threshold, timezone on public.user_settings
  for each row when (old.streak_threshold is distinct from new.streak_threshold or old.timezone is distinct from new.timezone)
  execute function private.settings_after_update();

create function private.settings_check_focus_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.focus_task_id is not null and not exists
    (select 1 from public.tasks where id = new.focus_task_id and user_id = new.user_id) then
    raise exception 'task_not_found' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger settings_check_focus_task before update of focus_task_id on public.user_settings
  for each row execute function private.settings_check_focus_task();

-- Every run of successful days up to `as_of`. Nothing is ever incremented:
-- the streak is a pure function of the daily rows.
--   * a day with tasks that misses its threshold ends a run
--   * a day with no tasks pauses it; three empty days in a row end it
--   * `as_of` itself, if not successful yet, is still in play and is ignored
create function private.streak_runs(uid uuid, as_of date)
returns table (days int, first_day date, last_day date, is_current boolean)
language sql stable security definer set search_path = '' as $$
  with d as (
    select date, streak_eligible as ok from public.daily_progress
    where user_id = uid and total_tasks > 0 and date <= as_of
      and (date < as_of or streak_eligible)
  ), m as (
    select date, ok,
      case when ok and lag(ok) over w and date - lag(date) over w <= 3 then 0 else 1 end as brk
    from d window w as (order by date)
  ), g as (select date, ok, sum(brk) over (order by date) as grp from m)
  select count(*)::int, min(date), max(date),
    max(date) = (select max(date) from d) and as_of - max(date) <= 3
  from g where ok group by grp
$$;

create function private.streak_json(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (select private.local_today(uid) as today),
  r as (select x.* from t, private.streak_runs(uid, t.today) x)
  select jsonb_build_object(
    'current', coalesce((select days from r where is_current), 0),
    'best', coalesce((select max(days) from r), 0),
    'perfect_days', (select count(*) from public.daily_progress p, t
                      where p.user_id = uid and p.is_perfect and p.date <= t.today))
$$;

create function private.day_json(uid uuid, d date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'date', d,
    'total', coalesce(p.total_tasks, 0),
    'completed', coalesce(p.completed_tasks, 0),
    'pct', coalesce(p.completion_pct, 0),
    'threshold', coalesce(p.threshold, s.streak_threshold),
    'secured', coalesce(p.streak_eligible, false),
    'perfect', coalesce(p.is_perfect, false),
    'focus_seconds', coalesce(p.focus_seconds, 0),
    'pomodoros', coalesce(p.pomodoros, 0),
    -- ceil(threshold * total / 100) - completed, in integer arithmetic
    'needed', greatest(0, (coalesce(p.threshold, s.streak_threshold) * coalesce(p.total_tasks, 0) + 99) / 100
                          - coalesce(p.completed_tasks, 0)))
  from public.user_settings s
  left join public.daily_progress p on p.user_id = s.user_id and p.date = d
  where s.user_id = uid
$$;

create function private.week_pct(uid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(completed_tasks) * 100 / nullif(sum(total_tasks), 0), 0)::int
  from public.daily_progress
  where user_id = uid and date between private.local_today(uid) - 6 and private.local_today(uid)
$$;

alter table public.tasks enable row level security;
alter table public.daily_progress enable row level security;
alter table public.notifications enable row level security;

create policy "own tasks: read" on public.tasks for select to authenticated using (user_id = (select auth.uid()));
create policy "own tasks: insert" on public.tasks for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own tasks: update" on public.tasks for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own tasks: delete" on public.tasks for delete to authenticated using (user_id = (select auth.uid()));
create policy "own progress: read" on public.daily_progress for select to authenticated using (user_id = (select auth.uid()));
create policy "own notifications: read" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "own notifications: update" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own notifications: delete" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
