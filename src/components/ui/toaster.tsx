"use client";
import { Toaster as T } from "sonner";
export function Toaster() {
  return <T position="bottom-center" mobileOffset={{ bottom: 88 }} toastOptions={{ unstyled: true, classNames: { toast: "flex w-full items-center gap-3 rounded-md bg-ink px-4 py-3 text-sm text-paper shadow-lg", description: "opacity-80", actionButton: "ml-auto font-semibold underline underline-offset-2" } }} />;
}
