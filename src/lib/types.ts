export const CATEGORIES = ["study", "work", "personal", "fitness", "other"] as const;
export const PRIORITIES = ["high", "medium", "low"] as const;
export const THRESHOLDS = [70, 75, 80, 90, 100] as const;
export const ROOM_TYPES = ["study", "work", "focus", "couple", "friends", "group_goal"] as const;
export const ROOM_SIZES = [2, 4, 8, 15] as const;
export const SOUNDS = ["lofi", "rain", "cafe", "brown", "fire", "forest", "ocean"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type RoomType = (typeof ROOM_TYPES)[number];
export type SoundId = (typeof SOUNDS)[number];
export type Visibility = "private" | "invite" | "link";
export type SessionType = "focus" | "short_break" | "long_break";

export type Person = { id: string; username: string; display_name: string; avatar_url: string | null };
export type Profile = Person & { bio: string; onboarded_at: string | null };
export type Settings = {
  timezone: string; streak_threshold: number; share_progress: boolean; task_visibility: "titles" | "counts" | "none"; share_focus: boolean;
  notify_streak: boolean; notify_friends: boolean; notify_challenges: boolean; notify_rooms: boolean;
  default_focus_min: number; default_break_min: number; default_room_type: RoomType; default_room_max: number; focus_task_id: string | null;
};
export type Task = {
  id: string; title: string; description: string; category: Category; priority: Priority; due_date: string | null;
  is_private: boolean; completed: boolean; completed_at: string | null; created_at: string;
};
export type Day = { date: string; total: number; completed: number; pct: number; threshold: number; secured: boolean; perfect: boolean; focus_seconds: number; pomodoros: number; needed: number };
export type Streak = { current: number; best: number; perfect_days: number };
export type Today = { day: Day; streak: Streak; focus_task_id: string | null };
/** A row of public.daily_progress */
export type ProgressRow = { date: string; total_tasks: number; completed_tasks: number; threshold: number; completion_pct: number; streak_eligible: boolean; is_perfect: boolean; focus_seconds: number; pomodoros: number };
export type FocusStatus = { type: SessionType; task: string | null } | null;
/** Everything after shares_progress/focus is absent when the person does not share progress. */
export type FriendSummary = Person & { shares_progress: boolean; focus: FocusStatus; today?: Day; week_pct?: number; week_tasks?: number; week_focus_seconds?: number; week_pomodoros?: number } & Partial<Streak>;
export type FriendRequest = Person & { friendship_id: string };
export type FriendsData = { friends: FriendSummary[]; incoming: FriendRequest[]; outgoing: FriendRequest[]; blocked: Person[] };
export type SearchResult = Person & { relation: "none" | "friend" | "sent" | "received"; friendship_id: string | null };
export type FriendProfile = FriendSummary & {
  bio: string; task_visibility: Settings["task_visibility"];
  tasks: { title: string; completed: boolean; category: Category; priority: Priority }[] | null;
  achievements: { id: string; name: string; earned_at: string }[] | null;
};
export type Activity = { id: number; kind: "streak" | "perfect_day" | "tasks" | "challenge_joined" | "challenge_completed"; data: { days?: number; count?: number; challenge?: string }; created_at: string; person: Person };
export type TimerState = {
  id: string; room_id: string | null; status: "idle" | "running" | "paused"; session_type: SessionType; duration_s: number;
  started_at_ms: number | null; accumulated_ms: number; revision: number; focus_min: number; break_min: number; long_break_min: number; focus_count: number;
  last_completed_id: string | null; last_completed_type: SessionType | null; last_completed_s: number | null; updated_by: string | null; server_now_ms: number;
};
export type RoomCard = { id: string; name: string; description: string; room_type: RoomType; visibility: Visibility; max_participants: number; owner_id: string; members: Person[]; timer_status: TimerState["status"]; timer_type: SessionType };
export type RoomInvite = RoomCard & { invited_by: Person | null };
export type RoomMember = Person & { role: "owner" | "member"; focus_task: string | null };
export type MusicState = { sound_id: SoundId; playing: boolean; started_at_ms: number | null; position_ms: number; server_now_ms: number };
export type Room = Omit<RoomCard, "members"> & { shared_goal: string; invite_code: string | null; members: RoomMember[]; timer: TimerState; music: MusicState; stats: { sessions_today: number; seconds_today: number; sessions_total: number; seconds_total: number } };
export type RoomMessage = { id: number; user_id: string; message: string; created_at: string; author?: string };
export type Challenge = { id: string; name: string; kind: "secured_days" | "tasks" | "focus_minutes"; target: number; starts_on: string; ends_on: string; creator_id: string | null; today: string; joined: boolean; members: (Person & { progress: number; completed: boolean })[] };
export type Notification = { id: string; kind: string; data: Record<string, unknown>; read: boolean; created_at: string; actor: Person | null };

export type Result<T = void> = { ok: true; data: T } | { ok: false; error: string };
