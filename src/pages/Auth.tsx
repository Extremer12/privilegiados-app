import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Mail, Lock, User, ChevronDown, ChevronUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

const Particles = () => {
  const particles = useMemo(
    () =>
      Array.from({ length: 25 }).map((_, i) => ({
        id: i,
        size: Math.random() * 4 + 2,
        x: Math.random() * 100,
        y: Math.random() * 100,
        driftX: Math.random() * 100 - 50,
        duration: Math.random() * 20 + 15,
        delay: Math.random() * 10,
      })),
    [],
  );

  return (
    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-yellow-500/50"
          style={{
            width: p.size,
            height: p.size,
            left: `${p.x}%`,
            top: `${p.y}%`,
            boxShadow: `0 0 ${p.size * 3}px rgba(234, 179, 8, 0.8)`,
          }}
          animate={{
            y: [0, -800],
            x: [0, p.driftX],
            opacity: [0, 1, 0],
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            delay: p.delay,
            ease: "linear",
          }}
        />
      ))}
    </div>
  );
};

const Auth = () => {
  const [loading, setLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const { signInWithGoogle, signInWithEmail, signUpWithEmail, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";

  useEffect(() => {
    if (user) {
      navigate(redirect);
    }
  }, [user, navigate, redirect]);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Ocurrió un error inesperado";
      toast.error("Error de autenticación", {
        description: message,
      });
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Ingresa tu correo electrónico");
      return;
    }

    if (isForgotPassword) {
      setEmailLoading(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/perfil`,
        });
        if (error) throw error;
        toast.success("Correo enviado", {
          description: "Revisa tu bandeja de entrada para restablecer tu contraseña.",
        });
        setIsForgotPassword(false);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "No se pudo enviar el correo";
        toast.error("Error al recuperar contraseña", { description: message });
      } finally {
        setEmailLoading(false);
      }
      return;
    }

    if (!password) {
      toast.error("Completa correo y contraseña");
      return;
    }

    if (isRegister && password.length < 6) {
      toast.error("La contraseña debe tener al menos 6 caracteres");
      return;
    }

    setEmailLoading(true);
    try {
      if (isRegister) {
        const { needsEmailConfirmation } = await signUpWithEmail(email, password, fullName);
        if (needsEmailConfirmation) {
          toast.success("Cuenta creada", {
            description: "Revisa tu correo electrónico para confirmar tu cuenta e iniciar sesión.",
          });
          setIsRegister(false);
        } else {
          toast.success("¡Bienvenido a Privilegiados App!");
        }
      } else {
        await signInWithEmail(email, password);
        toast.success("Sesión iniciada");
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "No se pudo autenticar";
      toast.error("Error de acceso", {
        description: message,
      });
    } finally {
      setEmailLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-end pb-12 relative overflow-hidden bg-black">
      {/* Background Image with Slow Zoom & Gradient Overlay */}
      <motion.div
        className="absolute inset-0 z-0"
        initial={{ scale: 1.15 }}
        animate={{ scale: 1.05 }}
        transition={{ duration: 25, ease: "linear", repeat: Infinity, repeatType: "mirror" }}
        style={{
          backgroundImage: "url('/login.webp')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0e17] via-[#0a0e17]/70 to-transparent" />
      </motion.div>

      {/* Gold Particles */}
      <Particles />

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-sm px-6 flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="text-center mb-8"
        >
          <h1 className="text-4xl md:text-5xl font-black text-white tracking-tighter mb-3 drop-shadow-2xl">
            PRIVILEGIADOS
            <br />
            APP
          </h1>
          <div className="h-1 w-20 bg-secondary mx-auto rounded-full shadow-[0_0_15px_rgba(251,191,36,0.6)]" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="w-full space-y-3"
        >
          {/* Google Login Button */}
          <button
            onClick={handleGoogleLogin}
            disabled={loading || emailLoading}
            className="w-full flex items-center justify-center gap-3 h-[58px] rounded-2xl bg-white text-black font-bold text-[15px] transition-all duration-300 active:scale-[0.97] hover:bg-gray-100 hover:shadow-[0_0_30px_rgba(255,255,255,0.25)] disabled:opacity-50 disabled:pointer-events-none shadow-2xl relative overflow-hidden group"
          >
            <div className="absolute inset-0 -translate-x-full group-hover:animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-black/5 to-transparent skew-x-12" />

            {loading ? (
              <Loader2 className="h-6 w-6 animate-spin text-gray-500" />
            ) : (
              <>
                <GoogleIcon />
                <span>INICIAR SESIÓN CON GOOGLE</span>
              </>
            )}
          </button>

          {/* Toggle Email Login */}
          <button
            type="button"
            onClick={() => setShowEmailForm((prev) => !prev)}
            className="w-full flex items-center justify-center gap-2 h-11 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white/90 text-xs font-bold uppercase tracking-wider backdrop-blur-md transition-all"
          >
            <Mail className="w-4 h-4 text-secondary" />
            <span>{showEmailForm ? "Ocultar acceso con correo" : "Acceder con correo y contraseña"}</span>
            {showEmailForm ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {/* Collapsible Email/Password Form */}
          <AnimatePresence>
            {showEmailForm && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleEmailSubmit}
                className="overflow-hidden rounded-2xl bg-[#0b1120]/90 border border-white/15 backdrop-blur-xl p-4 space-y-3 shadow-2xl"
              >
                {isRegister && !isForgotPassword && (
                  <div className="relative">
                    <User className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      type="text"
                      placeholder="Nombre completo"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="pl-10 h-11 bg-white/5 border-white/10 text-white placeholder:text-white/40 rounded-xl"
                      autoComplete="name"
                    />
                  </div>
                )}

                <div className="relative">
                  <Mail className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    type="email"
                    placeholder="Correo electrónico"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="pl-10 h-11 bg-white/5 border-white/10 text-white placeholder:text-white/40 rounded-xl"
                    autoComplete="email"
                  />
                </div>

                {!isForgotPassword && (
                  <div className="relative">
                    <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <Input
                      type="password"
                      placeholder="Contraseña"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      className="pl-10 h-11 bg-white/5 border-white/10 text-white placeholder:text-white/40 rounded-xl"
                      autoComplete={isRegister ? "new-password" : "current-password"}
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={emailLoading || loading}
                  className="w-full h-11 rounded-xl bg-secondary text-primary font-black text-xs uppercase tracking-wider hover:bg-secondary/90"
                >
                  {emailLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isForgotPassword ? (
                    "Enviar enlace de recuperación"
                  ) : isRegister ? (
                    "Crear cuenta"
                  ) : (
                    "Ingresar"
                  )}
                </Button>

                <div className="flex flex-col gap-1.5 pt-1">
                  {!isRegister && !isForgotPassword && (
                    <button
                      type="button"
                      onClick={() => setIsForgotPassword(true)}
                      className="w-full text-center text-xs text-secondary/90 hover:text-secondary font-semibold"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (isForgotPassword) {
                        setIsForgotPassword(false);
                      } else {
                        setIsRegister((prev) => !prev);
                      }
                    }}
                    className="w-full text-center text-xs text-white/70 hover:text-white font-semibold"
                  >
                    {isForgotPassword
                      ? "Volver a iniciar sesión"
                      : isRegister
                      ? "¿Ya tienes cuenta? Inicia sesión aquí"
                      : "¿No tienes cuenta? Regístrate con tu correo"}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ delay: 0.8 }}
          className="mt-6 text-[10px] text-white uppercase tracking-[0.25em] font-bold"
        >
          Ministerio de Alabanza
        </motion.p>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ delay: 0.9 }}
          className="mt-3 flex items-center justify-center gap-3 text-[11px] text-white/50"
        >
          <Link to="/privacidad" className="hover:text-white/80 underline transition-colors">
            Privacidad
          </Link>
          <span>•</span>
          <Link to="/terminos" className="hover:text-white/80 underline transition-colors">
            Términos
          </Link>
          <span>•</span>
          <Link to="/eliminar-cuenta" className="hover:text-white/80 underline transition-colors">
            Eliminar Cuenta
          </Link>
        </motion.div>
      </div>
    </div>
  );
};

export default Auth;
