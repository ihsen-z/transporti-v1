import i18next from 'i18next';

// Génération d'options jour/heure sans dépendance de date-picker natif
// (différé). Le jour porte une valeur ISO (YYYY-MM-DD), l'heure un créneau HH:mm.

export interface DayOption {
  value: string; // YYYY-MM-DD
  label: string; // « Aujourd'hui · mer. 09/12 », « ven. 11/12 »
}

// Noms des jours, dimanche en tête comme `Date.getDay()`. Écrits ici plutôt
// que demandés à `Intl` : son support dans Hermes dépend du build.
const JOURS = {
  fr: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'],
  ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
} as const;
const PROCHES = {
  fr: ["Aujourd'hui", 'Demain'],
  ar: ['اليوم', 'غدوة'],
} as const;

// Les N prochains jours à partir d'aujourd'hui (inclus).
//
// Le libellé nomme le jour de la semaine : « 11/12/2026 » obligeait à compter
// sur ses doigts pour savoir si c'était un vendredi (recette du 09/12). L'année
// est omise, la liste ne couvre jamais plus de deux semaines.
export function nextDays(count: number, langue: string = i18next.language): DayOption[] {
  const cle = langue?.startsWith('ar') ? 'ar' : 'fr';
  const out: DayOption[] = [];
  const now = new Date();
  for (let i = 0; i < count; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const jour = `${JOURS[cle][d.getDay()]} ${dd}/${mm}`;
    const proche = PROCHES[cle][i];
    out.push({ value: `${yyyy}-${mm}-${dd}`, label: proche ? `${proche} · ${jour}` : jour });
  }
  return out;
}

export const TIME_SLOTS: readonly string[] = [
  '06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00',
  '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00',
];

// Combine jour + heure en ISO 8601. La chaîne "YYYY-MM-DDTHH:mm:ss" est
// interprétée en heure locale, puis convertie en UTC (Z) pour le backend.
export function toScheduledTime(day: string, time: string): string {
  return new Date(`${day}T${time}:00`).toISOString();
}
