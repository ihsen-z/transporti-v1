import type React from "react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { ApiError, getErrorMessage } from "@/lib/api/client";
import {
  updateTransporterProfile,
  uploadAvatar,
  uploadVehiclePhoto,
} from "@/lib/services/profiles";
import type { AppTranslationKeys } from "@/lib/i18n/useAppI18n";
import type { SaveMessage, TransporterData } from "./transporterProfileTypes";

interface Options {
  transporter: TransporterData | null;
  setTransporter: Dispatch<SetStateAction<TransporterData | null>>;
  setSaveMsg: Dispatch<SetStateAction<SaveMessage>>;
  t_i18n: AppTranslationKeys;
}

/**
 * Mode modification du profil transporteur : champs du formulaire, envoi de
 * la photo et de celle du véhicule, validation et enregistrement.
 */
export function useTransporterProfileEdit({
  transporter,
  setTransporter,
  setSaveMsg,
  t_i18n,
}: Options) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Edit form state
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editVehicleType, setEditVehicleType] = useState("");
  const [editCapacity, setEditCapacity] = useState("");
  const [editAreas, setEditAreas] = useState<string[]>([]);
  const [editSpecs, setEditSpecs] = useState<string[]>([]);
  const [newSpec, setNewSpec] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Avatar upload
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarCropSrc, setAvatarCropSrc] = useState<string | null>(null);
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  // Vehicle photo upload
  const vehicleInputRef = useRef<HTMLInputElement>(null);
  const [vehicleCropSrc, setVehicleCropSrc] = useState<string | null>(null);
  const [editVehiclePhotos, setEditVehiclePhotos] = useState<string[]>([]);
  const [, setVehicleUploading] = useState(false);
  const startEditing = useCallback(() => {
    if (!transporter) return;
    setEditFirstName(transporter.first_name);
    setEditLastName(transporter.last_name);
    setEditPhone(transporter.phone || "");
    setEditBio(transporter.bio || "");
    setEditVehicleType(transporter.vehicle_type || "");
    setEditCapacity(
      transporter.vehicle_capacity_kg
        ? String(transporter.vehicle_capacity_kg)
        : "",
    );
    setEditAreas([...(transporter.service_areas || [])]);
    setEditSpecs([...(transporter.specializations || [])]);
    setEditAvatarUrl(transporter.avatar_url || null);
    setEditVehiclePhotos([...(transporter.vehicle_photos || [])]);
    setNewSpec("");
    setEditing(true);
    setSaveMsg(null);
    setFormErrors({});
  }, [transporter, setSaveMsg]);

  const cancelEditing = () => {
    if (
      editFirstName !== transporter?.first_name ||
      editLastName !== transporter?.last_name ||
      editPhone !== (transporter?.phone || "")
    ) {
      if (!window.confirm(t_i18n.profile.unsavedChanges)) return;
    }
    setEditing(false);
    setAvatarCropSrc(null);
    setVehicleCropSrc(null);
    setSaveMsg(null);
    setFormErrors({});
  };

  // Warn on page leave with unsaved changes (UX-T3)
  useEffect(() => {
    if (!editing) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [editing]);

  /* --- Avatar upload flow --- */
  const handleAvatarFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setAvatarCropSrc(url);
    e.target.value = ""; // reset so same file can be re-selected
  };

  const handleAvatarCropped = async (blob: Blob) => {
    setAvatarCropSrc(null);
    setAvatarUploading(true);
    try {
      setEditAvatarUrl(await uploadAvatar(blob));
      setSaveMsg({ type: "ok", text: t_i18n.profile.avatarUpdated });
      setTimeout(() => setSaveMsg(null), 2500);
    } catch (err: unknown) {
      setSaveMsg({
        type: "err",
        text: getErrorMessage(err) || t_i18n.profile.avatarError,
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  /* --- Vehicle photo upload flow --- */
  const handleVehicleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setVehicleCropSrc(url);
    e.target.value = "";
  };

  const handleVehicleCropped = async (blob: Blob) => {
    setVehicleCropSrc(null);
    setVehicleUploading(true);
    try {
      setEditVehiclePhotos([await uploadVehiclePhoto(blob)]);
      setSaveMsg({ type: "ok", text: t_i18n.profile.vehiclePhotoUpdated });
      setTimeout(() => setSaveMsg(null), 2500);
    } catch (err: unknown) {
      setSaveMsg({
        type: "err",
        text: getErrorMessage(err) || t_i18n.profile.vehiclePhotoError,
      });
    } finally {
      setVehicleUploading(false);
    }
  };

  /* --- Form validation (UX-T1) --- */
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (editFirstName.trim().length < 2)
      errors.first_name = t_i18n.profile.min2Chars;
    if (editLastName.trim().length < 2)
      errors.last_name = t_i18n.profile.min2Chars;
    if (editPhone.trim() && !/^\+?216?\d{8}$/.test(editPhone.trim())) {
      errors.phone = t_i18n.profile.invalidPhone;
    }
    if (editCapacity.trim()) {
      const cap = parseFloat(editCapacity);
      if (isNaN(cap) || cap <= 0)
        errors.capacity = t_i18n.profile.positiveCapacity;
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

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
        vehicle_type: editVehicleType,
        service_areas: editAreas,
        specializations: editSpecs,
        vehicle_photos: editVehiclePhotos,
      };
      if (editCapacity.trim()) {
        payload.vehicle_capacity_kg = parseFloat(editCapacity);
      }
      setTransporter(await updateTransporterProfile<TransporterData>(payload));
      setEditing(false);
      setSaveMsg({ type: "ok", text: t_i18n.profile.profileUpdated });
      setTimeout(() => setSaveMsg(null), 3000);
    } catch (e: unknown) {
      const errBody = (e instanceof ApiError ? e.body : undefined) as
        | Record<string, string[] | undefined>
        | undefined;
      const msg =
        errBody?.phone?.[0] ||
        errBody?.first_name?.[0] ||
        errBody?.last_name?.[0] ||
        getErrorMessage(e) ||
        t_i18n.profile.saveError;
      setSaveMsg({ type: "err", text: msg });
    } finally {
      setSaving(false);
    }
  };

  return {
    editing,
    saving,
    editFirstName,
    setEditFirstName,
    editLastName,
    setEditLastName,
    editPhone,
    setEditPhone,
    editBio,
    setEditBio,
    editVehicleType,
    setEditVehicleType,
    editCapacity,
    setEditCapacity,
    editAreas,
    setEditAreas,
    editSpecs,
    setEditSpecs,
    newSpec,
    setNewSpec,
    formErrors,
    setFormErrors,
    avatarInputRef,
    avatarCropSrc,
    setAvatarCropSrc,
    editAvatarUrl,
    avatarUploading,
    vehicleInputRef,
    vehicleCropSrc,
    setVehicleCropSrc,
    editVehiclePhotos,
    startEditing,
    cancelEditing,
    handleAvatarFileSelect,
    handleAvatarCropped,
    handleVehicleFileSelect,
    handleVehicleCropped,
    handleSave,
  };
}
