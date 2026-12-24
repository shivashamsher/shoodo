import type { RoomType, Visibility } from "@/lib/types";
export const ROOM_TYPE_LABEL: Record<RoomType, string> = { study: "Study", work: "Work", focus: "Focus", couple: "Couple", friends: "Friends", group_goal: "Group goal" };
export const VISIBILITY: Record<Visibility, { label: string; hint: string }> = {
  private: { label: "Private", hint: "Only the owner can invite people." },
  invite: { label: "Invite only", hint: "Anyone in the room can invite their friends." },
  link: { label: "Joinable by link", hint: "Anyone with the link can join." },
};
