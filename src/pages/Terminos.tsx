import { ArrowLeft, FileText, CheckCircle2, AlertCircle, Sparkles, Scale } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function Terminos() {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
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
              <Scale className="w-6 h-6 text-secondary" />
              <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                Términos de Servicio
              </h1>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Última actualización: 7 de Diciembre de 2026 • Privilegiados App
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-6 text-sm text-muted-foreground leading-relaxed">
          <section className="space-y-3 bg-card p-5 rounded-2xl border border-border shadow-sm">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <FileText className="w-4 h-4 text-secondary" /> 1. Aceptación de los Términos
            </h2>
            <p>
              Al registrarte, descargar o utilizar <strong className="text-foreground">Privilegiados App</strong> en cualquiera de sus versiones (Web
              o aplicación móvil para Android a través de Google Play Store), aceptas quedar legalmente vinculado por los
              presentes Términos y Condiciones de Servicio. Si no estás de acuerdo con alguno de estos términos, no debes
              utilizar la plataforma.
            </p>
          </section>

          <section className="space-y-3 bg-card p-5 rounded-2xl border border-border shadow-sm">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-secondary" /> 2. Propósito y Uso Aceptable
            </h2>
            <p>
              Privilegiados App es una herramienta de organización, gestión de repertorios, acordes, ensayos y eventos para
              directores musicales, bandas y congregaciones de adoración.
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>El usuario se compromete a hacer un uso respetuoso y conforme a las leyes de derechos de autor vigentes respecto a letras y arreglos musicales compartidos con su equipo.</li>
              <li>Está prohibido utilizar la plataforma para difundir material ofensivo, realizar intentos de intrusión informática o abusar de los límites de cuota de inteligencia artificial.</li>
            </ul>
          </section>

          <section className="space-y-3 bg-card p-5 rounded-2xl border border-border shadow-sm">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-secondary" /> 3. Planes, Membresías y Pagos
            </h2>
            <p>
              Ofrecemos un período de prueba gratuito y planes de membresía para grupos musicales que amplían la capacidad de
              asistencias de IA y funciones colaborativas.
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-foreground">Administración de Membresías:</strong> Los administradores del grupo pueden consultar el estado de la suscripción y gestionar la renovación desde el panel web correspondiente.
              </li>
              <li>
                <strong className="text-foreground">Cancelaciones:</strong> El servicio contratado permanecerá activo hasta finalizar el ciclo facturado.
              </li>
            </ul>
          </section>

          <section className="space-y-3 bg-card p-5 rounded-2xl border border-border shadow-sm">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-secondary" /> 4. Modificaciones y Contacto
            </h2>
            <p>
              Nos reservamos el derecho de actualizar estos Términos periódicamente. Para consultas o soporte puedes escribirnos a{" "}
              <a href="mailto:info@privilegiados.app" className="text-secondary underline font-semibold">
                info@privilegiados.app
              </a>
              .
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
