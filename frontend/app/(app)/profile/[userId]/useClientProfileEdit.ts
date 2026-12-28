import { telephoneValide } from "@/lib/telephone";
import type React from "react";
import {
  useCallback,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { ApiError, getErrorMessage } from "@/lib/api/client";
import { updateClientProfile, uploadAvatar } from "@/lib/services/profiles";
import type { ClientData } from "./clientProfileTypes";
import { useAppI18n } from "@/lib/i18n/useAppI18n";

interface Options {
  client: ClientData | null;
  setClient: Dispatch<SetStateAction<ClientData | null>>;
}

/**
 * Mode modification du profil client : champs du formulaire, envoi de la
 * photo, validation et enregistrement.
 */
export function useClientProfileEdit({ client, setClient }: Options) {
  const { t } = useAppI18n();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Edit form state
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Avatar upload
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarCropSrc, setAvatarCropSrc] = useState<string | null>(null);
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  /* --- Edit Handlers --- */
  const startEditing = useCallback(() => {
    if (!client) return;
    setEditFirstName(client.first_name);
    setEditLastName(client.last_name);
    setEditPhone(client.phone || "");
    setEditBio(client.bio || "");
    setEditAddress(client.address_summary || "");
    setEditAvatarUrl(client.avatar_url || null);
    setFormErrors({});
    setEditing(true);
    setSaveMsg(null);
  }, [client]);

  const cancelEditing = () => {
    setEditing(false);
    setAvatarCropSrc(null);
    setSaveMsg(null);
  };

  /* --- Avatar upload flow --- */
  const handleAvatarFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setAvatarCropSrc(url);
    e.target.value = "";
  };

  const handleAvatarCropped = async (blob: Blob) => {
    setAvatarCropSrc(null);
    setAvatarUploading(true);
    try {
      setEditAvatarUrl(await uploadAvatar(blob));
      setSaveMsg({ type: "ok", text: t.profile.avatarUpdated });
      setTimeout(() => setSaveMsg(null), 2500);
    } catch (err: unknown) {
      setSaveMsg({
        type: "err",
        text: getErrorMessage(err) || t.profile.avatarError,
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  /* --- Validation --- */
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (editFirstName.trim().length < 2)
      errors.first_name = t.ecrans.profilClient.prenomCourt;
    if (editLastName.trim().length < 2)
      errors.last_name = t.ecrans.profilClient.nomCourt;
    if (editPhone.trim() && !telephoneValide(editPhone)) {
      errors.phone = t.ecrans.profilClient.telephoneInvalide;
    }
    if (editBio.trim().length > 500)
      errors.bio = t.ecrans.profilClient.bioLongue;
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  /* --- Save --- */
  const handleSave = async () => {
    if (!validateForm()) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const payload: Record<string, unknown> = {
        first_name: editFirstName.trim(),
        last_name: editLastName.trim(),
        phone: editPhone.trim(),
        bio: editBio.trim(),
        address_summary: editAddress.trim(),
      };
      setClient(await updateClientProfile<ClientData>(payload));
      setEditing(false);
      setSaveMsg({ type: "ok", text: t.ecrans.profilClient.enregistre });
      setTimeout(() => setSaveMsg(null), 3000);
    } catch (err: unknown) {
      const errBody = err instanceof ApiError ? err.body : undefined;
      if (errBody?.errors) {
        const msgs = Object.values(errBody.errors).flat();
        setSaveMsg({
          type: "err",
          text: String(msgs[0] || t.ecrans.profilClient.erreurValidation),
        });
      } else {
        const msg =
          getErrorMessage(err) || t.ecrans.profilClient.erreurSauvegarde;
        setSaveMsg({ type: "err", text: msg });
      }
    } finally {
      setSaving(false);
    }
  };

  return {
    editing,
    saving,
    saveMsg,
    editFirstName,
    setEditFirstName,
    editLastName,
    setEditLastName,
    editPhone,
    setEditPhone,
    editBio,
    setEditBio,
    editAddress,
    setEditAddress,
    formErrors,
    avatarInputRef,
    avatarCropSrc,
    setAvatarCropSrc,
    editAvatarUrl,
    avatarUploading,
    startEditing,
    cancelEditing,
    handleAvatarFileSelect,
    handleAvatarCropped,
    handleSave,
  };
}
