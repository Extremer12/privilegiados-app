import { useState } from "react";
import { ArrowLeft, Trash2, AlertTriangle, ShieldCheck, Mail, CheckCircle2, Loader2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { deleteUserAccount } from "@/services/groupService";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function EliminarCuenta() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [contactEmail, setContactEmail] = useState("");
  const [reason, setReason] = useState("");
  const [submittingManual, setSubmittingManual] = useState(false);
  const [manualSubmitted, setManualSubmitted] = useState(false);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  const handleSelfDelete = async () => {
    if (!user) return;
    setIsDeleting(true);
    try {
      await deleteUserAccount(user.id);
      await signOut();
      toast.success("Tu cuenta ha sido eliminada permanentemente.");
      navigate("/auth");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al eliminar la cuenta.";
      toast.error(msg || "Error al eliminar la cuenta. Inténtalo de nuevo o contáctanos.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleManualRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = contactEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error("Por favor ingresa un correo electrónico válido.");
      return;
    }

    setSubmittingManual(true);
    try {
      const { error } = await supabase
        .from("account_deletion_requests")
        .insert({
          email: cleanEmail,
          reason: reason.trim() || null,
        });

      if (error) throw error;

      setManualSubmitted(true);
      toast.success("Solicitud registrada. Procesaremos la baja en un plazo máximo de 48 horas.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "No se pudo enviar la solicitud.";
      toast.error("Error al registrar solicitud", {
        description: `${msg}. También puedes escribirnos a info@privilegiados.app`,
      });
    } finally {
      setSubmittingManual(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4 border-b border-border/50 pb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleBack}
            className="rounded-xl hover:bg-muted"
            aria-label="Volver"
          >
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <Trash2 className="w-6 h-6 text-red-500" />
              <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                Eliminación de Cuenta y Datos
              </h1>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Recurso oficial de cumplimiento con las políticas de Google Play
            </p>
          </div>
        </div>

        {/* Informative Alert */}
        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2.5 text-red-500 dark:text-red-400 font-bold text-sm">
            <AlertTriangle className="w-5 h-5" />
            ¿Qué sucede al eliminar tu cuenta?
          </div>
          <p className="text-xs text-foreground/85 leading-relaxed">
            La eliminación de tu cuenta es <strong>permanente e irreversible</strong>. Se eliminará tu perfil,
            avatar, accesos a grupos musicales, registros de asistencia, suscripciones push y notas personales. Si eres el único administrador
            de un grupo sin más miembros, el grupo y sus canciones asociadas se eliminarán para proteger tu privacidad.
          </p>
        </div>

        {/* CASE A: User is LOGGED IN */}
        {user ? (
          <div className="bg-card border border-border rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-secondary/15 flex items-center justify-center text-secondary font-bold">
                {user.email?.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-semibold">Sesión activa como:</p>
                <p className="text-sm font-bold text-foreground">{user.email}</p>
              </div>
            </div>

            <div className="pt-4 border-t border-border space-y-4">
              <label className="flex items-start gap-3 cursor-pointer text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-border text-red-500 focus:ring-red-500"
                />
                <span>
                  Entiendo que esta acción borrará permanentemente mi usuario y todos mis datos asociados sin posibilidad de recuperación.
                </span>
              </label>

              <Button
                variant="destructive"
                disabled={!confirmed || isDeleting}
                onClick={handleSelfDelete}
                className="w-full h-11 rounded-xl font-bold gap-2 bg-red-600 hover:bg-red-700 text-white"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Eliminando cuenta...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" /> Confirmar y Eliminar mi Cuenta Definitivamente
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          /* CASE B: User is NOT logged in (Web public removal request) */
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-secondary" /> Opción 1: Desde la Aplicación
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Si aún tienes instalada la app o puedes iniciar sesión, hazlo directamente en:
              </p>
              <div className="bg-muted p-3 rounded-xl border border-border font-mono text-xs text-foreground">
                Menú Más &gt; Mi Perfil &gt; Zona de Peligro &gt; Eliminar mi Cuenta
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <Mail className="w-4 h-4 text-secondary" /> Opción 2: Solicitud vía Web (si ya desinstalaste la App)
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Ingresa el correo electrónico con el cual te registraste en Privilegiados App. Procesaremos la eliminación
                definitiva de tu cuenta y datos asociados en un plazo máximo de 48 horas (también puedes escribir a{" "}
                <a href="mailto:info@privilegiados.app" className="text-secondary underline font-semibold">
                  info@privilegiados.app
                </a>
                ):
              </p>

              {manualSubmitted ? (
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl flex items-center gap-3 text-emerald-600 dark:text-emerald-400 text-xs">
                  <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                  <span>
                    Hemos registrado tu solicitud de eliminación para <strong>{contactEmail}</strong>. Completaremos la baja en un máximo de 48 horas.
                  </span>
                </div>
              ) : (
                <form onSubmit={handleManualRequest} className="space-y-3 pt-2">
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="tu-correo@ejemplo.com"
                    required
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-secondary/50"
                  />
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Motivo (opcional)"
                    maxLength={250}
                    className="w-full h-11 px-4 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-secondary/50"
                  />
                  <Button
                    type="submit"
                    disabled={submittingManual}
                    className="w-full h-11 rounded-xl font-bold bg-secondary hover:bg-secondary/90 text-secondary-foreground"
                  >
                    {submittingManual ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-2" /> Enviando solicitud...
                      </>
                    ) : (
                      "Enviar Solicitud de Eliminación de Datos"
                    )}
                  </Button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Footer links */}
        <div className="pt-6 border-t border-border/40 flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex gap-4">
            <Link to="/privacidad" className="hover:text-foreground underline">
              Política de Privacidad
            </Link>
            <Link to="/terminos" className="hover:text-foreground underline">
              Términos de Servicio
            </Link>
          </div>
          <p>© {new Date().getFullYear()} Privilegiados App. Todos los derechos reservados.</p>
        </div>
      </div>
    </div>
  );
}
