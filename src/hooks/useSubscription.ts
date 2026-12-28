import { useMemo } from "react";
import { useGroup } from "@/hooks/useGroupContext";
import { useUserRole } from "@/hooks/useUserRole";

export const FREE_PLAN_LIMITS = {
  maxSongs: 25,
  maxSetlists: 3,
  dailyAi: 1,
} as const;

export const PRO_PLAN_LIMITS = {
  dailyAi: 30,
} as const;

export function useSubscription() {
  const { activeGroup, isGroupAdmin, isGroupLeader } = useGroup();
  const { isAdmin } = useUserRole();

  const subscriptionInfo = useMemo(() => {
    if (!activeGroup) {
      return {
        hasGroup: false,
        status: "trialing" as const,
        isTrial: true,
        isActive: false,
        isExpired: false,
        isProAccess: true,
        daysRemaining: 30,
        plan: null,
        planName: "Prueba Pro (30 días)",
        trialEndsAt: null,
        subscriptionEndsAt: null,
        aiRequestsToday: 0,
        aiLimit: 8,
        canManage: false,
      };
    }

    const status = activeGroup.subscription_status || "trialing";
    const plan = activeGroup.subscription_plan || null;
    const trialEndsAt = activeGroup.trial_ends_at ? new Date(activeGroup.trial_ends_at) : null;
    const subscriptionEndsAt = activeGroup.subscription_ends_at ? new Date(activeGroup.subscription_ends_at) : null;
    const now = new Date();

    let isActive = false;
    let isTrial = false;
    let isExpired = false;
    let daysRemaining = 0;
    let planName = "Prueba Pro (30 días)";
    let aiLimit = 8;

    if (status === "active" && subscriptionEndsAt && subscriptionEndsAt > now) {
      isActive = true;
      isTrial = false;
      isExpired = false;
      const diffMs = subscriptionEndsAt.getTime() - now.getTime();
      daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      planName =
        plan === "annual"
          ? "Ministerio Pro Anual"
          : plan === "quarterly"
            ? "Ministerio Pro Trimestral"
            : "Ministerio Pro Mensual";
      aiLimit = PRO_PLAN_LIMITS.dailyAi;
    } else if (status === "trialing" && trialEndsAt) {
      const diffMs = trialEndsAt.getTime() - now.getTime();
      daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      if (now > trialEndsAt) {
        isExpired = true;
        isTrial = false;
        planName = "Plan Básico (Gratis)";
        aiLimit = FREE_PLAN_LIMITS.dailyAi;
      } else {
        isTrial = true;
        isExpired = false;
        planName = "Prueba Pro (30 días)";
        aiLimit = 8;
      }
    } else {
      isExpired = true;
      planName = "Plan Básico (Gratis)";
      aiLimit = FREE_PLAN_LIMITS.dailyAi;
    }

    const isProAccess = isActive || isTrial;
    const aiRequestsToday = activeGroup.ai_requests_today || 0;
    const canManage = isGroupAdmin || isGroupLeader || isAdmin;

    return {
      hasGroup: true,
      status,
      isTrial,
      isActive,
      isExpired,
      isProAccess,
      daysRemaining,
      plan,
      planName,
      trialEndsAt,
      subscriptionEndsAt,
      aiRequestsToday,
      aiLimit,
      canManage,
    };
  }, [activeGroup, isGroupAdmin, isGroupLeader, isAdmin]);

  return subscriptionInfo;
}
