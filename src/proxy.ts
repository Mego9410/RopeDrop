import type { NextRequest } from "next/server";
import { neonAuth } from "@/lib/neon-auth";

// Refreshes the Neon Auth session, finishes the Google sign-in redirect and sends signed-out visitors to /login.
export default function proxy(req: NextRequest) {
  return neonAuth().middleware({ loginUrl: "/login" })(req);
}

export const config = {
  matcher: ["/((?!api/cron|_next/static|_next/image|sw\\.js|manifest\\.webmanifest|offline|.*\\.(?:png|svg|jpg|jpeg|webp|ico|txt|xml)$).*)"],
};
