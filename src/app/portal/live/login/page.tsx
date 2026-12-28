import { redirect } from "next/navigation";

/** One sign-in screen for everyone: parents, guardians, pupils and staff. */
export default function LiveLoginRedirect() {
  redirect("/login");
}
