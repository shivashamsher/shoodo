"use client";
import { useSyncExternalStore } from "react";
import { Select } from "@/components/ui/field";
const zones = Intl.supportedValuesOf("timeZone");
// Browsers still report a few cities under their former names.
const RENAMED: Record<string, string> = { "Asia/Calcutta": "Asia/Kolkata", "Asia/Katmandu": "Asia/Kathmandu", "Asia/Saigon": "Asia/Ho Chi Minh", "Asia/Rangoon": "Asia/Yangon", "Europe/Kiev": "Europe/Kyiv" };
const label = (z: string) => RENAMED[z] ?? z.replaceAll("_", " ");
const never = () => () => {};
export function TimezoneSelect({ value, ...p }: React.ComponentProps<"select"> & { value: string }) {
  // The server and the browser know slightly different lists, so the full one appears after hydration.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const list = !ready ? [value] : zones.includes(value) ? zones : [value, ...zones];
  return <Select value={value} {...p}>{list.map((z) => <option key={z} value={z}>{label(z)}</option>)}</Select>;
}
