"use client";

import { useAppI18n } from "@/lib/i18n/useAppI18n";

/** Code que le client donne au transporteur à la réception (D7). */
export function DeliveryPinBox({ pin }: { pin?: string | null }) {
  const { t } = useAppI18n();
  if (!pin) return null;

  return (
    <div
      data-testid="mission-delivery-pin"
      className="mt-3 rounded-lg border-2 border-dashed border-brand-300 bg-white p-3 text-center"
    >
      <p className="mb-1 text-xs text-ink-500">
        {t.jobDetail.deliveryPinLabel}
      </p>
      <p
        dir="ltr"
        className="text-2xl font-bold tracking-[0.4em] text-brand-700"
      >
        {pin}
      </p>
      <p className="mt-1 text-xs text-ink-500">{t.jobDetail.deliveryPinHint}</p>
    </div>
  );
}
