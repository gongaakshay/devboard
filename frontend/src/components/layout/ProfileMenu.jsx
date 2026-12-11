import { useEffect, useRef, useState } from 'react';
import {
  IconChevronDown, IconLogout, IconSettings,
  IconKeyboard, 
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../ui/Avatar';
import { useAuth } from '../../auth/AuthContext';

/**
 * The topbar stays compact; account details are shown in the menu itself.
 */
export function ProfileMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onClick(e) {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;

  async function signOut() {
    setLogoutError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      setLogoutError(error.message || 'Could not sign out. Please try again.');
      setOpen(true);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        data-testid="profile-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        aria-label={`Account menu for ${user.name}`}
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30
          ${open
            ? 'bg-ink-50 dark:bg-white/10'
            : 'hover:bg-ink-50 dark:hover:bg-white/5'}`}
      >
        <Avatar name={user.name} username={user.username} size={27} />
        <IconChevronDown
          size={13}
          stroke={1.8}
          className={`text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          data-testid="profile-menu"
          className="absolute right-0 top-full z-40 mt-2 w-64 max-w-[calc(100vw-1rem)]
            rounded-card border border-ink-100 dark:border-white/10
            bg-white shadow-[0_12px_36px_-16px_rgba(16,24,40,0.24)] dark:bg-[#181C24] dark:shadow-[0_12px_36px_-16px_rgba(0,0,0,0.6)]
            overflow-hidden"
        >
          <div className="px-3 py-3 flex items-center gap-2.5 border-b border-ink-100 dark:border-white/10">
            <Avatar name={user.name} username={user.username} size={32} />
            <div className="min-w-0">
              <div className="text-[13px] font-medium leading-tight truncate">{user.name}</div>
              <div className="text-[11px] text-ink-400 font-mono leading-tight truncate">
                {user.email || user.username}
              </div>
              <div className="mt-1 text-[10px] uppercase tracking-wide text-accent">{user.role}</div>
            </div>
          </div>

          <nav className="py-1 text-[13px]">
            <MenuItem icon={IconSettings}   label="Settings" onClick={() => { setOpen(false); navigate('/settings'); }} />
            <MenuItem
              icon={IconKeyboard}
              label="Keyboard shortcuts"
              meta={<KeyHint k="?" />}
              onClick={() => { setOpen(false); navigate('/settings#shortcuts'); }}
            />
            <div className="my-1 h-px bg-ink-100 dark:bg-white/10" />
            <MenuItem
              icon={IconLogout}
              label="Sign out"
              danger
              onClick={() => { setOpen(false); signOut(); }}
            />
          </nav>
          {logoutError && <p role="alert" className="px-3 pb-3 text-[11px] text-danger">{logoutError}</p>}
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick, meta, danger }) {
  return (
    <button
      role="menuitem"
      type="button"
      onClick={onClick}
      className={`w-full px-3 h-8 inline-flex items-center gap-2.5 text-left transition
        ${danger
          ? 'text-[#A32D2D] hover:bg-danger-bg dark:text-rose-300 dark:hover:bg-rose-400/10'
          : 'hover:bg-ink-50 dark:hover:bg-white/5'}`}
    >
      <Icon size={14} stroke={1.6} className="shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {meta}
    </button>
  );
}

function KeyHint({ k }) {
  return (
    <span className="font-mono text-[10px] text-ink-400 px-1.5 h-[18px] inline-flex items-center
      rounded border border-ink-100 dark:border-white/10 bg-ink-50 dark:bg-white/5">
      {k}
    </span>
  );
}
