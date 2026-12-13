import React from "react";
import { User, Bell, Shield, Globe } from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Settings Page — Real API integration                                       */
/* -------------------------------------------------------------------------- */

export type SettingsTab =
  | "profile"
  | "notifications"
  | "security"
  | "preferences";

export const TABS: {
  id: SettingsTab;
  labelKey: string;
  icon: React.ElementType;
}[] = [
  { id: "profile", labelKey: "profileTab", icon: User },
  { id: "notifications", labelKey: "notificationsTab", icon: Bell },
  { id: "security", labelKey: "securityTab", icon: Shield },
  { id: "preferences", labelKey: "preferencesTab", icon: Globe },
];

export const GOVERNORATES = [
  "Tunis",
  "Ariana",
  "Ben Arous",
  "Manouba",
  "Nabeul",
  "Zaghouan",
  "Bizerte",
  "Béja",
  "Jendouba",
  "Le Kef",
  "Siliana",
  "Sousse",
  "Monastir",
  "Mahdia",
  "Sfax",
  "Kairouan",
  "Kasserine",
  "Sidi Bouzid",
  "Gabès",
  "Médenine",
  "Tataouine",
  "Gafsa",
  "Tozeur",
  "Kébili",
];
