import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PLAN_PRICES: Record<string, number> = {
  monthly: 30000,
  quarterly: 75000,
  annual: 240000,
};

async function verifyMercadoPagoSignature(
  req: Request,
  dataId: string,
  secret: string,
): Promise<boolean> {
  const xSignature = req.headers.get("x-signature");
  const xRequestId = req.headers.get("x-request-id");
  if (!xSignature || !xRequestId) return false;

  const parts = Object.fromEntries(
    xSignature.split(",").map((part) => {
      const [k, ...rest] = part.trim().split("=");
      return [k, rest.join("=")];
    }),
  );

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(manifest));
  const computedHex = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return computedHex === v1.toLowerCase();
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const mpAccessToken = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    const mpWebhookSecret = Deno.env.get("MERCADOPAGO_WEBHOOK_SECRET");

    if (!mpAccessToken) {
      return new Response("Missing MP config", { status: 500 });
    }

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));

    const topic = body.type || body.topic || url.searchParams.get("topic") || url.searchParams.get("type");
    const paymentId = body.data?.id || url.searchParams.get("data.id") || url.searchParams.get("id");

    if (topic !== "payment" || !paymentId || !/^\d+$/.test(String(paymentId))) {
      return new Response(JSON.stringify({ received: true, ignored: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (mpWebhookSecret) {
      const validSig = await verifyMercadoPagoSignature(req, String(paymentId), mpWebhookSecret);
      if (!validSig) {
        console.warn("Invalid Mercado Pago webhook signature for payment:", paymentId);
        return new Response("Invalid signature", { status: 401 });
      }
    }

    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` },
    });

    if (!mpRes.ok) {
      console.error("Webhook MP lookup failed:", mpRes.status);
      return new Response("MP lookup failed", { status: 502 });
    }

    const mpData = await mpRes.json();

    if (mpData.status !== "approved") {
      return new Response(JSON.stringify({ received: true, status: mpData.status }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const extParts = typeof mpData.external_reference === "string"
      ? mpData.external_reference.split(":")
      : [];
    const groupId = mpData.metadata?.group_id || extParts[0];
    const planId = mpData.metadata?.plan_id || extParts[1];
    const userId = mpData.metadata?.user_id || extParts[2];

    if (!groupId || !planId || !(planId in PLAN_PRICES) || !userId) {
      console.warn("Webhook payment missing metadata:", mpData.external_reference);
      return new Response(JSON.stringify({ received: true, missing_metadata: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const paidAmount = Number(mpData.transaction_amount || 0);
    if (paidAmount < PLAN_PRICES[planId]) {
      console.warn("Webhook payment amount below plan price:", { paidAmount, planId });
      return new Response(JSON.stringify({ received: true, invalid_amount: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    const { error } = await adminClient.rpc("activate_group_subscription", {
      p_group_id: groupId,
      p_user_id: userId,
      p_plan: planId,
      p_amount: paidAmount,
      p_payment_id: String(mpData.id),
      p_preference_id: mpData.order?.id?.toString() || null,
      p_payment_type: mpData.payment_type_id || mpData.payment_method_id || "mercado_pago",
      p_payer_email: mpData.payer?.email || null,
    });

    if (error) {
      console.error("Webhook RPC error:", error);
      return new Response("RPC error", { status: 500 });
    }

    return new Response(JSON.stringify({ received: true, activated: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("mp-webhook error:", error);
    return new Response("Internal error", { status: 500 });
  }
});
