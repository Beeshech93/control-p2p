import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";
import { profileSettingsSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireAuthenticatedUser("settings-get", 60);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ profile: data, email: user.email });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuthenticatedUser("settings-update", 20);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const body = await request.json().catch(() => null);
  const parsed = profileSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Configuración inválida.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(parsed.data)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    action: "PROFILE_SETTINGS_UPDATED",
    entity_type: "profiles",
    entity_id: user.id,
    metadata: parsed.data,
  });

  return NextResponse.json({ profile: data });
}
