"use client";

import React from "react";
import Image from "next/image";
import { getMediaUrl } from "@/lib/imageUtils";
import { Loader2, Camera } from "lucide-react";
import { type TransporterData } from "./transporterProfileTypes";

interface TransporterAvatarProps {
  editing: boolean;
  avatarInputRef: React.RefObject<HTMLInputElement>;
  editAvatarUrl: string | null;
  t: TransporterData;
  fullName: string;
  initials: string;
  avatarUploading: boolean;
  handleAvatarFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

/** Photo du transporteur ; cliquable en modification pour la remplacer. */
export default function TransporterAvatar({
  editing,
  avatarInputRef,
  editAvatarUrl,
  t,
  fullName,
  initials,
  avatarUploading,
  handleAvatarFileSelect,
}: TransporterAvatarProps) {
  return (
    <>
      <div className="relative flex-shrink-0">
        <div
          className={`w-20 h-20 rounded-full bg-white/10 border-4 border-white/30 flex items-center justify-center overflow-hidden shadow-xl ${editing ? "cursor-pointer group" : ""}`}
          onClick={() => editing && avatarInputRef.current?.click()}
        >
          {(editing ? editAvatarUrl : t.avatar_url) ? (
            <Image
              src={getMediaUrl((editing ? editAvatarUrl : t.avatar_url) || "")}
              alt={fullName}
              width={80}
              height={80}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-2xl font-bold text-white/90">{initials}</span>
          )}
          {editing && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full">
              {avatarUploading ? (
                <Loader2 className="w-6 h-6 text-white animate-spin" />
              ) : (
                <Camera className="w-6 h-6 text-white" />
              )}
            </div>
          )}
        </div>
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleAvatarFileSelect}
        />
      </div>
    </>
  );
}
