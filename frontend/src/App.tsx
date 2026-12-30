import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import { LoadingBlock } from '@/components/ui/Misc';
import LandingPage from '@/pages/LandingPage';
import DocsPage from '@/pages/DocsPage';

const PlaygroundPage = lazy(() => import('@/pages/PlaygroundPage'));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0 });
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <ScrollToTop />
        <Suspense fallback={<div className="flex h-dvh items-center justify-center"><LoadingBlock label="Loading workspace…" /></div>}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/docs" element={<DocsPage />} />
            <Route path="/playground" element={<PlaygroundPage />} />
            <Route path="*" element={<LandingPage />} />
          </Routes>
        </Suspense>
      </ConfirmProvider>
    </ToastProvider>
  );
}
