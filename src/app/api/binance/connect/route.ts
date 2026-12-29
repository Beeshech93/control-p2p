import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";
import { binanceConnectionSchema } from "@/lib/validation";
import { createApiKeyFingerprint, encryptSecret } from "@/lib/crypto";
import { BinanceApiError, BinanceP2PClient } from "@/lib/binance-client";

export async function GET() {
  const auth = await requireAuthenticatedUser("binance-get", 60);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("binance_connections_safe")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ connections: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser("binance-connect", 10);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const body = await request.json().catch(() => null);
  const parsed = binanceConnectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Credenciales inválidas.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { label, apiKey, apiSecret } = parsed.data;

  // Verify credentials & read-only permissions directly with official Binance API
  const client = new BinanceP2PClient({ apiKey, apiSecret, maxRetries: 1 });
  let permissions;
  try {
    permissions = await client.verifyReadOnlyPermissions();
  } catch (err) {
    const message =
      err instanceof BinanceApiError
        ? `Binance rechazó la conexión (${err.code}): ${err.message}`
        : "No se pudo verificar la API Key con Binance.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (
    permissions.enableWithdrawals ||
    permissions.enableSpotAndMarginTrading ||
    permissions.enableFutures ||
    permissions.enableInternalTransfer
  ) {
    return NextResponse.json(
      {
        error:
          "Por seguridad, solo se permiten API Keys de Binance de SOLO LECTURA (sin retiros, trading ni transferencias).",
        permissions,
      },
      { status: 400 }
    );
  }

  if (!permissions.enableReading) {
    return NextResponse.json(
      {
        error:
          "La API Key no tiene habilitado el permiso de lectura (Enable Reading).",
      },
      { status: 400 }
    );
  }

  let apiKeyEncrypted: string;
  let apiSecretEncrypted: string;
  try {
    apiKeyEncrypted = encryptSecret(apiKey);
    apiSecretEncrypted = encryptSecret(apiSecret);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error al cifrar las credenciales en el servidor.",
      },
      { status: 500 }
    );
  }

  const fingerprint = createApiKeyFingerprint(apiKey);

  const { data: saved, error: saveError } = await supabase
    .from("binance_connections")
    .upsert(
      {
        user_id: user.id,
        label,
        api_key_encrypted: apiKeyEncrypted,
        api_secret_encrypted: apiSecretEncrypted,
        api_key_fingerprint: fingerprint,
        permissions_verified: true,
        is_read_only: permissions.isReadOnly,
        status: "CONNECTED",
        last_error_code: null,
        last_error_message: null,
      },
      { onConflict: "user_id,api_key_fingerprint" }
    )
    .select(
      "id, user_id, label, api_key_fingerprint, permissions_verified, is_read_only, status, last_sync_at, next_sync_at, created_at"
    )
    .single();

  if (saveError) {
    return NextResponse.json({ error: saveError.message }, { status: 500 });
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    action: "BINANCE_CONNECTION_SAVED",
    entity_type: "binance_connections",
    entity_id: saved.id,
    metadata: {
      fingerprint,
      isReadOnly: permissions.isReadOnly,
      ipRestrict: permissions.ipRestrict,
    },
  });

  return NextResponse.json({ connection: saved, permissions });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuthenticatedUser("binance-delete", 15);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID requerido." }, { status: 400 });
  }

  const { error } = await supabase
    .from("binance_connections")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    action: "BINANCE_CONNECTION_DELETED",
    entity_type: "binance_connections",
    entity_id: id,
  });

  return NextResponse.json({ deleted: true });
}
