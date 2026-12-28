import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { 
  Play, Eye, Trash2, Copy,
  CheckCircle2, Clock, FileEdit, Music, Calendar,
  Mic, User, Star
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Setlist } from './types';

interface SetlistCardProps {
  setlist: Setlist;
  songsCount: number;
  onView: () => void;
  onStartLive: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  isOwner: boolean;
  avgRating?: number;
}

const statusConfig = {
  draft: { 
    label: 'Borrador', 
    icon: FileEdit, 
    color: 'text-amber-400',
    bgColor: 'bg-amber-400/20',
    borderColor: 'border-amber-400/30',
    gradient: 'from-amber-500/10 to-transparent'
  },
  ready: { 
    label: 'Listo para el Servicio', 
    icon: CheckCircle2, 
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-400/20',
    borderColor: 'border-emerald-400/30',
    gradient: 'from-emerald-500/10 to-transparent'
  },
  completed: { 
    label: 'Completado', 
    icon: Clock, 
    color: 'text-sky-400',
    bgColor: 'bg-sky-400/20',
    borderColor: 'border-sky-400/30',
    gradient: 'from-sky-500/10 to-transparent'
  },
};

export function SetlistCard({ 
  setlist, 
  songsCount, 
  onView, 
  onStartLive, 
  onDuplicate,
  onDelete, 
  avgRating
}: SetlistCardProps) {
  const status = statusConfig[setlist.status] || statusConfig.draft;
  const StatusIcon = status.icon;
  const serviceDate = new Date(setlist.service_date);
  const isToday = format(new Date(), 'yyyy-MM-dd') === format(serviceDate, 'yyyy-MM-dd');
  const isCompleted = setlist.status === 'completed';

  return (
    <Card 
      className={`card-interactive relative overflow-hidden rounded-2xl ${
        isToday 
          ? 'border-secondary/60 ring-1 ring-secondary/20' 
          : ''
      }`}
    >
      <CardContent className="p-4 relative z-10 flex flex-col gap-3">
        {/* Row 1: Status + Song Count + Subtle Icon Actions */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <Badge className={`${status.bgColor} ${status.color} border ${status.borderColor} rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap`}>
              <StatusIcon className="w-3 h-3 mr-1" />
              {status.label}
            </Badge>
            {isToday && (
              <Badge className="bg-secondary text-primary-foreground font-bold px-2 py-0.5 rounded-lg text-[10px] whitespace-nowrap">
                HOY
              </Badge>
            )}
            {isCompleted && avgRating !== undefined && (
              <Badge className="bg-secondary/10 text-secondary border-secondary/25 font-bold px-2 py-0.5 rounded-lg text-[10px] flex items-center gap-0.5 whitespace-nowrap">
                <Star className="w-2.5 h-2.5 fill-secondary" />
                {avgRating.toFixed(1)}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] font-bold text-secondary bg-secondary/10 border border-secondary/20 px-2 py-0.5 rounded-lg">
              {songsCount} {songsCount === 1 ? 'tema' : 'temas'}
            </span>
            {onDuplicate && (
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate();
                }}
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-lg text-muted-foreground hover:text-secondary hover:bg-secondary/10"
                title="Duplicar"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            )}
            {onDelete && (
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-lg text-rose-500/80 hover:text-rose-500 hover:bg-rose-500/10"
                title="Eliminar"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Row 2: Title & Compact Inline Metadata */}
        <div className="space-y-1 min-w-0">
          <h3 className="text-base font-extrabold tracking-tight text-foreground leading-snug line-clamp-1">
            {setlist.title}
          </h3>
          <p className="text-xs text-muted-foreground font-medium truncate">
            <span className="capitalize">{format(serviceDate, "EEE d MMM", { locale: es })}</span>
            {setlist.service_director && ` · Dir. ${setlist.service_director}`}
            {!setlist.service_director && setlist.preacher && ` · ${setlist.preacher}`}
          </p>
        </div>

        {/* Row 3: 2 Clean Primary Actions */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button
            onClick={onView}
            variant="ghost"
            className="h-9 rounded-xl bg-muted/60 hover:bg-muted text-foreground font-bold text-xs border border-border/70"
          >
            <Eye className="w-3.5 h-3.5 mr-1.5" />
            Detalles
          </Button>
          
          <Button
            onClick={onStartLive}
            disabled={isCompleted || songsCount === 0}
            className={`h-9 rounded-xl bg-secondary text-primary-foreground font-bold text-xs transition-all active:scale-95 ${
              isCompleted 
                ? 'bg-muted text-muted-foreground border border-border/70' 
                : songsCount === 0 
                  ? 'opacity-50 cursor-not-allowed' 
                  : 'hover:opacity-90'
            }`}
          >
            <Play className="w-3.5 h-3.5 mr-1.5 fill-current" />
            {isCompleted ? 'Finalizado' : 'En Vivo'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
