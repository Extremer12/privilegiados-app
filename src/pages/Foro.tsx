import { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { useGroup } from "@/hooks/useGroupContext";
import { supabase } from "@/integrations/supabase/client";
import { 
  MessageCircle, Send, Paperclip, Loader2, Image as ImageIcon, 
  Smile, ArrowDown, FolderOpen
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import { AudioRecordingUI } from "@/components/chat/AudioRecordingUI";
import { ChatFilesPanel } from "@/components/chat/ChatFilesPanel";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useForoMessages } from "@/hooks/useForoMessages";
import { useForoRealtime } from "@/hooks/useForoRealtime";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import type { Profile } from "@/types";

const QUICK_REACTIONS = ["👍", "❤️", "🙏", "🎵", "🔥", "✨"];

const Foro = () => {
  const { user, loading: authLoading } = useAuth();
  const { activeGroup } = useGroup();
  const navigate = useNavigate();
  
  const [message, setMessage] = useState("");
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const { isRecording, recordingTime, startRecording, stopRecording, cancelRecording } =
    useAudioRecorder();

  const {
    messages,
    isLoading: messagesLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    uploading,
    sendMessage,
    isSending,
    editMessage,
    deleteMessage,
    sendFile
  } = useForoMessages(user?.id, activeGroup?.id);

  const {
    onlineUsers,
    typingUsers,
    isConnected,
    handleTyping,
    trackStatus
  } = useForoRealtime(user?.id, activeGroup?.id);

  // Profiles query
  const { data: profilesData } = useQuery({
    queryKey: ['profiles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url");
      if (error) throw error;
      const profilesMap: Record<string, Profile> = {};
      data?.forEach((profile) => {
        profilesMap[profile.id] = profile;
      });
      return profilesMap;
    },
    enabled: !!user,
  });

  const profiles = profilesData || {};

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      const isNearBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight < 150;
      if (isNearBottom || messages.length > 0) {
        scrollToBottom();
      }
    }
  }, [messages.length]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const isNearBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight < 200;
      setShowScrollButton(!isNearBottom);
    };

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !user) return;
    sendMessage(message, {
      onSuccess: () => {
        setMessage("");
        setShowEmojis(false);
        trackStatus(false);
      }
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/', 'audio/'];
    const isAllowed = allowedTypes.some(type => file.type.startsWith(type));
    
    if (!isAllowed) {
      toast.error("Archivo no permitido", { description: "Solo se permiten PDF, Word, Imágenes y Audios." });
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      toast.error("Archivo demasiado pesado", { description: "El límite es de 15MB." });
      return;
    }

    sendFile({ file, fileName: file.name });
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleStopRecording = async () => {
    const audioBlob = await stopRecording();
    if (!audioBlob || !user) return;
    sendFile({ file: audioBlob, fileName: `audio_${Date.now()}.webm` });
  };

  const handleStartRecording = async () => {
    try {
      await startRecording();
    } catch (error) {
      toast.error("Error", { description: "No se pudo acceder al micrófono" });
    }
  };

  const addEmoji = (emoji: string) => {
    setMessage((prev) => prev + emoji);
    setShowEmojis(false);
  };

  if (authLoading || !user) {
    return null;
  }

  return (
    <>
      <main className="fixed inset-0 z-20 overflow-hidden overscroll-none pt-20 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-4 px-3 sm:px-4 flex flex-col">
        <div className="max-w-4xl mx-auto w-full flex-1 min-h-0 flex flex-col">
          {/* Unified Chat Surface */}
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <Card className="flex-1 min-h-0 flex flex-col surface-glass rounded-2xl overflow-hidden">
              {/* Integrated Chat Header */}
              <div className="px-4 py-3 border-b border-border/70 bg-card/60 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-secondary/15 border border-secondary/25 shrink-0">
                    <MessageCircle className="w-4.5 h-4.5 text-secondary" />
                    <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-card ${isConnected ? "bg-emerald-500" : "bg-rose-500"}`} />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-sm font-extrabold text-foreground truncate leading-tight">
                      Chat del Ministerio
                    </h1>
                    <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                      <span>{isConnected ? "En línea" : "Reconectando..."}</span>
                      <span>·</span>
                      <span className="text-secondary font-semibold">
                        {onlineUsers.length} {onlineUsers.length === 1 ? "conectado" : "conectados"}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onlineUsers.length > 0 && (
                    <div className="hidden xs:flex -space-x-2">
                      {onlineUsers.slice(0, 4).map((userId) => {
                        const profile = profiles[userId];
                        return (
                          <Avatar key={userId} className="w-7 h-7 rounded-lg border-2 border-card shadow-sm">
                            <AvatarImage src={profile?.avatar_url || undefined} />
                            <AvatarFallback className="bg-muted text-muted-foreground text-[10px] uppercase font-bold rounded-lg">
                              {profile?.full_name?.charAt(0) || "?"}
                            </AvatarFallback>
                          </Avatar>
                        );
                      })}
                      {onlineUsers.length > 4 && (
                        <div className="w-7 h-7 rounded-lg bg-muted border-2 border-card flex items-center justify-center">
                          <span className="text-[10px] text-muted-foreground font-bold">+{onlineUsers.length - 4}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <Sheet>
                    <SheetTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 px-2.5 rounded-xl bg-muted/60 hover:bg-secondary/15 text-muted-foreground hover:text-secondary border border-border/70 gap-1.5 text-xs font-semibold" title="Archivos compartidos">
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Archivos</span>
                      </Button>
                    </SheetTrigger>
                    <SheetContent className="p-0 border-l border-border w-full sm:max-w-md bg-card">
                      <SheetTitle className="sr-only">Multimedia y Archivos</SheetTitle>
                      <SheetDescription className="sr-only">Archivos compartidos en el chat</SheetDescription>
                      <ChatFilesPanel messages={messages} />
                    </SheetContent>
                  </Sheet>
                </div>
              </div>

              {messagesLoading ? (
                <div className="flex-1 flex items-center justify-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="loader" />
                    <span className="text-muted-foreground text-xs font-medium">Cargando conversación...</span>
                  </div>
                </div>
              ) : (
                <>
                  <div ref={messagesContainerRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-2 relative">
                    {messages.length === 0 ? (
                      <div className="h-full flex items-center justify-center">
                        <EmptyState
                          icon={MessageCircle}
                          title="¡Inicia la conversación!"
                          description="Sé el primero en enviar un mensaje al grupo"
                          action={
                            <div className="flex gap-2 justify-center mt-4">
                              {QUICK_REACTIONS.map((emoji) => (
                                <motion.button key={emoji} className="text-2xl p-2 rounded-xl bg-secondary/10 hover:bg-secondary/20 transition-colors" whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.9 }} onClick={() => addEmoji(emoji)}>
                                  {emoji}
                                </motion.button>
                              ))}
                            </div>
                          }
                        />
                      </div>
                    ) : (
                      <>
                        {hasNextPage && (
                          <div className="flex justify-center py-4">
                            <Button variant="outline" size="sm" onClick={loadMore} disabled={isFetchingNextPage} className="bg-secondary/10 text-secondary border-secondary/30 hover:bg-secondary/20">
                              {isFetchingNextPage ? "Cargando..." : "Cargar mensajes anteriores"}
                            </Button>
                          </div>
                        )}
                        {messages.map((msg) => (
                          <ChatMessage
                            key={msg.id}
                            {...msg}
                            isOwnMessage={msg.author_id === user?.id}
                            author={profiles[msg.author_id]}
                            onDelete={(id) => deleteMessage(id)}
                            onUpdate={(id, content) => editMessage({ id, content })}
                          />
                        ))}
                        <TypingIndicator typingUsers={typingUsers} profiles={profiles} />
                      </>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  <AnimatePresence>
                    {showScrollButton && (
                      <motion.button initial={{ opacity: 0, scale: 0.8, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8, y: 12 }} className="absolute bottom-20 right-4 w-9 h-9 rounded-full bg-secondary text-primary-foreground shadow-lg flex items-center justify-center z-10" onClick={scrollToBottom} whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}>
                        <ArrowDown className="w-4 h-4" />
                      </motion.button>
                    )}
                  </AnimatePresence>

                  {/* Unified Modern Composer */}
                  <div className="border-t border-border/70 p-2.5 sm:p-3 bg-card/70 backdrop-blur-md">
                    <AnimatePresence>
                      {showEmojis && (
                        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="flex items-center justify-around gap-1 mb-2 p-1.5 bg-muted/80 rounded-xl border border-border/70">
                          {QUICK_REACTIONS.map((emoji) => (
                            <motion.button key={emoji} type="button" className="text-xl p-1.5 rounded-lg hover:bg-secondary/20 transition-colors" whileHover={{ scale: 1.15 }} whileTap={{ scale: 0.9 }} onClick={() => addEmoji(emoji)}>
                              {emoji}
                            </motion.button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <form onSubmit={handleSendMessage} className="flex items-center gap-1.5 bg-background/80 border border-border/80 rounded-2xl p-1.5 focus-within:border-secondary/50 transition-colors">
                       <input ref={fileInputRef} type="file" onChange={handleFileSelect} className="hidden" accept=".pdf,.doc,.docx,.txt,.zip,.rar" />
                       <input ref={imageInputRef} type="file" onChange={handleFileSelect} className="hidden" accept="image/*" />

                      {!isRecording && (
                        <>
                          <Button type="button" variant="ghost" size="icon" onClick={() => setShowEmojis(!showEmojis)} className={`h-8 w-8 rounded-xl shrink-0 transition-colors ${showEmojis ? "bg-secondary/20 text-secondary" : "text-muted-foreground hover:text-secondary hover:bg-muted"}`} title="Emojis">
                            <Smile className="w-4 h-4" />
                          </Button>

                          <Button type="button" variant="ghost" size="icon" onClick={() => imageInputRef.current?.click()} disabled={uploading} className="h-8 w-8 rounded-xl shrink-0 text-muted-foreground hover:text-secondary hover:bg-muted transition-colors" title="Enviar imagen">
                            <ImageIcon className="w-4 h-4" />
                          </Button>

                          <Button type="button" variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="h-8 w-8 rounded-xl shrink-0 text-muted-foreground hover:text-secondary hover:bg-muted transition-colors" title="Adjuntar archivo">
                            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
                          </Button>

                          <Input
                            value={message}
                            onChange={(e) => { setMessage(e.target.value); handleTyping(); }}
                            placeholder="Escribe un mensaje..."
                            className="flex-1 min-w-0 h-9 border-0 bg-transparent shadow-none focus-visible:ring-0 px-2 text-sm placeholder:text-muted-foreground/70"
                            disabled={uploading}
                          />

                          {message.trim() ? (
                            <Button type="submit" variant="hero" size="icon" disabled={uploading || isSending} className="h-9 w-9 rounded-xl shrink-0 shadow-sm">
                              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                            </Button>
                          ) : (
                            <AudioRecordingUI
                              isRecording={isRecording}
                              recordingTime={recordingTime}
                              uploading={uploading}
                              onStartRecording={handleStartRecording}
                              onStopRecording={handleStopRecording}
                              onCancelRecording={cancelRecording}
                            />
                          )}
                        </>
                      )}

                      {isRecording && (
                        <AudioRecordingUI
                          isRecording={isRecording}
                          recordingTime={recordingTime}
                          uploading={uploading}
                          onStartRecording={handleStartRecording}
                          onStopRecording={handleStopRecording}
                          onCancelRecording={cancelRecording}
                        />
                      )}
                    </form>
                  </div>
                </>
              )}
              </Card>
            </motion.div>
          </div>
        </main>
      </>
  );
};

export default Foro;
