import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const PLANS: Record<string, { name: string; price: number; period: string }> = {
  monthly: { name: "Ministerio Pro Mensual", price: 6900, period: "por mes" },
  quarterly: { name: "Ministerio Pro Trimestral", price: 16900, period: "por 3 meses" },
  annual: { name: "Ministerio Pro Anual", price: 53900, period: "por 1 año" },
};

const ALLOWED_ORIGINS = [
  "https://privilegiados.vercel.app",
  "http://localhost:8080",
  "http://localhost:5173",
];

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "No autorizado" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const mpAccessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");

    if (!mpAccessToken) {
      return jsonResponse({ error: "Mercado Pago no está configurado en el servidor" }, 500);
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const userClient = createClient(supabaseUrl, supabaseAnonKey);
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse({ error: "Sesión inválida" }, 401);
    }

    const { groupId, planId, origin } = await req.json();
    const plan = PLANS[planId];

    if (!groupId || !plan) {
      return jsonResponse({ error: "Grupo o plan inválido" }, 400);
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Verify group exists and user is admin/leader of the group (or global admin)
    const [{ data: group }, { data: membership }, { data: globalRole }] = await Promise.all([
      adminClient.from("music_groups").select("id, name").eq("id", groupId).maybeSingle(),
      adminClient
        .from("group_members")
        .select("role, status")
        .eq("group_id", groupId)
        .eq("user_id", user.id)
        .eq("status", "approved")
        .maybeSingle(),
      adminClient
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle(),
    ]);

    if (!group) {
      return jsonResponse({ error: "Grupo no encontrado" }, 404);
    }

    const canManage =
      Boolean(globalRole) ||
      (membership && ["admin", "lider"].includes(membership.role));

    if (!canManage) {
      return jsonResponse(
        { error: "Solo administradores o líderes del grupo pueden gestionar pagos" },
        403,
      );
    }

    const safeOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : "https://privilegiados.vercel.app";
    const backUrl = `${safeOrigin}/membresia`;
    const notificationUrl = `${supabaseUrl}/functions/v1/mp-webhook`;

    const preferenceData: Record<string, unknown> = {
      items: [
        {
          id: `plan-${planId}`,
          title: `Membresía ${plan.name} - ${group.name}`,
          description: `Suscripción ${plan.period} para el grupo "${group.name}" en Privilegiados App`,
          quantity: 1,
          currency_id: "ARS",
          unit_price: plan.price,
        },
      ],
      payer: {
        email: user.email || "usuario@privilegiados.app",
        name: user.user_metadata?.full_name || "Director de Alabanza",
      },
      back_urls: {
        success: `${backUrl}?status=success&group_id=${groupId}&plan=${planId}`,
        failure: `${backUrl}?status=failure&group_id=${groupId}`,
        pending: `${backUrl}?status=pending&group_id=${groupId}`,
      },
      ...(backUrl.startsWith("https://") ? { auto_return: "approved" } : {}),
      notification_url: notificationUrl,
      external_reference: `${groupId}:${planId}:${user.id}`,
      statement_descriptor: "PRIVILEGIADOS",
      metadata: {
        group_id: groupId,
        plan_id: planId,
        user_id: user.id,
      },
    };

    const mpResponse = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(preferenceData),
    });

    if (!mpResponse.ok) {
      const errData = await mpResponse.json().catch(() => ({}));
      console.error("Mercado Pago preference error:", errData);
      return jsonResponse(
        { error: errData?.message || "No se pudo generar la preferencia de pago" },
        502,
      );
    }

    const mpData = await mpResponse.json();
    return jsonResponse({
      init_point: mpData.init_point,
      preference_id: mpData.id,
    });
  } catch (error) {
    console.error("mp-create-preference error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Error interno" },
      500,
    );
  }
});
