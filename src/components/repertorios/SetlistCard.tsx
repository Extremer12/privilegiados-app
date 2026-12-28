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
      <CardContent className="p-5 relative z-10 flex flex-col gap-4">
        {/* Row 1: Status & Song Count */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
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
                <Badge className="bg-secondary/10 text-secondary border-secondary/25 font-bold px-2 py-0.5 rounded-lg text-[10px] flex items-center gap-1 whitespace-nowrap">
                  <Star className="w-2.5 h-2.5 fill-secondary" />
                  {avgRating.toFixed(1)}
                </Badge>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-foreground leading-snug line-clamp-1">
              {setlist.title}
            </h3>
          </div>
          
          <div className="shrink-0 bg-muted/70 rounded-xl px-2.5 py-1.5 border border-border/70 flex flex-col items-center min-w-[44px]">
            <span className="text-sm font-extrabold text-secondary leading-none">{songsCount}</span>
            <span className="text-[8px] font-bold uppercase text-muted-foreground mt-0.5">Temas</span>
          </div>
        </div>

        {/* Row 2: Date & Director Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 py-2.5 border-y border-border/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/12 border border-amber-500/20 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4 text-amber-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] uppercase font-bold text-muted-foreground tracking-wider">Fecha</p>
              <p className="text-xs font-semibold text-foreground capitalize truncate">
                {format(serviceDate, "EEE d 'de' MMM", { locale: es })}
              </p>
            </div>
          </div>
          {setlist.service_director ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/12 border border-indigo-500/20 flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] uppercase font-bold text-muted-foreground tracking-wider">Director</p>
                <p className="text-xs font-semibold text-foreground truncate">{setlist.service_director}</p>
              </div>
            </div>
          ) : setlist.preacher ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <Mic className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] uppercase font-bold text-muted-foreground tracking-wider">Palabra</p>
                <p className="text-xs font-semibold text-foreground truncate">{setlist.preacher}</p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Row 3: Actions */}
        <div className="flex items-center gap-2">
          <div className="flex gap-2 flex-1">
            <Button
              onClick={onView}
              className="flex-1 h-9 rounded-xl bg-muted/70 hover:bg-muted text-foreground font-bold text-xs transition-all border border-border/70"
            >
              <Eye className="w-3.5 h-3.5 mr-1.5" />
              <span>Detalles</span>
            </Button>
            
            <Button
              onClick={onStartLive}
              disabled={isCompleted || songsCount === 0}
              className={`flex-[1.1] h-9 rounded-xl bg-secondary text-primary-foreground font-bold text-xs shadow-sm transition-all active:scale-95 ${
                isCompleted 
                  ? 'bg-muted text-muted-foreground shadow-none border border-border' 
                  : songsCount === 0 
                    ? 'opacity-50 cursor-not-allowed shadow-none' 
                    : 'hover:opacity-90'
              }`}
            >
              <Play className="w-3.5 h-3.5 mr-1.5 fill-current" />
              {isCompleted ? 'FINAL' : 'EN VIVO'}
            </Button>
          </div>

          {(onDuplicate || onDelete) && (
            <div className="flex gap-1.5 shrink-0">
              {onDuplicate && (
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDuplicate();
                  }}
                  variant="ghost"
                  className="h-9 w-9 rounded-xl bg-muted/60 hover:bg-secondary/15 text-muted-foreground hover:text-secondary transition-all border border-border/70 p-0"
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
                  className="h-9 w-9 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 transition-all border border-rose-500/20 p-0"
                  title="Eliminar"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
