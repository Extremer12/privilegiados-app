/**
 * Google Play Billing (Digital Goods API v2.1 + PaymentRequest) for Android TWA (PWABuilder)
 */
import { supabase } from "@/integrations/supabase/client";

export interface PlayBillingProduct {
  itemId: string;
  title: string;
  formattedPrice: string;
}

interface DigitalGoodsService {
  getDetails: (itemIds: string[]) => Promise<
    Array<{
      itemId: string;
      title: string;
      price?: { currency: string; value: string };
      description?: string;
    }>
  >;
}

declare global {
  interface Window {
    getDigitalGoodsService?: (serviceProvider: string) => Promise<DigitalGoodsService>;
  }
}

const PLAY_BILLING_METHOD = "https://play.google.com/billing";

export async function getPlayBillingProducts(
  skus: string[],
): Promise<{ available: boolean; items: Record<string, PlayBillingProduct> }> {
  if (typeof window === "undefined" || typeof window.getDigitalGoodsService !== "function") {
    return { available: false, items: {} };
  }

  try {
    const service = await window.getDigitalGoodsService(PLAY_BILLING_METHOD);
    if (!service) {
      return { available: false, items: {} };
    }

    const items: Record<string, PlayBillingProduct> = {};
    try {
      const details = await service.getDetails(skus);
      for (const item of details) {
        const currency = item.price?.currency || "ARS";
        const numeric = Number(item.price?.value || 0);
        const formattedPrice = item.price?.value
          ? new Intl.NumberFormat("es-AR", {
              style: "currency",
              currency,
              maximumFractionDigits: 0,
            }).format(numeric)
          : "";

        items[item.itemId] = {
          itemId: item.itemId,
          title: item.title,
          formattedPrice,
        };
      }
    } catch {
      // Service exists even if SKU details couldn't be pre-fetched yet
    }

    return { available: true, items };
  } catch {
    return { available: false, items: {} };
  }
}

export async function purchasePlaySubscription({
  sku,
  planId,
  groupId,
}: {
  sku: "pro_mensual" | "pro_trimestral" | "pro_anual";
  planId: "monthly" | "quarterly" | "annual";
  groupId: string;
}): Promise<{ success: boolean; message?: string }> {
  if (typeof window === "undefined" || typeof window.PaymentRequest !== "function") {
    throw new Error("Google Play Billing no está disponible en este dispositivo.");
  }

  const paymentMethods = [
    {
      supportedMethods: PLAY_BILLING_METHOD,
      data: { sku },
    },
  ];

  const paymentDetails = {
    total: {
      label: "Ministerio Pro",
      amount: { currency: "ARS", value: "0" },
    },
  };

  const request = new window.PaymentRequest(paymentMethods, paymentDetails);
  let paymentResponse: PaymentResponse;
  try {
    paymentResponse = await request.show();
  } catch (err: any) {
    const msg = String(err?.message || "");
    if (msg.includes("only supported in Trusted Web Activity") || msg.includes("not supported")) {
      throw new Error(
        "Google Play Billing requiere que la app esté instalada desde Google Play Store y verificada en modo nativo (sin barra de navegador arriba). Asegúrate de tener Google Chrome como navegador y reinstala la app desde Play Store.",
      );
    }
    throw err;
  }

  const details = paymentResponse.details as { purchaseToken?: string } | undefined;
  const purchaseToken = details?.purchaseToken;

  if (!purchaseToken) {
    await paymentResponse.complete("fail");
    throw new Error("Google Play no devolvió el token de compra.");
  }

  await paymentResponse.complete("success");

  const { data, error } = await supabase.functions.invoke("play-verify-subscription", {
    body: {
      groupId,
      planId,
      sku,
      purchaseToken,
    },
  });

  if (error) {
    throw new Error(error.message || "No se pudo verificar la suscripción con el servidor.");
  }

  if (!data?.success) {
    throw new Error(data?.message || data?.error || "La suscripción no pudo activarse.");
  }

  return {
    success: true,
    message: data.message || "¡Ministerio Pro activado con Google Play!",
  };
}
