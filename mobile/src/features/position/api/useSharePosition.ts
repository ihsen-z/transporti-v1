import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { apiClient } from '@/core/api/client';
import { jobDetailKey } from '@/features/tracking/api/useJobDetail';
import type { PositionResponseDto, PositionStateDto } from './dto';
import { lirePosition } from './lirePosition';

export type SharePositionErrorKind =
  | 'permission' // la localisation est refusée
  | 'gps' // aucune position lisible
  | 'too_soon' // déjà partagée il y a un instant
  | 'state' // la mission n'est plus en cours
  | 'network'
  | 'unknown';

export class SharePositionError extends Error {
  constructor(public readonly kind: SharePositionErrorKind) {
    super(kind);
    this.name = 'SharePositionError';
  }
}

// POST jobs/<id>/position/ — le transporteur partage sa position. Le serveur
// la réduit à une région et une distance arrondie avant de la stocker.
async function partager(jobId: number): Promise<PositionStateDto> {
  const lecture = await lirePosition();
  if (!lecture.ok) {
    throw new SharePositionError(lecture.raison === 'refusee' ? 'permission' : 'gps');
  }
  try {
    const res = await apiClient.post<PositionResponseDto>(`jobs/${jobId}/position/`, {
      lat: lecture.lat,
      lng: lecture.lng,
    });
    return res.data.position;
  } catch (err) {
    if (isAxiosError(err)) {
      if (!err.response) throw new SharePositionError('network');
      if (err.response.status === 429) throw new SharePositionError('too_soon');
      if (err.response.data?.code === 'INVALID_POSITION') throw new SharePositionError('gps');
      if (err.response.status === 400) throw new SharePositionError('state');
    }
    throw new SharePositionError('unknown');
  }
}

export function useSharePosition(jobId: number) {
  const qc = useQueryClient();
  return useMutation<PositionStateDto, SharePositionError, void>({
    mutationFn: () => partager(jobId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: jobDetailKey(jobId) });
    },
  });
}
