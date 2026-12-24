-- People already in the room check in a moment after someone presses start.
-- Within the first 15 seconds that counts as being there from the start, so a full
-- 25-minute session is credited as 25 minutes and not 24:59.
create or replace function public.timer_checkin(p_timer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.timers; n timestamptz := private.now();
begin
  t := private.lock_timer(p_timer);
  if t.session_id is not null then
    perform private.credit(t, auth.uid(), n);
    insert into public.focus_participants (session_id, user_id, last_seen_at)
      values (t.session_id, auth.uid(), case when t.status = 'running' and t.accumulated_ms = 0
        and n - t.started_at <= interval '15 seconds' then t.started_at else n end)
      on conflict (session_id, user_id) do update set last_seen_at = greatest(focus_participants.last_seen_at, n);
  end if;
  t := private.settle_timer(t);
  return private.timer_json(t);
end $$;
