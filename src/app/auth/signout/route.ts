import { NextResponse, type NextRequest } from "next/server";
import { neonAuth } from "@/lib/neon-auth";

export async function POST(req: NextRequest) {
  try { await neonAuth().signOut(); } catch { /* already signed out */ }
  return NextResponse.redirect(new URL("/login", req.url), 303);
}
