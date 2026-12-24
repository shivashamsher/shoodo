-- SHOODO 6/6: least-privilege grants, then scheduled jobs.
-- Keep this last. RLS decides which rows; these grants decide which operations and columns.

revoke all on all tables in schema public from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant select on public.profiles, public.user_settings, public.tasks, public.daily_progress, public.notifications,
  public.study_rooms, public.room_members, public.room_invites, public.timers, public.focus_sessions, public.focus_participants,
  public.room_messages, public.room_music, public.friendships, public.blocks, public.activity_events,
  public.achievements, public.user_achievements, public.challenges, public.challenge_members to authenticated;

grant update (username, display_name, avatar_url, bio) on public.profiles to authenticated;
grant update (timezone, streak_threshold, share_progress, task_visibility, share_focus, notify_streak, notify_friends,
  notify_challenges, notify_rooms, default_focus_min, default_break_min, default_room_type, default_room_max, focus_task_id)
  on public.user_settings to authenticated;
grant insert (title, description, category, priority, due_date, is_private) on public.tasks to authenticated;
grant update (title, description, category, priority, due_date, is_private, completed) on public.tasks to authenticated;
grant delete on public.tasks, public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Helpers evaluated inside RLS policies and invoker-rights triggers.
grant execute on function private.is_member(uuid, uuid), private.can_use_topic(text), private.now() to authenticated;

grant execute on function
  public.complete_onboarding(text, text, text, int),
  public.timer_command(uuid, text, int, text, int, int, int), public.timer_checkin(uuid), public.get_my_timer(),
  public.search_users(text), public.send_friend_request(uuid), public.respond_friend_request(uuid, boolean),
  public.remove_friend(uuid), public.block_user(uuid), public.unblock_user(uuid),
  public.get_friends(), public.get_leaderboard(), public.get_activity(bigint), public.get_friend(text),
  public.create_room(text, text, text, text, int, text), public.update_room(uuid, text, text, text, text),
  public.archive_room(uuid), public.leave_room(uuid), public.remove_room_member(uuid, uuid),
  public.invite_to_room(uuid, uuid), public.respond_room_invite(uuid, boolean),
  public.preview_invite(text), public.join_by_code(text), public.get_rooms(), public.get_room(uuid),
  public.get_messages(uuid, bigint), public.send_message(uuid, text), public.set_room_music(uuid, text, boolean),
  public.create_challenge(text, text, int, int), public.join_challenge(uuid), public.leave_challenge(uuid), public.get_challenges(),
  public.get_today(), public.get_notifications(timestamptz), public.mark_notifications_read()
to authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('shoodo-sweep-timers', '*/2 * * * *', 'select private.sweep_timers()');
    perform cron.schedule('shoodo-daily', '*/15 * * * *', 'select private.daily_maintenance()');
  end if;
exception when insufficient_privilege or feature_not_supported then
  -- The app still works without these: timers and finished days settle on the next visit.
  -- Only evening streak reminders for people who are away depend on the scheduled job.
  raise warning 'SHOODO: scheduled jobs were not created (%). Enable pg_cron, then run this block again.', sqlerrm;
end $$;
