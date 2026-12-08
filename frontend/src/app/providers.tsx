import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/store/useAuthStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export const AppProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initAuth = useAuthStore((s) => s.initAuth);
  const setUser = useAuthStore((s) => s.setUser);

  useEffect(() => {
    initAuth();
    const onUnauth = () => setUser(null);
    window.addEventListener('lunoo:unauthorized', onUnauth);
    return () => window.removeEventListener('lunoo:unauthorized', onUnauth);
  }, [initAuth, setUser]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};
