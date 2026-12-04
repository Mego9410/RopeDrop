import { neonAuth } from "@/lib/neon-auth";

type Ctx = { params: Promise<{ path: string[] }> };

export const GET = (req: Request, ctx: Ctx) => neonAuth().handler().GET(req, ctx);
export const POST = (req: Request, ctx: Ctx) => neonAuth().handler().POST(req, ctx);
