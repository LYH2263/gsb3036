'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from './api';

import type { StreakDto } from '@lexigram/shared';

function getTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}

export function useStreak(enabled: boolean) {
  const timezone = getTimezone();

  return useQuery({
    queryKey: ['stats-streak', timezone],
    queryFn: () => apiRequest<StreakDto>(`/stats/streak?timezone=${encodeURIComponent(timezone)}`),
    enabled
  });
}

export function useInvalidateStreak() {
  const queryClient = useQueryClient();
  const timezone = getTimezone();

  return () => {
    queryClient.invalidateQueries({ queryKey: ['stats-streak', timezone] });
  };
}
