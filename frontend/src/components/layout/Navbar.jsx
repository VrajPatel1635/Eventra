import { CalendarDays, LogOut, Menu, Shield, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { BrandLogo } from './BrandLogo.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

const buildNavItems = (isAdmin) =>
  isAdmin
    ? [
        { to: '/admin', label: 'Admin Console', icon: Shield },
        { to: '/events', label: 'Public Schedule', icon: CalendarDays },
        { to: '/bookings', label: 'My Bookings', icon: Ticket },
      ]
    : [
        { to: '/events', label: 'Events', icon: CalendarDays },
        { to: '/bookings', label: 'My Bookings', icon: Ticket },
      ];

const getNavLinkClassName = ({ isActive }) =>
  [
    'inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors cursor-pointer',
    isActive
      ? 'border-accent/35 bg-accent-soft text-accent'
      : 'border-transparent text-secondary hover:bg-subtle hover:text-ink',
  ].join(' ');

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const navItems = buildNavItems(isAdmin);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      toast.success('Signed out of Eventra');
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-surface">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              to={isAdmin ? '/admin' : '/events'}
              aria-label="Eventra home"
              className="inline-flex items-center rounded-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <BrandLogo />
            </Link>

            <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1.5">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={getNavLinkClassName}>
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {user && (
              <div className="hidden sm:flex items-center gap-2 border-r border-rule pr-3">
                <span className="max-w-36 truncate text-sm font-medium text-ink">{user.name}</span>
                <Badge tone={isAdmin ? 'accent' : 'neutral'}>{user.role}</Badge>
              </div>
            )}

            <ThemeToggle />

            <Button
              variant="ghost"
              size="sm"
              loading={isLoggingOut}
              onClick={handleLogout}
              className="hidden sm:inline-flex"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </Button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-field bg-surface text-ink hover:bg-subtle md:hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-rule py-3 space-y-2 md:hidden">
            {user && (
              <div className="flex items-center justify-between px-2 pb-2 border-b border-rule">
                <span className="text-sm font-medium text-ink truncate">{user.name}</span>
                <Badge tone={isAdmin ? 'accent' : 'neutral'}>{user.role}</Badge>
              </div>
            )}

            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={getNavLinkClassName}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="pt-1 border-t border-rule">
              <Button
                variant="ghost"
                size="sm"
                fullWidth
                loading={isLoggingOut}
                onClick={handleLogout}
                className="justify-start"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sign out</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

