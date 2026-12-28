import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowLeft, Edit3, Save, Play, Users, MessageSquare,
  AlertCircle, FileDown, X, Mic, UserPlus, Music, Clock, Eye, TrendingUp
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Loader } from '@/components/ui/loader';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { ServiceStructureView } from '@/components/repertorios/ServiceStructureView';
import { AddSongToSetlistDialog } from '@/components/repertorios/AddSongToSetlistDialog';
import { ManageParticipantsDialog } from '@/components/repertorios/ManageParticipantsDialog';
import { Setlist, SetlistSong, SECTION_TYPES, SectionType } from '@/components/repertorios/types';
import type { SectionConfig } from '@/components/repertorios/ServiceStructureView';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { useGroup } from '@/hooks/useGroupContext';
import { useSubscription } from '@/hooks/useSubscription';
import { ProUpgradeDialog } from '@/components/subscription/ProUpgradeDialog';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import * as liveSessionService from '@/services/liveSessionService';
import { createLiveSession } from '@/services/setlistService';

import { PrintSetlistMode } from '@/components/repertorios/PrintSetlistMode';

const RepertorioDetalle = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isAdmin, isLeader } = useUserRole();
  const { isGroupAdmin, isGroupLeader } = useGroup();
  const queryClient = useQueryClient();
  
  const [isEditing, setIsEditing] = useState(false);
  const [addSongDialogOpen, setAddSongDialogOpen] = useState(false);
  const [manageParticipantsOpen, setManageParticipantsOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState<SectionType>('alabanza');
  const [sections, setSections] = useState<SectionConfig[]>([]);
  const [printMode, setPrintMode] = useState(false);
  const [songToRemove, setSongToRemove] = useState<string | null>(null);
  const [upgradePrompt, setUpgradePrompt] = useState<{ open: boolean; title: string; desc: string }>({
    open: false,
    title: '',
    desc: '',
  });
  const subscription = useSubscription();

  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    theme_verse: '',
    service_director: '',
    preacher: '',
    status: 'draft' as 'draft' | 'ready' | 'completed',
  });

  const { data, isLoading: loading } = useQuery({
    queryKey: ['setlist_detail', id],
    queryFn: async () => {
      // Fetch setlist
      const { data: setlistData, error: setlistError } = await supabase
        .from('setlists')
        .select('*')
        .eq('id', id)
        .single();
      if (setlistError) throw setlistError;
      
      const formattedSetlist: Setlist = {
        ...setlistData,
        status: (setlistData.status as 'draft' | 'ready' | 'completed') || 'draft',
      };

      // Fetch songs with song details
      const { data: songsData, error: songsError } = await supabase
        .from('setlist_songs')
        .select(`
          *,
          songs (id, title, category, lyrics, chords, youtube_url)
        `)
        .eq('setlist_id', id)
        .order('position');
      if (songsError) throw songsError;
      
      const formattedSongs = (songsData || []).map(s => ({
        ...s,
        section: s.section || 'alabanza',
      })) as SetlistSong[];

      // Fetch participants
      const { data: participantsData, error: participantsError } = await supabase
        .from('setlist_participants')
        .select(`
          *,
          profiles (id, full_name, avatar_url)
        `)
        .eq('setlist_id', id);
      
      if (participantsError) throw participantsError;

      return { 
        setlist: formattedSetlist, 
        songs: formattedSongs,
        participants: participantsData || []
      };
    },
    enabled: !!id && !!user,
  });

  const setlist = data?.setlist || null;
  const songs = data?.songs || [];
  const participants = data?.participants || [];
  
  const isAuthorized = setlist ? (user?.id === setlist.created_by || isAdmin || isLeader || isGroupAdmin || isGroupLeader) : false;

  useEffect(() => {
    if (setlist) {
      setEditForm({
        title: setlist.title,
        description: setlist.description || '',
        theme_verse: setlist.theme_verse || '',
        service_director: setlist.service_director || '',
        preacher: setlist.preacher || '',
        status: setlist.status,
      });
      setSections(setlist.sections_config || SECTION_TYPES);
    }
  }, [setlist]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('setlists')
        .update({
          title: editForm.title,
          description: editForm.description || null,
          theme_verse: editForm.theme_verse || null,
          service_director: editForm.service_director || null,
          preacher: editForm.preacher || null,
          status: editForm.status,
          sections_config: sections as unknown as Json,
        })
        .eq('id', setlist!.id);

      if (error) throw error;
      return true;
    },
    onSuccess: () => {
      setIsEditing(false);
      toast.success('Repertorio actualizado');
      queryClient.invalidateQueries({ queryKey: ['setlist_detail', id] });
      queryClient.invalidateQueries({ queryKey: ['setlists'] });
    },
    onError: (error) => {
      console.error('Error saving:', error);
      toast.error('Error al guardar');
    }
  });

  const handleSave = async () => {
    if (!setlist) return;
    saveMutation.mutate();
  };

  const removeSongMutation = useMutation({
    mutationFn: async (songId: string) => {
      const { error } = await supabase
        .from('setlist_songs')
        .delete()
        .eq('id', songId);

      if (error) throw error;
      return songId;
    },
    onSuccess: () => {
      toast.success('Canción removida');
      queryClient.invalidateQueries({ queryKey: ['setlist_detail', id] });
    },
    onError: (error) => {
      console.error('Error removing song:', error);
      toast.error('Error al remover la canción');
    }
  });

  const handleRemoveSong = async (songId: string) => {
    setSongToRemove(songId);
  };

  const confirmRemoveSong = () => {
    if (songToRemove) {
      removeSongMutation.mutate(songToRemove);
      setSongToRemove(null);
    }
  };

  const moveSongMutation = useMutation({
    mutationFn: async ({ songId, direction }: { songId: string, direction: 'up' | 'down' }) => {
      const song = songs.find(s => s.id === songId);
      if (!song) return;

      const sectionSongs = songs.filter(s => s.section === song.section).sort((a, b) => a.position - b.position);
      const currentIndex = sectionSongs.findIndex(s => s.id === songId);
      
      if (direction === 'up' && currentIndex > 0) {
        const prevSong = sectionSongs[currentIndex - 1];
        const { error } = await supabase.rpc('swap_song_positions', {
          song_a_id: song.id,
          song_a_pos: prevSong.position,
          song_b_id: prevSong.id,
          song_b_pos: song.position
        });
        if (error) throw error;
      } else if (direction === 'down' && currentIndex < sectionSongs.length - 1) {
        const nextSong = sectionSongs[currentIndex + 1];
        const { error } = await supabase.rpc('swap_song_positions', {
          song_a_id: song.id,
          song_a_pos: nextSong.position,
          song_b_id: nextSong.id,
          song_b_pos: song.position
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['setlist_detail', id] });
    },
    onError: (error) => {
      console.error('Error moving song:', error);
      toast.error('Error al mover la canción');
    }
  });

  const handleMoveSong = (songId: string, direction: 'up' | 'down') => {
    moveSongMutation.mutate({ songId, direction });
  };

  const reorderSongsMutation = useMutation({
    mutationFn: async ({ sectionId, songIds }: { sectionId: string, songIds: string[] }) => {
      const updates = songIds.map((songRowId, index) => {
        const originalSong = songs.find(s => s.id === songRowId);
        return {
          id: songRowId,
          setlist_id: id,
          song_id: originalSong?.song_id,
          position: index + 1,
          section: sectionId
        };
      });

      const { error } = await supabase
        .from('setlist_songs')
        .upsert(updates, { onConflict: 'id' });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['setlist_detail', id] });
    },
    onError: (error) => {
      console.error('Error reordering songs:', error);
      toast.error('Error al reordenar canciones');
    }
  });

  // Persist section order immediately to DB (no need to click Save)
  const reorderSectionsMutation = useMutation({
    mutationFn: async (newSections: SectionConfig[]) => {
      const { error } = await supabase
        .from('setlists')
        .update({ sections_config: newSections as unknown as Json })
        .eq('id', id!);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['setlist_detail', id] });
    },
    onError: (error) => {
      console.error('Error reordering sections:', error);
      toast.error('Error al reordenar secciones');
    }
  });

  const handleReorderSongs = (sectionId: string, songIds: string[]) => {
    reorderSongsMutation.mutate({ sectionId, songIds });
  };

  const handleStartLive = async () => {
    if (!subscription.isProAccess) {
      setUpgradePrompt({
        open: true,
        title: 'Sesión En Vivo Sincronizada',
        desc: 'Dirige cultos en vivo con modo atril, scroll sincronizado y transposición en tiempo real para todo tu equipo.',
      });
      return;
    }
    if (!setlist || !user) return;
    try {
      const session = await createLiveSession(setlist.id, user.id);
      navigate(`/en-vivo/${session.id}`);
    } catch (error) {
      console.error('Error starting live:', error);
      toast.error('Error al iniciar sesión en vivo');
    }
  };

  const handleExportPDF = () => {
    if (!subscription.isProAccess) {
      setUpgradePrompt({
        open: true,
        title: 'Exportación PDF de Cancionero',
        desc: 'Descarga e imprime tus repertorios listos para atril con Ministerio Pro.',
      });
      return;
    }
    setPrintMode(true);
  };

  const songsBySection = songs.reduce((acc, song) => {
    const section = song.section || 'alabanza';
    if (!acc[section]) acc[section] = [];
    acc[section].push(song);
    return acc;
  }, {} as Record<string, SetlistSong[]>);

  const getPositionForSection = (section: string) => {
    const sectionSongs = songsBySection[section] || [];
    return sectionSongs.length + 1;
  };

  const statusOptions = [
    { value: 'draft', label: 'Borrador', color: 'text-amber-400' },
    { value: 'ready', label: 'Listo para el servicio', color: 'text-emerald-400' },
    { value: 'completed', label: 'Servicio completado', color: 'text-sky-400' },
  ];

  const currentStatus = statusOptions.find(s => s.value === (isEditing ? editForm.status : setlist?.status)) || statusOptions[0];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader />
      </div>
    );
  }

  if (!setlist) {
    return (
      <div className="flex-1 flex items-center justify-center px-4 pt-20">
        <Card className="max-w-md w-full p-8 card-gradient border-secondary/20 text-center">
          <AlertCircle className="h-16 w-16 text-destructive mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2 text-foreground">Repertorio no encontrado</h1>
          <Button onClick={() => navigate('/repertorios')} className="mt-4 bg-secondary text-primary-foreground hover:bg-secondary/90 rounded-xl h-12">
            Volver a Repertorios
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <>
      <main className="flex-1 pt-24 pb-28 px-4 safe-top safe-bottom w-full bg-background transition-colors duration-300">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            {/* Back button */}
            <Button
              variant="ghost"
              onClick={() => navigate('/repertorios')}
              className="mb-6 -ml-2 gap-2 text-muted-foreground hover:text-foreground hover:bg-muted transition-all rounded-xl h-10"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="text-sm font-semibold">Volver</span>
            </Button>
 
            {/* Compact Header & Stats Strip */}
            <Card className="surface-glass p-4 sm:p-5 rounded-2xl mb-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    {isEditing ? (
                      <Select
                        value={editForm.status}
                        onValueChange={(value) => setEditForm(prev => ({ ...prev, status: value as any }))}
                      >
                        <SelectTrigger className="w-auto h-7 text-xs font-semibold bg-muted border border-border rounded-lg text-foreground">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-popover border border-border text-popover-foreground">
                          {statusOptions.map(opt => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge className={`border-none px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-lg bg-muted ${currentStatus.color}`}>
                        {currentStatus.label}
                      </Badge>
                    )}
                    <span className="text-[11px] text-secondary font-bold capitalize">
                      {format(new Date(setlist.service_date), "eee d 'de' MMM, yyyy", { locale: es })}
                    </span>
                  </div>
                  
                  {isEditing ? (
                    <Input
                      value={editForm.title}
                      onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                      className="text-xl sm:text-2xl font-extrabold bg-muted border border-border focus:border-secondary/40 h-auto py-2 rounded-xl text-foreground"
                    />
                  ) : (
                    <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground leading-snug">
                      {setlist.title}
                    </h1>
                  )}
                </div>

                {/* Compact Actions */}
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {isEditing ? (
                    <>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => setIsEditing(false)} 
                        className="h-9 px-3 rounded-xl text-xs font-bold hover:bg-muted text-muted-foreground"
                      >
                        <X className="h-3.5 w-3.5 mr-1.5" />
                        Cancelar
                      </Button>
                      <Button 
                        size="sm"
                        onClick={handleSave} 
                        disabled={saveMutation.isPending} 
                        className="h-9 px-4 rounded-xl bg-secondary text-primary-foreground hover:opacity-90 font-bold text-xs"
                      >
                        <Save className="h-3.5 w-3.5 mr-1.5" />
                        {saveMutation.isPending ? 'Guardando...' : 'Guardar'}
                      </Button>
                    </>
                  ) : (
                    <>
                      {isAuthorized && setlist.status !== 'completed' && (
                        <Button 
                          size="sm"
                          onClick={handleStartLive}
                          disabled={songs.length === 0}
                          className="h-9 px-4 rounded-xl bg-secondary text-primary-foreground font-bold text-xs hover:opacity-90"
                        >
                          <Play className="h-3.5 w-3.5 mr-1.5 fill-current" />
                          En vivo
                        </Button>
                      )}
                      {isAuthorized && setlist.status !== 'completed' && (
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => setIsEditing(true)} 
                          className="h-9 w-9 rounded-xl bg-muted/60 hover:bg-muted text-foreground border border-border/70"
                          title="Editar información"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      )}
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={handleExportPDF} 
                        className="h-9 px-3 rounded-xl bg-muted/60 hover:bg-muted text-xs font-bold text-foreground border border-border/70"
                      >
                        <FileDown className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                        PDF
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* Compact 3-Column Mini Stats Strip */}
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/60 text-center">
                <div className="py-2 px-1 rounded-xl bg-muted/50 border border-border/50">
                  <span className="text-sm font-extrabold text-foreground block leading-none">{songs.length}</span>
                  <span className="text-[10px] font-semibold text-muted-foreground mt-1 block">Canciones</span>
                </div>
                <div className="py-2 px-1 rounded-xl bg-muted/50 border border-border/50">
                  <span className="text-sm font-extrabold text-foreground block leading-none">{participants.length}</span>
                  <span className="text-[10px] font-semibold text-muted-foreground mt-1 block">Integrantes</span>
                </div>
                <div className="py-2 px-1 rounded-xl bg-muted/50 border border-border/50">
                  <span className="text-sm font-extrabold text-foreground block leading-none">{Math.floor(songs.length * 4.5)}m</span>
                  <span className="text-[10px] font-semibold text-muted-foreground mt-1 block">Duración</span>
                </div>
              </div>
            </Card>
          </motion.div>

          {/* Service info */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="space-y-6 mb-10"
          >
                   {/* Theme verse */}
            {(isEditing || setlist.theme_verse) && (
              <div className="space-y-2">
                <h3 className="text-xs uppercase tracking-widest font-bold text-muted-foreground/60">
                  Versículo Temático
                </h3>
                {isEditing ? (
                  <Textarea
                    value={editForm.theme_verse}
                    onChange={(e) => setEditForm(prev => ({ ...prev, theme_verse: e.target.value }))}
                    placeholder="Escribe el versículo temático..."
                    className="bg-muted border border-border focus:border-secondary/40 min-h-[80px] text-base italic rounded-xl text-foreground"
                  />
                ) : (
                  <div className="border-l-[3px] border-secondary/40 pl-5 py-2">
                    <p className="text-lg italic text-foreground/80 leading-relaxed">
                      "{setlist.theme_verse}"
                    </p>
                  </div>
                )}
              </div>
            )}
 
            {/* Leadership & Team */}
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h3 className="text-xs uppercase tracking-widest font-bold text-muted-foreground/60">
                    Dirección de Culto
                  </h3>
                  {isEditing ? (
                    <Input
                      value={editForm.service_director}
                      onChange={(e) => setEditForm(prev => ({ ...prev, service_director: e.target.value }))}
                      placeholder="Director del servicio"
                      className="bg-muted border border-border focus:border-secondary/40 rounded-xl h-11 text-foreground"
                    />
                  ) : (
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border">
                      <div className="w-9 h-9 rounded-lg bg-secondary/10 flex items-center justify-center shrink-0">
                        <Users className="h-4 w-4 text-secondary" />
                      </div>
                      <p className="text-base font-medium text-foreground/80">
                        {setlist.service_director || '—'}
                      </p>
                    </div>
                  )}
                </div>
 
                <div className="space-y-2">
                  <h3 className="text-xs uppercase tracking-widest font-bold text-muted-foreground/60">
                    Palabra
                  </h3>
                  {isEditing ? (
                    <Input
                      value={editForm.preacher}
                      onChange={(e) => setEditForm(prev => ({ ...prev, preacher: e.target.value }))}
                      placeholder="Persona que predica"
                      className="bg-muted border border-border focus:border-secondary/40 rounded-xl h-11 text-foreground"
                    />
                  ) : (
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border">
                      <div className="w-9 h-9 rounded-lg bg-secondary/10 flex items-center justify-center shrink-0">
                        <Mic className="h-4 w-4 text-secondary" />
                      </div>
                      <p className="text-base font-medium text-foreground/80">
                        {setlist.preacher || '—'}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Team Participants */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs uppercase tracking-widest font-bold text-muted-foreground/60">
                    Ministerio / Equipo
                  </h3>
                  {isEditing && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setManageParticipantsOpen(true)}
                      className="h-7 text-xs font-bold text-secondary bg-secondary/10 hover:bg-secondary/20 rounded-lg px-3"
                    >
                      <UserPlus className="w-3 h-3 mr-1" /> Editar Equipo
                    </Button>
                  )}
                </div>
                {participants.length > 0 ? (
                  <div className="flex flex-wrap gap-3">
                    {participants.map((p: any) => (
                      <div key={p.id} className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-muted border border-border">
                        <div className="w-6 h-6 rounded-full bg-secondary/20 flex items-center justify-center overflow-hidden">
                          {p.profiles?.avatar_url ? (
                            <img src={p.profiles.avatar_url} alt={p.profiles.full_name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[10px] font-bold text-secondary">{p.profiles?.full_name?.charAt(0)}</span>
                          )}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-foreground">{p.profiles?.full_name}</span>
                          <span className="text-[9px] font-medium text-secondary/60 uppercase">{p.role_in_service}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No hay participantes asignados</p>
                )}
              </div>
            </div>
          </motion.div>

          {/* Service Structure */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <ServiceStructureView
              sections={sections}
              onUpdateSections={(newSections) => {
                setSections(newSections);
                // Persist section order immediately to DB
                if (!isEditing) {
                  reorderSectionsMutation.mutate(newSections);
                }
              }}
              songsBySection={songsBySection}
              onAddSong={(section) => {
                if (setlist.status === 'completed') return;
                setSelectedSection(section as SectionType);
                setAddSongDialogOpen(true);
              }}
              onRemoveSong={handleRemoveSong}
              onMoveSong={handleMoveSong}
              onReorderSongs={handleReorderSongs}
              onSongClick={(song) => navigate(`/canciones/${song.song_id}`)}
              isEditing={isEditing && setlist.status !== 'completed'}
              canReorder={isAuthorized && setlist.status !== 'completed'}
            />
          </motion.div>
        </div>
      </main>

      {/* Add Song Dialog */}
      <AddSongToSetlistDialog
        open={addSongDialogOpen}
        onOpenChange={setAddSongDialogOpen}
        section={selectedSection}
        setlistId={id || ''}
        currentPosition={getPositionForSection(selectedSection)}
        onSongAdded={() => queryClient.invalidateQueries({ queryKey: ['setlist_detail', id] })}
      />

      {/* Print Mode */}
      <AnimatePresence>
        {printMode && setlist && (
          <PrintSetlistMode
            setlist={setlist}
            sections={sections}
            songsBySection={songsBySection}
            participants={participants}
            onClose={() => setPrintMode(false)}
          />
        )}
      </AnimatePresence>
      {setlist && (
        <ManageParticipantsDialog
          open={manageParticipantsOpen}
          onOpenChange={setManageParticipantsOpen}
          type="setlist"
          targetId={setlist.id}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['setlist_detail', id] })}
        />
      )}

      <AlertDialog open={!!songToRemove} onOpenChange={(open) => !open && setSongToRemove(null)}>
        <AlertDialogContent className="card-gradient border-destructive/20 rounded-[2rem]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-black text-destructive">¿Quitar canción?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground text-base">
              Esta canción será removida del repertorio. Podrás volver a agregarla después si lo deseas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-3 mt-6">
            <AlertDialogCancel className="h-12 rounded-2xl border-border font-bold">Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmRemoveSong}
              className="h-12 rounded-2xl bg-destructive text-white font-black uppercase tracking-widest hover:bg-destructive/90 shadow-xl shadow-destructive/20"
            >
              Quitar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ProUpgradeDialog
        open={upgradePrompt.open}
        onOpenChange={(open) => setUpgradePrompt((prev) => ({ ...prev, open }))}
        featureTitle={upgradePrompt.title}
        featureDescription={upgradePrompt.desc}
      />
    </>
  );
};

export default RepertorioDetalle;
