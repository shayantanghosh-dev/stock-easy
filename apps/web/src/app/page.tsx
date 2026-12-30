import { redirect } from "next/navigation";

/** Render the branded public entry immediately; GuestGuard restores existing sessions. */
export default function RootPage() {
  redirect("/login");
}
