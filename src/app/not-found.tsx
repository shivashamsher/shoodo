import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center p-6"><EmptyState title="This page isn't here" body="The link may be old, or the page may have moved." action={<ButtonLink href="/app/today">Go to Today</ButtonLink>} /></main>;
}
