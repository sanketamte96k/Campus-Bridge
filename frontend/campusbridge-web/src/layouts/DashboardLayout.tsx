import { LogOut, Menu, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactElement,
} from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { NotificationBell } from '../components/NotificationBell';
import { useAuth } from '../features/auth/AuthContext';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon | ComponentType<{ className?: string }>;
  end?: boolean;
  isActive?: (pathname: string) => boolean;
}

interface DashboardLayoutProps {
  nav: NavItem[];
}

interface NavLinksListProps {
  nav: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}

function NavLinksList({
  nav,
  pathname,
  onNavigate,
}: NavLinksListProps): ReactElement {
  return (
    <>
      {nav.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive: routerIsActive }) => {
              const active = item.isActive
                ? item.isActive(pathname)
                : routerIsActive;
              return `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 ${
                active
                  ? 'bg-brand/10 text-brand font-semibold'
                  : 'text-ink hover:bg-paper'
              }`;
            }}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </>
  );
}

export function DashboardLayout({ nav }: DashboardLayoutProps): ReactElement {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const closeMobileMenu = useCallback((restoreFocus = false): void => {
    setMobileMenuOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        menuButtonRef.current?.focus();
      });
    }
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }

    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        closeMobileMenu(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen, closeMobileMenu]);

  const handleLogout = (): void => {
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const roleTitle = user?.role === 'STUDENT' ? 'Student portal' : 'Recruiter portal';

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-white px-4 py-3 md:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={
              mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-line bg-white p-2 text-ink/80 transition-colors hover:bg-paper hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
          <div className="min-w-0">
            <span className="block truncate text-base font-bold leading-tight text-ink">
              CampusBridge
            </span>
            <span className="block truncate text-[11px] font-medium leading-tight text-ink/60">
              {roleTitle}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <NotificationBell align="right" />
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
            className="inline-flex items-center justify-center rounded-md border border-line bg-white p-2 text-ink/70 transition-colors hover:bg-paper hover:text-alert focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mobile collapsible navigation drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-ink/40 transition-opacity"
            aria-hidden="true"
            onClick={() => closeMobileMenu(false)}
          />
          <div
            id="mobile-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between border-r border-line bg-white p-6 shadow-xl"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="block truncate text-xl font-bold tracking-tight text-ink">
                    CampusBridge
                  </span>
                  <p className="text-xs font-medium text-ink/60">{roleTitle}</p>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={() => closeMobileMenu(true)}
                  aria-label="Close navigation menu"
                  className="inline-flex shrink-0 items-center justify-center rounded-md p-1.5 text-ink/70 transition-colors hover:bg-paper hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav
                aria-label="Mobile navigation"
                className="mt-6 flex flex-col gap-1.5"
              >
                <NavLinksList
                  nav={nav}
                  pathname={location.pathname}
                  onNavigate={() => closeMobileMenu(false)}
                />
              </nav>
            </div>

            <div className="border-t border-line pt-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {user?.name}
                  </p>
                  <p className="truncate text-xs text-ink/60">{user?.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Log out"
                  title="Log out"
                  className="inline-flex shrink-0 items-center justify-center rounded p-1.5 text-ink/70 transition-colors hover:bg-paper hover:text-alert focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-line bg-white p-6 md:flex">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xl font-bold tracking-tight text-ink">CampusBridge</span>
              <p className="text-xs font-medium text-ink/60">{roleTitle}</p>
            </div>
            <NotificationBell align="left" />
          </div>

          <nav aria-label="Primary navigation" className="mt-8 flex flex-col gap-1.5">
            <NavLinksList nav={nav} pathname={location.pathname} />
          </nav>
        </div>

        <div className="border-t border-line pt-4">
          <div className="flex items-center justify-between">
            <div className="min-w-0 pr-2">
              <p className="truncate text-sm font-medium text-ink">{user?.name}</p>
              <p className="truncate text-xs text-ink/60">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="rounded p-1.5 text-ink/70 hover:bg-paper hover:text-alert focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-w-0 flex-1 bg-paper p-6 sm:p-8 md:p-10">
        <Outlet />
      </main>
    </div>
  );
}
