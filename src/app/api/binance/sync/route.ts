import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";
import { runBinanceSync } from "@/lib/sync-service";

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser("binance-sync", 10);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const body = await request.json().catch(() => ({}));
  const lookbackDays =
    typeof body.lookbackDays === "number"
      ? Math.min(Math.max(body.lookbackDays, 1), 180)
      : 30;

  let connectionId = typeof body.connectionId === "string" ? body.connectionId : null;
  if (!connectionId) {
    const { data: conn } = await supabase
      .from("binance_connections")
      .select("id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    connectionId = conn?.id ?? null;
  }

  if (!connectionId) {
    return NextResponse.json(
      { error: "No hay ninguna conexión de Binance configurada." },
      { status: 400 }
    );
  }

  const result = await runBinanceSync({
    supabase,
    userId: user.id,
    connectionId,
    triggerType: "MANUAL",
    lookbackDays,
  });

  if (!result.success) {
    return NextResponse.json({ error: result.errorMessage, result }, { status: 502 });
  }

  return NextResponse.json({ result });
}
