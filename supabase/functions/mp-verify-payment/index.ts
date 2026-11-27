import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const PLAN_PRICES: Record<string, number> = {
  monthly: 30000,
  quarterly: 75000,
  annual: 240000,
};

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
      return jsonResponse({ error: "Mercado Pago no está configurado" }, 500);
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const userClient = createClient(supabaseUrl, supabaseAnonKey);
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse({ error: "Sesión inválida" }, 401);
    }

    const { paymentId, preferenceId, groupId } = await req.json();

    if (!paymentId || !/^\d+$/.test(String(paymentId))) {
      return jsonResponse({ error: "ID de pago inválido" }, 400);
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Verify real payment status directly with Mercado Pago API
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` },
    });

    if (!mpRes.ok) {
      const errBody = await mpRes.text().catch(() => "");
      console.error("MP payment lookup failed:", mpRes.status, errBody);
      return jsonResponse({ error: "No se pudo verificar el pago en Mercado Pago" }, 502);
    }

    const mpData = await mpRes.json();

    if (mpData.status !== "approved") {
      return jsonResponse({
        success: false,
        status: mpData.status,
        message: `El pago se encuentra en estado: ${mpData.status}`,
      });
    }

    // Parse authoritative metadata / external_reference from Mercado Pago
    const extParts = typeof mpData.external_reference === "string"
      ? mpData.external_reference.split(":")
      : [];
    const verifiedGroupId = mpData.metadata?.group_id || extParts[0] || groupId;
    const verifiedPlanId = mpData.metadata?.plan_id || extParts[1];
    const verifiedUserId = mpData.metadata?.user_id || extParts[2] || user.id;

    if (!verifiedGroupId || !verifiedPlanId || !(verifiedPlanId in PLAN_PRICES)) {
      return jsonResponse({ error: "El pago no contiene un plan o grupo válido" }, 400);
    }

    if (groupId && verifiedGroupId !== groupId) {
      return jsonResponse({ error: "El pago no corresponde al grupo seleccionado" }, 403);
    }

    // Check caller belongs to the group
    const { data: membership } = await adminClient
      .from("group_members")
      .select("id")
      .eq("group_id", verifiedGroupId)
      .eq("user_id", user.id)
      .eq("status", "approved")
      .maybeSingle();

    if (!membership) {
      return jsonResponse({ error: "No tienes acceso a este grupo" }, 403);
    }

    const expectedPrice = PLAN_PRICES[verifiedPlanId];
    const paidAmount = Number(mpData.transaction_amount || 0);
    if (paidAmount < expectedPrice) {
      console.error("Underpaid MP payment:", { paidAmount, expectedPrice, paymentId });
      return jsonResponse({ error: "El monto abonado no coincide con el plan seleccionado" }, 400);
    }

    const { data: rpcResult, error: rpcError } = await adminClient.rpc(
      "activate_group_subscription",
      {
        p_group_id: verifiedGroupId,
        p_user_id: verifiedUserId,
        p_plan: verifiedPlanId,
        p_amount: paidAmount,
        p_payment_id: String(mpData.id),
        p_preference_id: preferenceId || mpData.order?.id?.toString() || null,
        p_payment_type: mpData.payment_type_id || mpData.payment_method_id || "mercado_pago",
        p_payer_email: mpData.payer?.email || user.email || null,
      },
    );

    if (rpcError) {
      console.error("RPC activate_group_subscription error:", rpcError);
      return jsonResponse({ error: "Error activando la membresía" }, 500);
    }

    return jsonResponse({
      success: true,
      message: "Suscripción activada con éxito.",
      result: rpcResult,
    });
  } catch (error) {
    console.error("mp-verify-payment error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Error interno" },
      500,
    );
  }
});
