import { redirect } from "next/navigation";

/** Redirects back to a page with a success or error message shown by <Flash>. */
export function redirectWith(path: string, msg: { ok?: string; error?: string }): never {
  const url = new URL(path, "http://x");
  url.searchParams.delete("ok");
  url.searchParams.delete("error");
  if (msg.ok) url.searchParams.set("ok", msg.ok);
  if (msg.error) url.searchParams.set("error", msg.error);
  redirect(url.pathname + url.search);
}
