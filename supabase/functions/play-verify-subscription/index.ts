import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SKU_TO_PLAN: Record<string, "monthly" | "quarterly" | "annual"> = {
  pro_mensual: "monthly",
  pro_trimestral: "quarterly",
  pro_anual: "annual",
};

const PLAN_PRICES: Record<"monthly" | "quarterly" | "annual", number> = {
  monthly: 6900,
  quarterly: 16900,
  annual: 53900,
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getGoogleAccessToken(serviceAccountJson: string): Promise<string> {
  const creds = JSON.parse(serviceAccountJson);
  const now = Math.floor(Date.now() / 1000);

  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: creds.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );

  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(creds.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const sigBuffer = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(signingInput),
  );
  const jwt = `${signingInput}.${base64UrlEncode(new Uint8Array(sigBuffer))}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    throw new Error(`Google OAuth2 error (${tokenRes.status}): ${errText}`);
  }

  const tokenData = await tokenRes.json();
  return tokenData.access_token;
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
    const serviceAccountJson = Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON");
    const packageName = Deno.env.get("GOOGLE_PLAY_PACKAGE_NAME") || "app.privilegiados.twa";

    if (!serviceAccountJson) {
      return jsonResponse(
        {
          error:
            "Verificación de Google Play pendiente de configurar en el servidor (GOOGLE_PLAY_SERVICE_ACCOUNT_JSON).",
        },
        503,
      );
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const userClient = createClient(supabaseUrl, supabaseAnonKey);
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse({ error: "Sesión inválida" }, 401);
    }

    const { groupId, planId, sku, purchaseToken } = await req.json();

    if (!groupId || !planId || !sku || !purchaseToken) {
      return jsonResponse({ error: "Faltan datos de compra de Google Play" }, 400);
    }

    if (SKU_TO_PLAN[sku] !== planId) {
      return jsonResponse({ error: "El SKU no coincide con el plan seleccionado" }, 400);
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    const [{ data: membership }, { data: globalRole }] = await Promise.all([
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

    const canManage =
      Boolean(globalRole) ||
      (membership && ["admin", "lider"].includes(membership.role));

    if (!canManage) {
      return jsonResponse(
        { error: "Solo administradores o líderes del grupo pueden activar suscripciones" },
        403,
      );
    }

    const googleToken = await getGoogleAccessToken(serviceAccountJson);
    const subUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(
      packageName,
    )}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;

    const gpRes = await fetch(subUrl, {
      headers: { Authorization: `Bearer ${googleToken}` },
    });

    if (!gpRes.ok) {
      const errBody = await gpRes.text().catch(() => "");
      console.error("Google Play API error:", gpRes.status, errBody);
      return jsonResponse({ error: "No se pudo verificar la suscripción con Google Play" }, 502);
    }

    const gpData = await gpRes.json();
    const validStates = [
      "SUBSCRIPTION_STATE_ACTIVE",
      "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
    ];

    if (!validStates.includes(gpData.subscriptionState)) {
      return jsonResponse({
        success: false,
        message: `La suscripción está en estado: ${gpData.subscriptionState}`,
      });
    }

    const lineItems = Array.isArray(gpData.lineItems) ? gpData.lineItems : [];
    const matchingItem = lineItems.find((item: any) => item.productId === sku);
    if (!matchingItem) {
      return jsonResponse({ error: "El producto comprado no coincide con el plan solicitado" }, 400);
    }

    if (gpData.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
      const ackUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(
        packageName,
      )}/purchases/subscriptions/${encodeURIComponent(sku)}/tokens/${encodeURIComponent(
        purchaseToken,
      )}:acknowledge`;
      await fetch(ackUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${googleToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ developerPayload: groupId }),
      }).catch((err) => console.warn("Acknowledge warning:", err));
    }

    const { data: rpcResult, error: rpcError } = await adminClient.rpc(
      "activate_group_subscription",
      {
        p_group_id: groupId,
        p_user_id: user.id,
        p_plan: planId,
        p_amount: PLAN_PRICES[planId as "monthly" | "quarterly" | "annual"],
        p_payment_id: `gp_${purchaseToken.slice(0, 64)}`,
        p_preference_id: sku,
        p_payment_type: "google_play",
        p_payer_email: user.email || null,
      },
    );

    if (rpcError) {
      console.error("activate_group_subscription error:", rpcError);
      return jsonResponse({ error: "No se pudo activar la suscripción en la base de datos" }, 500);
    }

    return jsonResponse({
      success: true,
      message: "¡Suscripción de Google Play verificada y activada!",
      subscription: rpcResult,
    });
  } catch (error) {
    console.error("play-verify-subscription error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Error interno al verificar Google Play" },
      500,
    );
  }
});
