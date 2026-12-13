import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROLES } from '../../utils/constants.js';
import { getDefaultRouteForRole, resolveAuthRedirectTarget } from '../../utils/validators.js';

function SessionBootstrapScreen() {
  return (
    <div
      className="min-h-screen bg-canvas text-ink flex items-center justify-center px-4"
      role="status"
      aria-live="polite"
      aria-label="Restoring session"
    >
      <div className="ticket-surface w-full max-w-sm rounded-md p-6">
        <div className="flex items-center justify-between gap-4 pb-4">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">
            EVENTRA // BOX OFFICE
          </span>
          <span className="inline-block h-2 w-2 rounded-full bg-accent animate-pulse" />
        </div>
        <div className="ticket-divider -mx-6 px-6 pt-4">
          <p className="font-display text-lg font-bold tracking-tight text-ink">
            Verifying pass credentials
          </p>
          <p className="mt-1 text-sm text-secondary">
            Establishing your encrypted session with the box office.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute({ requireAdmin = false, userOnly = false, children }) {
  const { isAuthenticated, isInitializing, user } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <SessionBootstrapScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requireAdmin && user?.role !== ROLES.ADMIN) {
    return <Navigate to="/events" replace />;
  }

  if (userOnly && user?.role === ROLES.ADMIN) {
    return <Navigate to="/admin" replace />;
  }

  return children ?? <Outlet />;
}

export function GuestOnlyRoute({ children }) {
  const { isAuthenticated, isInitializing, user } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <SessionBootstrapScreen />;
  }

  if (isAuthenticated) {
    const fallbackRoute = getDefaultRouteForRole(user?.role);
    return (
      <Navigate to={resolveAuthRedirectTarget(location.state?.from, fallbackRoute)} replace />
    );
  }

  return children ?? <Outlet />;
}

