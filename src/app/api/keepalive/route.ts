import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Called once a day by Vercel Cron (see vercel.json) so the free Supabase
// project always has activity and is never paused.
export async function GET() {
  await connection(); // always run at request time, never prerendered
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { error } = await supabase.rpc("keep_alive");
  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true, at: new Date().toISOString() });
}
