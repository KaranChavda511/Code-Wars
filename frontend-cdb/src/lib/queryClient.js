import { QueryClient, keepPreviousData } from '@tanstack/react-query';

/** No retries for client errors (401 / 403 / 404 / 409 / 422): they will not fix themselves. */
export const shouldRetry = (failureCount, error) => {
  const status = error?.response?.status;
  if (status && status >= 400 && status < 500) return false;
  return failureCount < 2;
};

/**
 * The app's shared data cache (TanStack Query): stale-while-revalidate, so going back to a page
 * shows the cached data at once and refreshes it silently. `placeholderData: keepPreviousData`
 * keeps the last result on screen while a changed key (filter, user) loads, so nothing flashes.
 */
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 10 * 60_000,
        placeholderData: keepPreviousData,
        refetchOnWindowFocus: true,
        retry: shouldRetry,
      },
      mutations: { retry: false },
    },
  });

export const queryClient = createQueryClient();
