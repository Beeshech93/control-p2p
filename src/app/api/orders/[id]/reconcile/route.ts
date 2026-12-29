import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedUser("order-reconcile", 30);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;
  const { id } = await context.params;

  const body = await request.json().catch(() => ({}));
  const reconciled = body.reconciled !== false;

  const { data, error } = await supabase
    .from("p2p_orders")
    .update({
      reconciled,
      reconciled_at: reconciled ? new Date().toISOString() : null,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    action: reconciled ? "ORDER_RECONCILED" : "ORDER_UNRECONCILED",
    entity_type: "p2p_orders",
    entity_id: id,
    metadata: { order_number: data.order_number },
  });

  return NextResponse.json({ order: data });
}
