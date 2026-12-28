/**
 * Mercado Pago & Subscription Service for Privilegiados App
 * All preference creation and payment verification run securely on Supabase Edge Functions.
 */

import { supabase } from "@/integrations/supabase/client";
import type { GroupPayment } from "@/types";

export interface MembershipPlan {
  id: "monthly" | "quarterly" | "annual";
  playSku: "pro_mensual" | "pro_trimestral" | "pro_anual";
  name: string;
  price: number;
  period: string;
  durationDays: number;
  equivalentMonthly?: number;
  savingsBadge?: string;
  badge?: string;
  popular?: boolean;
  bestValue?: boolean;
  description: string;
  features: string[];
}

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: "monthly",
    playSku: "pro_mensual",
    name: "Mensual",
    price: 6900,
    period: "mes",
    durationDays: 30,
    description: "Ideal para probar mes a mes sin compromiso.",
    features: [
      "Todo tu grupo de alabanza incluido",
      "Canciones y repertorios ilimitados",
      "Sesión En Vivo y modo atril sincronizado",
      "30 consultas IA al día para acordes",
    ],
  },
  {
    id: "quarterly",
    playSku: "pro_trimestral",
    name: "Trimestral",
    price: 16900,
    period: "3 meses",
    durationDays: 90,
    equivalentMonthly: 5633,
    savingsBadge: "Más Popular · -18%",
    badge: "Recomendado",
    popular: true,
    description: "Equilibrio perfecto de ahorro para tu equipo.",
    features: [
      "Todo lo incluido en el plan Mensual",
      "Equivale a $5.633 ARS por mes",
      "Exportación PDF y estadísticas completas",
    ],
  },
  {
    id: "annual",
    playSku: "pro_anual",
    name: "Anual",
    price: 53900,
    period: "año",
    durationDays: 365,
    equivalentMonthly: 4490,
    savingsBadge: "Mejor Valor · 4 Meses Gratis",
    badge: "Máximo Ahorro",
    bestValue: true,
    description: "Máximo ahorro anual para toda la iglesia.",
    features: [
      "Todo lo incluido en Ministerio Pro",
      "Equivale a $4.490 ARS por mes",
      "35% de ahorro anual garantizado",
    ],
  },
];

const TWA_STORAGE_KEY = "privileged_android_twa";

/**
 * Captures and persists Android Trusted Web Activity (PWABuilder) signals on startup
 * so OAuth redirects or page reloads never lose the TWA context.
 */
export function initTWADetection(): boolean {
  if (typeof window === "undefined") return false;

  try {
    const params = new URLSearchParams(window.location.search);
    const hasTwaParam =
      params.get("twa") === "1" ||
      params.get("source") === "twa" ||
      params.get("android_twa") === "1";

    const detectedNow =
      hasTwaParam ||
      document.referrer.startsWith("android-app://") ||
      "getDigitalGoodsService" in window;

    if (detectedNow) {
      try {
        localStorage.setItem(TWA_STORAGE_KEY, "1");
        sessionStorage.setItem(TWA_STORAGE_KEY, "1");
      } catch {
        // Ignore storage quota / privacy mode errors
      }
      return true;
    }

    return (
      localStorage.getItem(TWA_STORAGE_KEY) === "1" ||
      sessionStorage.getItem(TWA_STORAGE_KEY) === "1"
    );
  } catch {
    return false;
  }
}

/**
 * Detects whether the app is running inside an Android Trusted Web Activity (PWABuilder)
 */
export function isAndroidTWA(): boolean {
  return initTWADetection();
}

/**
 * Creates a Mercado Pago Checkout Pro preference via server-side Edge Function
 */
export async function createMercadoPagoPreference({
  groupId,
  planId,
}: {
  groupId: string;
  groupName?: string;
  planId: "monthly" | "quarterly" | "annual";
  userId?: string;
  userEmail?: string;
  userName?: string;
}): Promise<{ init_point: string; preference_id: string }> {
  const { data, error } = await supabase.functions.invoke("mp-create-preference", {
    body: {
      groupId,
      planId,
      origin: window.location.origin,
    },
  });

  if (error) {
    let detail = error.message;
    try {
      const ctx = (error as any).context;
      if (ctx && typeof ctx.json === "function") {
        const body = await ctx.json();
        if (body?.error) detail = body.error;
      }
    } catch {
      // ignore parse failure
    }
    throw new Error(detail || "No se pudo generar el enlace de pago con Mercado Pago.");
  }

  if (!data?.init_point) {
    throw new Error(data?.error || "No se recibió el enlace de checkout.");
  }

  return {
    init_point: data.init_point,
    preference_id: data.preference_id,
  };
}

/**
 * Verifies a real Mercado Pago paymentId server-side and activates subscription
 */
export async function verifyAndActivatePayment({
  paymentId,
  preferenceId,
  groupId,
}: {
  paymentId: string;
  preferenceId?: string;
  groupId: string;
  userId?: string;
  planId?: "monthly" | "quarterly" | "annual";
}): Promise<{ success: boolean; message?: string }> {
  const { data, error } = await supabase.functions.invoke("mp-verify-payment", {
    body: {
      paymentId,
      preferenceId: preferenceId || null,
      groupId,
    },
  });

  if (error) {
    throw new Error(error.message || "No se pudo verificar el pago.");
  }

  if (!data?.success) {
    return {
      success: false,
      message: data?.message || data?.error || "El pago aún no ha sido aprobado.",
    };
  }

  return {
    success: true,
    message: data.message || "Suscripción activada con éxito.",
  };
}

/**
 * Fetches the payment history for a given music group
 */
export async function fetchGroupPayments(groupId: string): Promise<GroupPayment[]> {
  const { data, error } = await supabase
    .from("group_payments" as never)
    .select("*")
    .eq("group_id", groupId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching group payments:", error);
    return [];
  }

  return (data as GroupPayment[]) || [];
}

/**
 * Checks and increments group daily AI usage
 */
export async function checkGroupAIQuota(groupId: string): Promise<{
  allowed: boolean;
  reason?: string;
  message?: string;
  usage_today?: number;
  limit?: number;
  remaining?: number;
  is_active?: boolean;
}> {
  try {
    const { data, error } = await supabase.rpc("check_and_increment_group_ai_usage", {
      p_group_id: groupId,
    });

    if (error) {
      console.warn("Could not execute AI quota RPC:", error);
      return { allowed: false, message: "No se pudo verificar el cupo de IA." };
    }

    return (data as {
      allowed: boolean;
      reason?: string;
      message?: string;
      usage_today?: number;
      limit?: number;
      remaining?: number;
      is_active?: boolean;
    }) || { allowed: false };
  } catch (err) {
    console.warn("AI quota check failed:", err);
    return { allowed: false, message: "Error al verificar el cupo de IA." };
  }
}
