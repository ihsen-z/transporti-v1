import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { apiClient } from '@/core/api/client';
import { jobDetailKey } from '@/features/tracking/api/useJobDetail';
import type { Milestone } from './dto';
import { lirePosition } from './lirePosition';

export type MilestoneErrorKind = 'state' | 'network' | 'unknown';

export class MilestoneError extends Error {
  constructor(public readonly kind: MilestoneErrorKind) {
    super(kind);
    this.name = 'MilestoneError';
  }
}

// POST jobs/<id>/events/ — « arrivé au chargement » puis « chargé ».
//
// La position est jointe quand le téléphone la donne : le transporteur a
// l'application en main, c'est le moment le plus naturel pour la relever. Si
// la localisation est refusée ou muette, le jalon part quand même sans elle.
async function declarer(jobId: number, event: Milestone): Promise<void> {
  const lecture = await lirePosition();
  const corps = lecture.ok ? { event, lat: lecture.lat, lng: lecture.lng } : { event };
  try {
    await apiClient.post(`jobs/${jobId}/events/`, corps);
  } catch (err) {
    if (isAxiosError(err)) {
      if (!err.response) throw new MilestoneError('network');
      if (err.response.status === 400 || err.response.status === 403) {
        throw new MilestoneError('state');
      }
    }
    throw new MilestoneError('unknown');
  }
}

export function useLogMilestone(jobId: number) {
  const qc = useQueryClient();
  return useMutation<void, MilestoneError, Milestone>({
    mutationFn: (event) => declarer(jobId, event),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: jobDetailKey(jobId) });
    },
  });
}
