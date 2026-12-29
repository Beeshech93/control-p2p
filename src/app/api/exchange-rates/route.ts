import Decimal from "decimal.js";
import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";
import { exchangeRateSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireAuthenticatedUser("rates-get", 60);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("exchange_rates")
    .select("*")
    .eq("user_id", user.id)
    .order("effective_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ rates: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser("rates-post", 30);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const body = await request.json().catch(() => null);
  const parsed = exchangeRateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Tasa de cambio inválida.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const { data, error } = await supabase
    .from("exchange_rates")
    .insert({
      user_id: user.id,
      from_currency: input.from_currency.toUpperCase(),
      to_currency: input.to_currency.toUpperCase(),
      rate: new Decimal(input.rate).toFixed(8),
      source: input.source,
      notes: input.notes ?? null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    action: "EXCHANGE_RATE_UPDATED",
    entity_type: "exchange_rates",
    entity_id: data.id,
    metadata: {
      pair: `${data.from_currency}/${data.to_currency}`,
      rate: data.rate,
    },
  });

  return NextResponse.json({ rate: data }, { status: 201 });
}
