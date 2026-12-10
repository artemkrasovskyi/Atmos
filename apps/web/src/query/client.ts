import { QueryClient } from "@tanstack/react-query";

/** No polling, focus, reconnect or cached-mount refetch unless a feature opts in. */
export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: Infinity,
        refetchInterval: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        refetchOnMount: false,
      },
    },
  });
