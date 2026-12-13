import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CalendarDays, Menu, Shield, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge } from '../ui/Badge.jsx';
import { BrandLogo } from './BrandLogo.jsx';
import { SignOutButton } from './SignOutButton.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

const NAV_EASE = [0.22, 1, 0.36, 1];

function MobileMenuToggle({ isOpen, onClick }) {
  const prefersReducedMotion = useReducedMotion();
  const instant = Boolean(prefersReducedMotion);

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-expanded={isOpen}
      aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
      whileHover={instant ? undefined : { scale: 1.05 }}
      whileTap={instant ? undefined : { scale: 0.92 }}
      transition={{ duration: instant ? 0 : 0.18, ease: NAV_EASE }}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-field bg-surface text-ink hover:bg-subtle md:hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
    >
      <AnimatePresence mode="wait" initial={false}>
        {isOpen ? (
          <motion.span
            key="close-menu"
            initial={instant ? false : { opacity: 0, rotate: -90, scale: 0.8 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={instant ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.8 }}
            transition={{ duration: instant ? 0 : 0.16, ease: NAV_EASE }}
            className="inline-flex items-center justify-center"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="open-menu"
            initial={instant ? false : { opacity: 0, rotate: 90, scale: 0.8 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={instant ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.8 }}
            transition={{ duration: instant ? 0 : 0.16, ease: NAV_EASE }}
            className="inline-flex items-center justify-center"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

const buildNavItems = (isAdmin) =>
  isAdmin
    ? [{ to: '/admin', label: 'Admin Console', icon: Shield }]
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

            <SignOutButton
              size="sm"
              loading={isLoggingOut}
              onClick={handleLogout}
              className="hidden sm:inline-flex"
            />

            <MobileMenuToggle
              isOpen={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            />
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
              <SignOutButton
                size="sm"
                fullWidth
                loading={isLoggingOut}
                onClick={handleLogout}
                className="justify-start"
              />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

