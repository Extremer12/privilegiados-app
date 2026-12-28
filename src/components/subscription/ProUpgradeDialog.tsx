import { useNavigate } from "react-router-dom";
import { Crown, Check, Sparkles, ArrowRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useModalBackHandler } from "@/hooks/useModalBackHandler";

interface ProUpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  featureTitle?: string;
  featureDescription?: string;
}

const PRO_HIGHLIGHTS = [
  "Sesión En Vivo y modo atril sincronizado",
  "Canciones y repertorios ilimitados",
  "30 consultas diarias con IA para acordes",
  "Exportación PDF y estadísticas del ministerio",
];

export function ProUpgradeDialog({
  open,
  onOpenChange,
  featureTitle = "Función de Ministerio Pro",
  featureDescription = "Desbloquea todo el potencial de tu grupo de alabanza con una sola suscripción compartida.",
}: ProUpgradeDialogProps) {
  const navigate = useNavigate();

  useModalBackHandler(open, () => onOpenChange(false));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] rounded-2xl bg-card border-border p-6 shadow-2xl">
        <DialogHeader className="space-y-2 text-left">
          <div className="inline-flex items-center gap-1.5 w-fit px-2.5 py-1 rounded-lg bg-secondary/15 text-secondary text-[11px] font-bold uppercase tracking-wider">
            <Crown className="w-3.5 h-3.5" />
            Ministerio Pro
          </div>
          <DialogTitle className="text-xl font-extrabold text-foreground tracking-tight">
            {featureTitle}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {featureDescription}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 py-2">
          {PRO_HIGHLIGHTS.map((item) => (
            <div key={item} className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground/90">
              <div className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                <Check className="w-3 h-3" />
              </div>
              <span>{item}</span>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-xl bg-muted/60 border border-border/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-secondary shrink-0" />
            <span className="text-xs font-semibold text-foreground truncate">
              Todo tu equipo incluido
            </span>
          </div>
          <span className="text-xs font-extrabold text-secondary whitespace-nowrap">
            Desde $4.490/mes
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="sm:flex-1 h-10 rounded-xl text-xs font-semibold text-muted-foreground"
          >
            Seguir en Básico
          </Button>
          <Button
            onClick={() => {
              onOpenChange(false);
              navigate("/membresia");
            }}
            className="sm:flex-[1.5] h-10 rounded-xl bg-secondary text-primary-foreground font-bold text-xs gap-1.5 hover:opacity-90"
          >
            Ver Planes Pro
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
