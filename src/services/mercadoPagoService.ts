/**
 * Mercado Pago & Subscription Service for Privilegiados App
 * All preference creation and payment verification run securely on Supabase Edge Functions.
 */

import { supabase } from "@/integrations/supabase/client";
import type { GroupPayment } from "@/types";

export interface MembershipPlan {
  id: "monthly" | "quarterly" | "annual";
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
    name: "Plan Mensual",
    price: 30000,
    period: "por mes",
    durationDays: 30,
    description: "Acceso completo mes a mes para todo tu grupo de alabanza.",
    features: [
      "Todos los miembros del grupo incluidos",
      "Canciones, acordes y repertorios ilimitados",
      "Sesiones en vivo y modo atril sincronizado",
      "Asistente con Búsqueda Real + IA para Acordes y Secciones (50/día)",
      "Proyección de letras en vivo para la congregación",
      "Soporte directo",
    ],
  },
  {
    id: "quarterly",
    name: "Plan Trimestral",
    price: 75000,
    period: "por 3 meses",
    durationDays: 90,
    equivalentMonthly: 25000,
    savingsBadge: "Ahorrás 16%",
    badge: "Recomendado",
    popular: true,
    description: "La mejor opción para planificar el trimestre con descuento.",
    features: [
      "Todo lo incluido en el Plan Mensual",
      "Equivale a $25.000 ARS por mes",
      "Ahorro de $15.000 cada 3 meses",
      "Prioridad en nuevas funciones",
    ],
  },
  {
    id: "annual",
    name: "Plan Anual",
    price: 240000,
    period: "por 1 año",
    durationDays: 365,
    equivalentMonthly: 20000,
    savingsBadge: "Ahorrás 33% (4 meses gratis)",
    badge: "Mejor Valor",
    bestValue: true,
    description: "Máximo ahorro para la iglesia con 4 meses bonificados al año.",
    features: [
      "Todo lo incluido en los planes anteriores",
      "Equivale a $20.000 ARS por mes",
      "Ahorro total de $120.000 al año",
      "Asistencia y soporte prioritario VIP",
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
    throw new Error(error.message || "No se pudo generar el enlace de pago con Mercado Pago.");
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
