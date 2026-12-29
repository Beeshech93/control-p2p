import { NextResponse } from "next/server";
import {
  createServerSupabaseClient,
  isSupabaseConfigured,
} from "./supabase/server";
import { checkRateLimit } from "./rate-limit";

export async function requireAuthenticatedUser(
  rateLimitKey = "api",
  maxRequests = 60
) {
  if (!isSupabaseConfigured()) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            "Supabase no está configurado. Define las variables en .env.local.",
          code: "SUPABASE_NOT_CONFIGURED",
        },
        { status: 503 }
      ),
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      errorResponse: NextResponse.json(
        { error: "No autorizado. Inicia sesión.", code: "UNAUTHORIZED" },
        { status: 401 }
      ),
    };
  }

  const rl = checkRateLimit(`${rateLimitKey}:${user.id}`, maxRequests, 60_000);
  if (!rl.allowed) {
    return {
      errorResponse: NextResponse.json(
        {
          error: "Demasiadas solicitudes. Intenta en un minuto.",
          code: "RATE_LIMITED",
        },
        { status: 429 }
      ),
    };
  }

  return { supabase, user };
}
