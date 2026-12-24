-- SHOODO 7: two privacy fixes found in review.

-- Avatars are stored as a path inside the owner's own storage folder, never as a URL.
-- A free-form URL would let someone point their avatar at an outside server and log
-- the address of every friend who views it.
update public.profiles set avatar_url = null where avatar_url !~ ('^' || id::text || '/avatar\.webp\?v=[0-9]{1,16}$');
alter table public.profiles add constraint profiles_avatar_path
  check (avatar_url is null or avatar_url ~ ('^' || id::text || '/avatar\.webp\?v=[0-9]{1,16}$'));

-- Rooms can include people who are not friends, so a focus task's title is only shown
-- when its owner shares titles and the task itself is not private.
create or replace function public.get_room(p_room uuid) returns jsonb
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
        'focus_task', case when k.user_id <> me and (k.is_private or s.task_visibility <> 'titles')
                           then 'Private task' else k.title end) order by m.joined_at)
      from public.room_members m join public.user_settings s on s.user_id = m.user_id
      left join public.tasks k on k.id = s.focus_task_id where m.room_id = p_room and m.left_at is null),
    'timer', private.timer_json(t),
    'music', (select private.music_json(x) from public.room_music x where x.room_id = p_room),
    'stats', (select jsonb_build_object(
        'sessions_today', count(*) filter (where (f.started_at at time zone s.timezone)::date = today),
        'seconds_today', coalesce(sum(f.duration_s) filter (where (f.started_at at time zone s.timezone)::date = today), 0),
        'sessions_total', count(f.id), 'seconds_total', coalesce(sum(f.duration_s), 0))
      from public.user_settings s left join public.focus_sessions f on f.room_id = p_room and f.status = 'completed' and f.session_type = 'focus'
      where s.user_id = me));
end $$;
