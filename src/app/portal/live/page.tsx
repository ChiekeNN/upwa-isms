import { redirect } from "next/navigation";

/** Backwards compatibility: the live portal is now the real /portal. */
export default function LivePortalRedirect() {
  redirect("/portal");
}
