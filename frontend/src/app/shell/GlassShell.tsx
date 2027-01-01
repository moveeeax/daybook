import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';

import '@fontsource-variable/outfit';

import { useLogout } from '@/core/auth/hooks/useAuthMutations';
import { Permission, userCan } from '@/core/users/lib/permissions';
import { useMe } from '@/core/users/hooks/useMe';
import { useToast } from '@/platform/components/ui/toaster';
import { useHideNumbers } from '@/platform/hooks/useHideNumbers';
import { useModules } from '@/platform/lib/module';

import './glass.css';
import '@/platform/kit/kit.css';

/** The pages of the switched-on modules that live in this shell. */
function SectionNav() {
  const items = useModules()
    .flatMap((m) => m.routes)
    .filter((r) => r.layout === 'shell' && r.navLabel);
  return (
    <div className="g-pill g-navwrap">
      <nav className="g-nav" aria-label="Daybook">
        {items.map((r) => (
          <NavLink key={r.path} to={r.path}>
            {r.navLabel}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** The account on the right of the bar: Account, Admin, Hide numbers, Sign out. */
function AccountMenu() {
  const user = useMe().data ?? null;
  const logout = useLogout();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useHideNumbers();
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!user) return null;
  const name = user.full_name || user.email;

  const signOut = async () => {
    setOpen(false);
    try {
      await logout.mutateAsync();
      navigate('/', { replace: true });
    } catch {
      toast.error('Could not sign out. Check the connection and try again.');
    }
  };

  return (
    <div
      className="g-account"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="g-pill"
        aria-label={`Account: ${name}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {name.slice(0, 1).toUpperCase()}
      </button>
      {open && (
        <div className="g-menu">
          <div className="g-who">{user.email}</div>
          <Link to="/account">Account</Link>
          {userCan(user, Permission.Administer) && <Link to="/admin">Admin</Link>}
          <button type="button" onClick={() => setHidden(!hidden)}>
            {hidden ? 'Show numbers' : 'Hide numbers'}
          </button>
          <button type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * The frame of the Daybook sections: the glass pill nav and the screen on a
 * calm sheet (platform/kit). A single dark look on purpose.
 */
export function GlassShell() {
  const [hidden, setHidden] = useHideNumbers();
  return (
    <div className="glass dark font-outfit">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-gray-800"
      >
        Skip to main content
      </a>
      <div className="g-backdrop" aria-hidden="true" />
      <div className="g-shade" />
      <div className="g-bar">
        <SectionNav />
        <AccountMenu />
      </div>
      <main id="main-content" className="g-main">
        <Suspense fallback={null}>
          <div className="g-page">
            <Outlet />
          </div>
        </Suspense>
      </main>
      {/* Dialogs land here: inside .glass, outside the sheets and their filters. */}
      <div id="g-portal" />
      <button
        type="button"
        className="g-pill g-eye"
        aria-pressed={hidden}
        onClick={() => setHidden(!hidden)}
      >
        {hidden ? 'Show numbers' : 'Hide numbers'}
      </button>
    </div>
  );
}
