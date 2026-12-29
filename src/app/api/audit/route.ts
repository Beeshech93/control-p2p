import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";

export async function GET() {
  const auth = await requireAuthenticatedUser("audit-get", 60);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const [auditRes, syncRes] = await Promise.all([
    supabase
      .from("audit_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("sync_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("started_at", { ascending: false })
      .limit(50),
  ]);

  if (auditRes.error) {
    return NextResponse.json({ error: auditRes.error.message }, { status: 500 });
  }

  return NextResponse.json({
    auditLogs: auditRes.data ?? [],
    syncLogs: syncRes.data ?? [],
  });
}
