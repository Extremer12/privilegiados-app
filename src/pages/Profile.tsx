import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/useAuth";
import { useGroup } from "@/hooks/useGroupContext";
import { supabase } from "@/integrations/supabase/client";
import {
  deleteUserAccount,
  deleteGroupPermanently,
} from "@/services/groupService";
import {
  LogOut,
  Camera,
  Save,
  Trash2,
  AlertTriangle,
  UserX,
  Users,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";

const Profile = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { activeGroup, isGroupAdmin, refetchGroups } = useGroup();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Deletion modals state
  const [confirmDeleteAccountText, setConfirmDeleteAccountText] = useState("");
  const [confirmDeleteGroupText, setConfirmDeleteGroupText] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isDeletingGroup, setIsDeletingGroup] = useState(false);

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user!.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setRole(profile.role || "");
      setBio(profile.bio || "");
      setAvatarUrl(profile.avatar_url || "");
    }
  }, [profile]);

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const fileExt = file.name.split(".").pop() || "jpg";
      const filePath = `${user!.id}/avatar.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(filePath);

      const bustedUrl = `${publicUrl}?t=${Date.now()}`;
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: bustedUrl })
        .eq("id", user!.id);

      if (updateError) throw updateError;
      return bustedUrl;
    },
    onSuccess: (publicUrl) => {
      setAvatarUrl(publicUrl);
      toast.success("Foto actualizada");
      queryClient.invalidateQueries({ queryKey: ["profile", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      queryClient.invalidateQueries({ queryKey: ["profilesList"] });
      queryClient.invalidateQueries({ queryKey: ["groupMembersList"] });
    },
    onError: (error: any) => {
      toast.error("Error al subir la foto: " + error.message);
    },
  });

  const uploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || event.target.files.length === 0) return;
    uploadMutation.mutate(event.target.files[0]);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName,
          bio: bio,
          avatar_url: avatarUrl,
        })
        .eq("id", user!.id);

      if (error) throw error;
      return true;
    },
    onSuccess: () => {
      toast.success("Perfil actualizado exitosamente");
      queryClient.invalidateQueries({ queryKey: ["profile", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      queryClient.invalidateQueries({ queryKey: ["profilesList"] });
      queryClient.invalidateQueries({ queryKey: ["groupMembersList"] });
    },
    onError: (error: any) => {
      toast.error("Error al actualizar perfil: " + error.message);
    },
  });

  const saveProfile = async () => {
    saveMutation.mutate();
  };

  // Handler: Delete Active Group
  const handleDeleteGroup = async () => {
    if (!activeGroup) return;
    setIsDeletingGroup(true);
    try {
      await deleteGroupPermanently(activeGroup.id);
      toast.success(`El grupo "${activeGroup.name}" ha sido eliminado definitivamente.`);
      refetchGroups();
      queryClient.invalidateQueries();
      navigate("/grupos");
    } catch (err: any) {
      console.error(err);
      toast.error("Error al eliminar el grupo: " + err.message);
    } finally {
      setIsDeletingGroup(false);
      setConfirmDeleteGroupText("");
    }
  };

  // Handler: Delete User Account
  const handleDeleteAccount = async () => {
    if (!user) return;
    setIsDeletingAccount(true);
    try {
      await deleteUserAccount(user.id);
      toast.success("Tu cuenta y datos han sido eliminados correctamente.");
      await signOut();
      navigate("/auth");
    } catch (err: any) {
      console.error(err);
      toast.error("Error al eliminar tu cuenta: " + err.message);
    } finally {
      setIsDeletingAccount(false);
      setConfirmDeleteAccountText("");
    }
  };

  if (!user) {
    return null;
  }

  return (
    <main className="flex-1 pt-20 pb-24 px-3 sm:px-6 safe-top safe-bottom w-full">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Page Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Mi Perfil
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Información personal y configuración de cuenta
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={signOut}
            className="h-9 px-3 rounded-xl border-border text-xs font-semibold gap-1.5 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Salir
          </Button>
        </div>

        {/* Identity Summary Card */}
        <Card className="surface-glass p-5 rounded-2xl flex items-center gap-4">
          <div className="relative shrink-0">
            <Avatar className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-border">
              <AvatarImage src={avatarUrl || undefined} alt={fullName} className="object-cover" />
              <AvatarFallback className="bg-muted text-foreground font-extrabold text-xl rounded-2xl">
                {fullName.charAt(0).toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
            <label
              htmlFor="avatar-upload"
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-lg bg-secondary text-secondary-foreground flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity shadow-sm"
              title="Cambiar foto"
            >
              {uploadMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                onChange={uploadAvatar}
                disabled={uploadMutation.isPending}
                className="hidden"
              />
            </label>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <h2 className="text-base sm:text-lg font-extrabold text-foreground truncate">
              {fullName || "Integrante"}
            </h2>
            <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            <div className="flex items-center gap-2 flex-wrap pt-0.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-muted border border-border text-[11px] font-semibold text-foreground/85">
                {role || "Miembro"}
              </span>
              <span className="text-[11px] text-muted-foreground font-medium">
                Desde{" "}
                {new Date(user.created_at).toLocaleDateString("es-ES", {
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
          </div>
        </Card>

        {/* Edit Info Card */}
        <Card className="surface-glass p-5 rounded-2xl space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="fullName" className="text-xs font-bold text-muted-foreground">
                Nombre Completo
              </Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="bg-muted/50 border-border rounded-xl h-10 text-sm"
                placeholder="Tu nombre completo"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-muted-foreground">
                Rol en el Grupo
              </Label>
              <div className="bg-muted/40 border border-border rounded-xl px-3.5 h-10 flex items-center text-sm text-muted-foreground font-medium cursor-not-allowed">
                {role || "Miembro"}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bio" className="text-xs font-bold text-muted-foreground">
              Biografía / Instrumentos
            </Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="bg-muted/50 border-border min-h-[88px] rounded-xl text-sm"
              placeholder="Ej: Guitarra acústica y voces..."
            />
          </div>

          <div className="pt-1 flex justify-end">
            <Button
              variant="hero"
              className="w-full sm:w-auto h-10 px-6 rounded-xl font-bold text-xs gap-1.5"
              onClick={saveProfile}
              disabled={saveMutation.isPending}
            >
              <Save className="w-4 h-4" />
              {saveMutation.isPending ? "Guardando..." : "Guardar Cambios"}
            </Button>
          </div>
        </Card>

        {/* Danger Zone Card */}
        <Card className="p-5 border border-destructive/25 bg-card rounded-2xl space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-border">
            <ShieldAlert className="w-4.5 h-4.5 text-destructive shrink-0" />
            <div>
              <h2 className="text-sm font-extrabold text-destructive tracking-tight">
                Zona de Peligro
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Acciones irreversibles sobre tu cuenta o grupos administrados.
              </p>
            </div>
          </div>

          {/* Option: Delete Active Group (Only visible if admin of active group) */}
          {activeGroup && isGroupAdmin && (
            <div className="p-4 rounded-xl bg-muted/40 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-foreground">
                  Eliminar grupo "{activeGroup.name}"
                </h3>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Borra definitivamente repertorios, canciones y eventos del grupo.
                </p>
              </div>

              <div className="shrink-0">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="destructive"
                      size="sm"
                      className="rounded-xl font-bold text-xs h-9 gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar Grupo
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="max-w-md rounded-2xl border-destructive/30">
                    <AlertDialogHeader>
                      <div className="w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-2 mx-auto sm:mx-0">
                        <AlertTriangle className="w-6 h-6" />
                      </div>
                      <AlertDialogTitle className="text-lg font-black text-foreground">
                        ¿Eliminar "{activeGroup.name}" definitivamente?
                      </AlertDialogTitle>
                      <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed space-y-2">
                        <span>
                          Esta acción es <strong>permanente e irreversible</strong>. Se borrarán todas las listas, programaciones y archivos del grupo para todos los músicos.
                        </span>
                        <span className="block pt-2">
                          Para confirmar, escribe exactamente <strong>ELIMINAR GRUPO</strong> a continuación:
                        </span>
                      </AlertDialogDescription>
                    </AlertDialogHeader>

                    <div className="py-2">
                      <Input
                        value={confirmDeleteGroupText}
                        onChange={(e) => setConfirmDeleteGroupText(e.target.value)}
                        placeholder="Escribe ELIMINAR GRUPO"
                        className="h-10 text-sm bg-muted/40 border-destructive/30 rounded-xl"
                      />
                    </div>

                    <AlertDialogFooter>
                      <AlertDialogCancel
                        onClick={() => setConfirmDeleteGroupText("")}
                        className="rounded-xl text-xs font-semibold h-10"
                      >
                        Cancelar
                      </AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteGroup}
                        disabled={confirmDeleteGroupText !== "ELIMINAR GRUPO" || isDeletingGroup}
                        className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold text-xs h-10 gap-1.5"
                      >
                        {isDeletingGroup ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Eliminando...
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-4 h-4" />
                            Confirmar y Eliminar Grupo
                          </>
                        )}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          )}

          {/* Option: Delete User Account */}
          <div className="p-4 rounded-xl bg-muted/40 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-foreground">
                Eliminar mi Cuenta
              </h3>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Borra tu perfil y accesos permanentemente (transfiere grupos si eres administrador).
              </p>
            </div>

            <div className="shrink-0">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10 font-bold text-xs h-9 gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar mi Cuenta
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="max-w-md rounded-2xl border-destructive/30">
                  <AlertDialogHeader>
                    <div className="w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-2 mx-auto sm:mx-0">
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <AlertDialogTitle className="text-lg font-black text-foreground">
                      ¿Eliminar tu cuenta definitivamente?
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed space-y-2">
                      <span>
                        Se borrará tu cuenta de usuario, tus favoritos y tus datos de perfil.
                      </span>
                      <span className="block p-3 bg-muted/40 rounded-xl text-[11px] text-foreground font-medium border border-border">
                        🛡️ <strong>Regla de sucesión automática:</strong> Si administras algún grupo, el rol de Administrador pasará al miembro de mayor rango (líder o miembro más antiguo). Si estás solo en el grupo, el grupo se eliminará contigo.
                      </span>
                      <span className="block pt-1">
                        Para confirmar, escribe exactamente <strong>ELIMINAR MI CUENTA</strong> a continuación:
                      </span>
                    </AlertDialogDescription>
                  </AlertDialogHeader>

                  <div className="py-2">
                    <Input
                      value={confirmDeleteAccountText}
                      onChange={(e) => setConfirmDeleteAccountText(e.target.value)}
                      placeholder="Escribe ELIMINAR MI CUENTA"
                      className="h-10 text-sm bg-muted/40 border-destructive/30 rounded-xl"
                    />
                  </div>

                  <AlertDialogFooter>
                    <AlertDialogCancel
                      onClick={() => setConfirmDeleteAccountText("")}
                      className="rounded-xl text-xs font-semibold h-10"
                    >
                      Cancelar
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteAccount}
                      disabled={confirmDeleteAccountText !== "ELIMINAR MI CUENTA" || isDeletingAccount}
                      className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold text-xs h-10 gap-1.5"
                    >
                      {isDeletingAccount ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Eliminando cuenta...
                        </>
                      ) : (
                        <>
                          <Trash2 className="w-4 h-4" />
                          Confirmar y Eliminar Cuenta
                        </>
                      )}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </Card>
      </div>
    </main>
  );
};

export default Profile;
