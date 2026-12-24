import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { apiClient } from '@/core/api/client';
import { jobDetailKey } from '@/features/tracking/api/useJobDetail';
import type { PositionResponseDto, PositionStateDto } from './dto';

export type RequestPositionErrorKind = 'too_soon' | 'state' | 'network' | 'unknown';

export class RequestPositionError extends Error {
  constructor(public readonly kind: RequestPositionErrorKind) {
    super(kind);
    this.name = 'RequestPositionError';
  }
}

// POST jobs/<id>/position/request/ — le client demande où en est le
// transporteur. Le serveur n'en accepte qu'une par quart d'heure.
async function demander(jobId: number): Promise<PositionStateDto> {
  try {
    const res = await apiClient.post<PositionResponseDto>(`jobs/${jobId}/position/request/`);
    return res.data.position;
  } catch (err) {
    if (isAxiosError(err)) {
      if (!err.response) throw new RequestPositionError('network');
      if (err.response.status === 429) throw new RequestPositionError('too_soon');
      if (err.response.status === 400) throw new RequestPositionError('state');
    }
    throw new RequestPositionError('unknown');
  }
}

export function useRequestPosition(jobId: number) {
  const qc = useQueryClient();
  return useMutation<PositionStateDto, RequestPositionError, void>({
    mutationFn: () => demander(jobId),
    // Réussite ou refus « trop tôt » : dans les deux cas l'état a pu changer.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: jobDetailKey(jobId) });
    },
  });
}
