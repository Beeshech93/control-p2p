import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "p2p-control-htg",
    timestamp: new Date().toISOString(),
    supabaseConfigured: isSupabaseConfigured(),
    encryptionKeyConfigured: Boolean(
      process.env.ENCRYPTION_MASTER_KEY &&
        process.env.ENCRYPTION_MASTER_KEY.length === 64
    ),
  });
}
