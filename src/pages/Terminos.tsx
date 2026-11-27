import { motion } from "framer-motion";
import { ArrowLeft, FileText, CheckCircle2, AlertCircle, Sparkles, Scale } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function Terminos() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4 border-b border-border/50 pb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="rounded-xl hover:bg-white/5"
            aria-label="Volver"
          >
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <Scale className="w-6 h-6 text-secondary" />
              <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                Términos de Servicio
              </h1>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Última actualización: 27 de Noviembre de 2026 • Privilegiados App
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-6 text-sm text-neutral-300 leading-relaxed">
          <section className="space-y-3 bg-card/40 p-5 rounded-2xl border border-border/40">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <FileText className="w-4 h-4 text-secondary" /> 1. Aceptación de los Términos
            </h2>
            <p>
              Al registrarte, descargar o utilizar <strong>Privilegiados App</strong> en cualquiera de sus versiones (Web
              o aplicación móvil para Android a través de Google Play Store), aceptas quedar legalmente vinculado por los
              presentes Términos y Condiciones de Servicio. Si no estás de acuerdo con alguno de estos términos, no debes
              utilizar la plataforma.
            </p>
          </section>

          <section className="space-y-3 bg-card/40 p-5 rounded-2xl border border-border/40">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-secondary" /> 2. Propósito y Uso Aceptable
            </h2>
            <p>
              Privilegiados App es una herramienta de organización, gestión de repertorios, acordes, ensayos y eventos para
              directores musicales, bandas y congregaciones de adoración.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-neutral-300">
              <li>El usuario se compromete a hacer un uso respetuoso y conforme a las leyes de derechos de autor vigentes respecto a letras y arreglos musicales compartidos con su equipo.</li>
              <li>Está prohibido utilizar la plataforma para difundir material ofensivo, realizar intentos de intrusión informática o abusar de los límites de cuota de inteligencia artificial.</li>
            </ul>
          </section>

          <section className="space-y-3 bg-card/40 p-5 rounded-2xl border border-border/40">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-secondary" /> 3. Planes, Membresías y Pagos
            </h2>
            <p>
              Ofrecemos planes gratuitos y planes de suscripción premium para grupos musicales que amplían la capacidad de
              miembros, repertorios y asistencias de IA.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-neutral-300">
              <li>
                <strong>Aplicación Android (Google Play):</strong> Las suscripciones se gestionan y cobran de manera segura a través de <em>Google Play Billing</em>, sujetas a las condiciones de facturación de Google Play.
              </li>
              <li>
                <strong>Navegador Web:</strong> Los pagos y suscripciones en la versión de escritorio se procesan a través de <em>Mercado Pago</em>.
              </li>
              <li>
                <strong>Cancelaciones:</strong> Puedes cancelar tu suscripción en cualquier momento desde Google Play Subscriptions (en Android) o desde el panel de Mercado Pago. El servicio premium permanecerá activo hasta el fin del ciclo facturado.
              </li>
            </ul>
          </section>

          <section className="space-y-3 bg-card/40 p-5 rounded-2xl border border-border/40">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-secondary" /> 4. Modificaciones y Contacto
            </h2>
            <p>
              Nos reservamos el derecho de actualizar estos Términos periódicamente. Cualquier cambio significativo será
              notificado dentro de la aplicación o por correo electrónico.
            </p>
          </section>
        </div>

        {/* Footer links */}
        <div className="pt-6 border-t border-border/40 flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex gap-4">
            <Link to="/privacidad" className="hover:text-foreground underline">
              Política de Privacidad
            </Link>
            <Link to="/eliminar-cuenta" className="hover:text-foreground underline">
              Eliminar Cuenta
            </Link>
          </div>
          <p>© {new Date().getFullYear()} Privilegiados App. Todos los derechos reservados.</p>
        </div>
      </div>
    </div>
  );
}
