import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Check,
  Loader2,
  ArrowLeft,
  Minus,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useGroup } from "@/hooks/useGroupContext";
import { useSubscription, FREE_PLAN_LIMITS } from "@/hooks/useSubscription";
import {
  MEMBERSHIP_PLANS,
  MembershipPlan,
  createMercadoPagoPreference,
  verifyAndActivatePayment,
  fetchGroupPayments,
  isAndroidTWA,
} from "@/services/mercadoPagoService";
import {
  getPlayBillingProducts,
  purchasePlaySubscription,
  PlayBillingProduct,
} from "@/services/googlePlayBillingService";
import { format } from "date-fns";
import { es } from "date-fns/locale";

const COMPARISON_ROWS = [
  { label: "Miembros del grupo", basic: "Todos incluidos", pro: "Todos incluidos" },
  { label: "Canciones guardadas", basic: `Hasta ${FREE_PLAN_LIMITS.maxSongs}`, pro: "Ilimitadas" },
  { label: "Repertorios", basic: `Hasta ${FREE_PLAN_LIMITS.maxSetlists}`, pro: "Ilimitados" },
  { label: "Sesión En Vivo y Modo Atril", basic: null, pro: "Incluido" },
  { label: "Asistente IA de Acordes", basic: "1 / día", pro: "30 / día" },
  { label: "Exportar PDF y Estadísticas", basic: null, pro: "Completas" },
];

export default function Membresia() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeGroup, refetchGroups } = useGroup();
  const subscription = useSubscription();

  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "quarterly" | "annual">("quarterly");
  const [processingPlan, setProcessingPlan] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [playBillingAvailable, setPlayBillingAvailable] = useState(false);
  const [playItems, setPlayItems] = useState<Record<string, PlayBillingProduct>>({});
  const isPlayApp = isAndroidTWA();

  const { data: payments = [], refetch: refetchPayments } = useQuery({
    queryKey: ["group-payments", activeGroup?.id],
    queryFn: () => fetchGroupPayments(activeGroup!.id),
    enabled: !!activeGroup?.id,
  });

  useEffect(() => {
    if (!isPlayApp) return;
    let active = true;
    const skus = MEMBERSHIP_PLANS.map((p) => p.playSku);
    getPlayBillingProducts(skus).then(({ available, items }) => {
      if (!active) return;
      setPlayBillingAvailable(available);
      setPlayItems(items);
    });
    return () => {
      active = false;
    };
  }, [isPlayApp]);

  useEffect(() => {
    const status = searchParams.get("status") || searchParams.get("collection_status");
    const paymentId = searchParams.get("payment_id") || searchParams.get("collection_id");
    const preferenceId = searchParams.get("preference_id");

    if ((status === "success" || status === "approved") && activeGroup && user) {
      if (!paymentId || !/^\d+$/.test(paymentId)) {
        toast.info("Pago en verificación", {
          description: "Estamos aguardando la confirmación oficial del pago.",
        });
        setSearchParams({});
        return;
      }

      setVerifying(true);
      verifyAndActivatePayment({
        paymentId,
        preferenceId: preferenceId || undefined,
        groupId: activeGroup.id,
      })
        .then((res) => {
          if (res.success) {
            toast.success("¡Ministerio Pro activado!", {
              description: "Todas las funciones Pro ya están habilitadas para tu grupo.",
            });
            refetchGroups();
            refetchPayments();
          } else {
            toast.info("Estado del pago", {
              description: res.message || "El pago aún se encuentra en proceso.",
            });
          }
          setSearchParams({});
        })
        .catch((err) => {
          console.error(err);
          toast.error("No se pudo confirmar el pago", {
            description: "Si el cobro se realizó, la activación se completará automáticamente.",
          });
        })
        .finally(() => {
          setVerifying(false);
        });
    } else if (status === "pending" || status === "in_process") {
      toast.info("Pago pendiente de acreditación", {
        description: "La membresía se activará automáticamente cuando se acredite.",
      });
      setSearchParams({});
    } else if (status === "failure" || status === "rejected") {
      toast.error("El pago no se completó", {
        description: "Puedes intentar nuevamente cuando quieras.",
      });
      setSearchParams({});
    }
  }, [searchParams, activeGroup, user, refetchGroups, refetchPayments, setSearchParams]);

  const handleWebCheckout = async (plan: MembershipPlan) => {
    if (!activeGroup || !user) {
      toast.error("Debes tener un grupo activo seleccionado.");
      return;
    }
    if (!subscription.canManage) {
      toast.error("Solo los administradores o líderes del grupo pueden gestionar suscripciones.");
      return;
    }
    if (isPlayApp) return;

    setProcessingPlan(plan.id);
    try {
      const preference = await createMercadoPagoPreference({
        groupId: activeGroup.id,
        groupName: activeGroup.name,
        planId: plan.id,
        userId: user.id,
        userEmail: user.email,
        userName: user.user_metadata?.full_name,
      });

      if (preference.init_point) {
        toast.info("Redirigiendo al checkout seguro...");
        window.location.href = preference.init_point;
      }
    } catch (err: any) {
      console.error(err);
      toast.error("No se pudo iniciar el pago", {
        description: err.message || "Verifica tu conexión.",
      });
    } finally {
      setProcessingPlan(null);
    }
  };

  const handlePlayCheckout = async (plan: MembershipPlan) => {
    if (!activeGroup || !user) {
      toast.error("Debes tener un grupo activo seleccionado.");
      return;
    }
    if (!subscription.canManage) {
      toast.error("Solo los administradores o líderes del grupo pueden activar Google Play.");
      return;
    }

    setProcessingPlan(plan.id);
    try {
      const res = await purchasePlaySubscription({
        sku: plan.playSku,
        planId: plan.id,
        groupId: activeGroup.id,
      });
      if (res.success) {
        toast.success("¡Ministerio Pro activado!", {
          description: res.message || "Suscripción verificada con Google Play.",
        });
        refetchGroups();
        refetchPayments();
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        toast.error("No se pudo completar la suscripción", {
          description: err?.message || "Intenta nuevamente desde Google Play.",
        });
      }
    } finally {
      setProcessingPlan(null);
    }
  };

  const aiPercentage = Math.min(100, (subscription.aiRequestsToday / Math.max(1, subscription.aiLimit)) * 100);

  return (
    <main className="flex-1 pt-20 pb-24 px-3 sm:px-6 lg:px-8 safe-top safe-bottom max-w-5xl mx-auto w-full overflow-x-hidden">
      {/* Top Navigation */}
      <div className="flex items-center justify-between mb-5">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
          className="text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl h-9 px-3 font-semibold text-xs gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver
        </Button>

        <Badge variant="outline" className="text-xs font-semibold px-3 py-1 bg-muted/60 border-border text-foreground rounded-xl">
          {activeGroup?.name || "Sin Grupo"}
        </Badge>
      </div>

      {/* Compact Header */}
      <div className="mb-6 space-y-1">
        <p className="text-[11px] font-bold uppercase tracking-widest text-secondary">
          Ministerio Pro
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
          Una sola suscripción para todo tu grupo
        </h1>
        <p className="text-muted-foreground text-xs sm:text-sm">
          Todos los músicos, cantantes y directores incluidos bajo un único plan compartido.
        </p>
      </div>

      {/* Verification Loader */}
      {verifying && (
        <Card className="p-4 mb-6 border-secondary/30 bg-secondary/10 rounded-2xl flex items-center justify-center gap-3">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <p className="text-xs sm:text-sm font-bold text-foreground">Confirmando suscripción del grupo...</p>
        </Card>
      )}

      {/* Single Unified Status & AI Quota Strip */}
      <Card className="surface-glass p-4 sm:p-5 rounded-2xl mb-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-extrabold text-foreground">
              {subscription.planName}
            </span>
            {subscription.isActive && (
              <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-0 text-[10px] font-bold px-2 py-0">
                Activo
              </Badge>
            )}
            {subscription.isTrial && (
              <Badge className="bg-sky-500/15 text-sky-600 dark:text-sky-400 border-0 text-[10px] font-bold px-2 py-0">
                {subscription.daysRemaining} días restantes
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground truncate">
            {subscription.isActive && subscription.subscriptionEndsAt
              ? `Vigente hasta el ${format(subscription.subscriptionEndsAt, "dd 'de' MMM, yyyy", { locale: es })}`
              : subscription.isTrial
                ? "Acceso Pro completo durante tus primeros 30 días."
                : `Plan Básico: hasta ${FREE_PLAN_LIMITS.maxSongs} canciones, ${FREE_PLAN_LIMITS.maxSetlists} repertorios y 1 consulta IA/día.`}
          </p>
        </div>

        <div className="sm:w-52 shrink-0 space-y-1.5 pt-3 sm:pt-0 border-t sm:border-t-0 sm:border-l border-border/60 sm:pl-4">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-muted-foreground">Consultas IA hoy</span>
            <span className="text-foreground tabular-nums">
              {subscription.aiRequestsToday} / {subscription.aiLimit}
            </span>
          </div>
          <Progress value={aiPercentage} className="h-1.5 bg-muted" />
        </div>
      </Card>

      {/* Symmetric 3-Column Pricing Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 items-stretch">
        {MEMBERSHIP_PLANS.map((plan) => {
          const isSelected = selectedPlan === plan.id;
          const isCurrentActive = subscription.isActive && subscription.plan === plan.id;
          const playProduct = playItems[plan.playSku];
          const displayMonthly = plan.equivalentMonthly || plan.price;

          return (
            <Card
              key={plan.id}
              onClick={() => setSelectedPlan(plan.id)}
              className={`card-interactive p-5 rounded-2xl flex flex-col justify-between relative cursor-pointer transition-all ${
                plan.popular
                  ? "border-secondary/60 ring-1 ring-secondary/25 bg-card"
                  : isSelected
                    ? "border-primary/40 bg-card"
                    : "bg-card/75"
              }`}
            >
              <div>
                {/* Top Row: Plan Name & Badge */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="font-extrabold text-base text-foreground">{plan.name}</h3>
                  {plan.savingsBadge && (
                    <Badge
                      className={`border-0 text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                        plan.bestValue
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-secondary/15 text-secondary"
                      }`}
                    >
                      {plan.savingsBadge}
                    </Badge>
                  )}
                </div>

                {/* Price Display */}
                <div className="mb-3">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black tracking-tight text-foreground">
                      {playBillingAvailable && playProduct?.formattedPrice && plan.id === "monthly"
                        ? playProduct.formattedPrice
                        : `$${displayMonthly.toLocaleString("es-AR")}`}
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">/ mes</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground font-medium mt-1">
                    {plan.id === "monthly"
                      ? "Facturación mensual"
                      : `Total: ${
                          playBillingAvailable && playProduct?.formattedPrice
                            ? playProduct.formattedPrice
                            : `$${plan.price.toLocaleString("es-AR")} ARS`
                        } cada ${plan.period}`}
                  </p>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                  {plan.description}
                </p>
              </div>

              {/* Action CTA */}
              <div className="pt-3 border-t border-border/60">
                {isPlayApp ? (
                  playBillingAvailable ? (
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlayCheckout(plan);
                      }}
                      disabled={processingPlan === plan.id || !subscription.canManage}
                      className={`w-full h-10 rounded-xl font-bold text-xs gap-1.5 ${
                        plan.popular
                          ? "bg-secondary text-primary-foreground hover:opacity-90"
                          : "bg-muted hover:bg-muted/80 text-foreground border border-border/70"
                      }`}
                    >
                      {processingPlan === plan.id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Procesando...
                        </>
                      ) : isCurrentActive ? (
                        "Plan Activo"
                      ) : (
                        "Suscribirse con Google Play"
                      )}
                    </Button>
                  ) : (
                    <div className="h-10 rounded-xl bg-muted/60 border border-border/70 flex items-center justify-center text-[11px] font-semibold text-muted-foreground px-3">
                      Disponible vía Google Play
                    </div>
                  )
                ) : (
                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleWebCheckout(plan);
                    }}
                    disabled={processingPlan === plan.id || !subscription.canManage}
                    className={`w-full h-10 rounded-xl font-bold text-xs gap-1.5 ${
                      plan.popular
                        ? "bg-secondary text-primary-foreground hover:opacity-90"
                        : "bg-muted hover:bg-muted/80 text-foreground border border-border/70"
                    }`}
                  >
                    {processingPlan === plan.id ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Conectando...
                      </>
                    ) : isCurrentActive ? (
                      "Renovar Plan"
                    ) : (
                      `Activar ${plan.name}`
                    )}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Clean Básico vs Ministerio Pro Comparison */}
      <Card className="surface-glass rounded-2xl overflow-hidden mb-8">
        <div className="px-4 sm:px-5 py-3.5 border-b border-border/70 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-foreground">Básico vs. Ministerio Pro</h2>
          <span className="text-[11px] font-semibold text-muted-foreground">Comparativa rápida</span>
        </div>

        <div className="divide-y divide-border/60 text-xs">
          <div className="grid grid-cols-12 px-4 sm:px-5 py-2.5 bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <div className="col-span-6">Funcionalidad</div>
            <div className="col-span-3 text-center">Básico</div>
            <div className="col-span-3 text-center text-secondary">Pro</div>
          </div>

          {COMPARISON_ROWS.map((row) => (
            <div key={row.label} className="grid grid-cols-12 px-4 sm:px-5 py-3 items-center">
              <div className="col-span-6 font-semibold text-foreground pr-2">{row.label}</div>
              <div className="col-span-3 text-center text-muted-foreground flex justify-center">
                {row.basic ? (
                  <span>{row.basic}</span>
                ) : (
                  <Minus className="w-3.5 h-3.5 text-muted-foreground/40" />
                )}
              </div>
              <div className="col-span-3 text-center font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{row.pro}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Payment History (when available) */}
      {payments.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-foreground">
              Historial de Pagos
            </h3>
            <span className="text-xs text-muted-foreground">{payments.length} registros</span>
          </div>

          <Card className="surface-glass rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/50 text-muted-foreground uppercase font-bold text-[10px] border-b border-border/70">
                  <tr>
                    <th className="p-3">Fecha</th>
                    <th className="p-3">Plan</th>
                    <th className="p-3">Monto</th>
                    <th className="p-3">Medio</th>
                    <th className="p-3">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/20 transition-colors">
                      <td className="p-3 font-medium text-foreground">
                        {p.created_at ? format(new Date(p.created_at), "dd/MM/yyyy") : "-"}
                      </td>
                      <td className="p-3 capitalize font-semibold text-foreground">
                        {p.plan === "annual" ? "Anual" : p.plan === "quarterly" ? "Trimestral" : "Mensual"}
                      </td>
                      <td className="p-3 font-bold text-foreground">
                        ${Number(p.amount).toLocaleString("es-AR")} ARS
                      </td>
                      <td className="p-3 text-muted-foreground uppercase text-[10px]">
                        {p.payment_type === "google_play"
                          ? "Google Play"
                          : p.payment_type || (isPlayApp ? "Google Play" : "Mercado Pago")}
                      </td>
                      <td className="p-3">
                        <Badge
                          className={`text-[10px] uppercase font-bold px-2 py-0 border-0 ${
                            p.status === "approved"
                              ? "bg-emerald-500/15 text-emerald-500"
                              : "bg-amber-500/15 text-amber-500"
                          }`}
                        >
                          {p.status === "approved" ? "Aprobado" : p.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
