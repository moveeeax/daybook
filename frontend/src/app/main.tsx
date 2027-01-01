import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import App from './App';
import { ErrorBoundary } from '@/platform/components/ErrorBoundary';
import { ToastProvider } from '@/platform/components/ui/toaster';
import { ModulesProvider } from './ModulesProvider';
import { modules } from './modules';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

// A data router, for useBlocker (the note editor); the routes themselves stay in <App />.
const router = createBrowserRouter([
  {
    path: '*',
    // The boundary sits inside the route: the data router would otherwise answer a
    // render error with its own default screen.
    element: (
      <ErrorBoundary>
        <ModulesProvider modules={modules}>
          <App />
        </ModulesProvider>
      </ErrorBoundary>
    ),
  },
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
