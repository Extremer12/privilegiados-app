import { ArrowLeft, Shield, Lock, Eye, Database, Trash2, Mail } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function Privacidad() {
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
              <Shield className="w-6 h-6 text-secondary" />
              <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
                Política de Privacidad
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
              <Eye className="w-4 h-4 text-secondary" /> 1. Información General
            </h2>
            <p>
              En <strong className="text-foreground">Privilegiados App</strong> («nosotros», «nuestra plataforma»), accesible desde{" "}
              <a href="https://privilegiados.vercel.app" className="text-secondary underline">
                privilegiados.vercel.app
              </a>{" "}
              y nuestra aplicación móvil para Android, la privacidad y seguridad de los datos de nuestros usuarios, líderes musicales y
              congregaciones es nuestra máxima prioridad.
            </p>
            <p>
              Esta política describe qué datos personales recopilamos, cómo los utilizamos, protegemos y los derechos que
              tienes sobre tu información, en pleno cumplimiento de las políticas de privacidad y requisitos de seguridad de Google Play Store.
            </p>
          </section>

          <section className="space-y-3 bg-card p-5 rounded-2xl border border-border shadow-sm">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Database className="w-4 h-4 text-secondary" /> 2. Datos que Recopilamos
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-foreground">Información de Cuenta:</strong> Nombre completo, correo electrónico, foto de perfil (avatar) y credenciales seguras (gestionadas mediante Supabase Auth y Google OAuth).
              </li>
              <li>
                <strong className="text-foreground">Información de Grupos y Contenido Musical:</strong> Canciones, acordes, letras, repertorios (setlists), notas de ensayo, eventos de culto y grabaciones de audio cargadas por el equipo.
              </li>
              <li>
                <strong className="text-foreground">Notificaciones Push:</strong> Tokens de suscripción push del navegador y dispositivo para enviar recordatorios de ensayos, repertorios aprobados y actividad del grupo.
              </li>
              <li>
                <strong className="text-foreground">Transacciones y Membresías:</strong> Identificadores de suscripción y comprobantes emitidos por nuestros procesadores autorizados. <em>Nunca almacenamos ni tenemos acceso a números completos de tarjetas de crédito o débito.</em>
              </li>
            </ul>
          </section>

          <section className="space-y-3 bg-card p-5 rounded-2xl border border-border shadow-sm">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Lock className="w-4 h-4 text-secondary" /> 3. Uso de la Información y Seguridad
            </h2>
            <p>Utilizamos tu información exclusivamente para:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Permitir la colaboración segura dentro de tu grupo o ministerio musical.</li>
              <li>Sincronizar repertorios y acordes en tiempo real durante los servicios en vivo.</li>
              <li>Asistirte con inteligencia artificial en la estructuración de acordes mediante Google Gemini (procesado de forma segura en nuestros servidores, sin asociar datos personales identificables a los modelos).</li>
              <li>Garantizar el aislamiento multi-inquilino (Row-Level Security en PostgreSQL), impidiendo que miembros de otras congregaciones accedan al contenido privado de tu grupo.</li>
            </ul>
          </section>

          <section className="space-y-3 bg-card p-5 rounded-2xl border border-border shadow-sm">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-secondary" /> 4. Eliminación de Datos y Cuenta
            </h2>
            <p>
              Respetamos tu derecho a solicitar la eliminación permanente de tus datos personales y de tu cuenta en
              cualquier momento:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-foreground">Desde la App:</strong> Puedes acceder a <em>Mi Perfil &gt; Zona de Peligro &gt; Eliminar mi Cuenta</em>. La eliminación borra de inmediato tus datos de perfil, membresías y accesos.
              </li>
              <li>
                <strong className="text-foreground">Desde la Web (Página Pública de Baja):</strong> Si desinstalaste la aplicación o deseas solicitar la baja vía web, visita{" "}
                <Link to="/eliminar-cuenta" className="text-secondary underline font-semibold">
                  privilegiados.vercel.app/eliminar-cuenta
                </Link>.
              </li>
            </ul>
          </section>

          <section className="space-y-3 bg-card p-5 rounded-2xl border border-border shadow-sm">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Mail className="w-4 h-4 text-secondary" /> 5. Contacto y Soporte
            </h2>
            <p>
              Si tienes preguntas sobre esta Política de Privacidad, solicitudes de acceso/rectificación de datos o soporte técnico, escríbenos a nuestro correo oficial:{" "}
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
            <Link to="/terminos" className="hover:text-foreground underline">
              Términos de Servicio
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
