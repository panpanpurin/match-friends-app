import { Suspense } from 'react';
import { Outlet } from 'react-router';
import { Loading } from '../components/Loading';
import { Navbar } from './Navbar';
import { useLiveUpdates } from './useLiveUpdates';

export function AppLayout() {
  useLiveUpdates();
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex grow flex-col">
        {/* Pages load on first visit; the navigation stays while they do. */}
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="border-t border-ink-700/50 py-6 text-center text-xs text-ink-400">
        © {new Date().getFullYear()} Atlax
      </footer>
    </div>
  );
}
