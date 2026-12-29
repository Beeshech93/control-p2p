import { NextResponse, type NextRequest } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { safeEqual } from "@/lib/crypto";
import { runBinanceSync } from "@/lib/sync-service";

export const maxDuration = 60;

/**
 * Automated server-side cron job endpoint triggered by Vercel Cron.
 * Protected by CRON_SECRET Authorization header.
 */
export async function GET(request: NextRequest) {
  const expectedSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";

  if (!expectedSecret || !token || !safeEqual(token, expectedSecret)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  let supabase;
  try {
    supabase = createAdminSupabaseClient();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Configuración incompleta." },
      { status: 503 }
    );
  }

  const nowIso = new Date().toISOString();
  const { data: connections, error } = await supabase
    .from("binance_connections")
    .select("id, user_id, next_sync_at, status")
    .in("status", ["CONNECTED", "ERROR"]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const due = (connections ?? []).filter(
    (c) => !c.next_sync_at || c.next_sync_at <= nowIso
  );

  const results = [];
  for (const conn of due) {
    const res = await runBinanceSync({
      supabase,
      userId: conn.user_id,
      connectionId: conn.id,
      triggerType: "SCHEDULED_CRON",
      lookbackDays: 7,
    });
    results.push({ connectionId: conn.id, ...res });
  }

  return NextResponse.json({
    executedAt: nowIso,
    totalConnectionsChecked: connections?.length ?? 0,
    syncedCount: results.length,
    results,
  });
}
