import { useSmoothScroll } from '../../hooks/useSmoothScroll.js';
import { Navbar } from './Navbar.jsx';

export function PageShell({ children, className = '' }) {
  useSmoothScroll();

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <Navbar />
      <main
        className={['flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10', className]
          .filter(Boolean)
          .join(' ')}
      >
        {children}
      </main>
    </div>
  );
}
