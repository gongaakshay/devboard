import { useEffect } from 'react';
import { IconKeyboard, IconPalette, IconUserCircle } from '@tabler/icons-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../components/layout/ThemeContext';
import { Avatar } from '../components/ui/Avatar';

const THEMES = [
  { value: 'system', label: 'System', detail: 'Follow your device' },
  { value: 'light', label: 'Light', detail: 'Bright workspace' },
  { value: 'dark', label: 'Dark', detail: 'Low-light workspace' },
];

export function SettingsPage() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#shortcuts') {
      document.getElementById('shortcuts')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash]);

  return (
    <main className="db-page max-w-5xl space-y-6">
      <header>
        <p className="db-eyebrow mb-2">Workspace preferences</p>
        <h1 className="db-page-title">Settings</h1>
        <p className="mt-2 text-[13px] text-ink-600 dark:text-ink-400">
          Account details and appearance preferences for this browser.
        </p>
      </header>

      <section className="db-card overflow-hidden">
        <SectionHeading icon={IconUserCircle} title="Account" detail="Managed by your administrator" />
        <div className="flex items-center gap-3 border-b border-ink-100 bg-ink-50/60 px-4 py-4 dark:border-white/10 dark:bg-white/[0.02] sm:px-5">
          <Avatar name={user.name} username={user.username} size={46} />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold">{user.name}</p>
            <p className="mt-0.5 truncate text-[12px] text-ink-400">{user.email || user.username}</p>
          </div>
          <span className="ml-auto rounded-full bg-accent-subtle px-2.5 py-1 text-[10px] font-medium capitalize text-accent-strong dark:bg-accent/15 dark:text-accent">
            {user.role}
          </span>
        </div>
        <dl className="grid gap-x-8 gap-y-5 p-4 sm:grid-cols-2 sm:p-5">
          <Detail label="Full name" value={user.name} />
          <Detail label="Username" value={user.username} />
          <Detail label="Email" value={user.email || 'Not provided'} />
          <Detail label="User ID" value={user.id} />
        </dl>
        <p className="border-t border-ink-100 px-4 py-3 text-[11px] text-ink-400 dark:border-white/10 sm:px-5">
          Account details are read-only and managed by your DevBoard administrator.
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="db-card overflow-hidden">
          <SectionHeading icon={IconPalette} title="Appearance" detail="Saved in this browser" />
          <fieldset className="grid gap-2 p-4 sm:p-5">
            <legend className="sr-only">Theme preference</legend>
            {THEMES.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${
                  theme === option.value
                    ? 'border-accent bg-accent-subtle/70 dark:bg-accent/10'
                    : 'border-ink-100 hover:bg-ink-50 dark:border-white/10 dark:hover:bg-white/[0.03]'
                }`}
              >
                <input
                  type="radio"
                  name="theme"
                  value={option.value}
                  checked={theme === option.value}
                  onChange={() => setTheme(option.value)}
                  className="h-4 w-4 accent-accent"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium">{option.label}</span>
                  <span className="mt-0.5 block text-[11px] text-ink-400">{option.detail}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </section>

        <section id="shortcuts" className="db-card h-fit overflow-hidden scroll-mt-20">
          <SectionHeading icon={IconKeyboard} title="Keyboard shortcuts" detail="Available anywhere" />
          <dl className="divide-y divide-ink-100 dark:divide-white/10">
            <Shortcut keys="Ctrl / ⌘ + K" description="Focus task search" />
            <Shortcut keys="?" description="Open this shortcut reference" />
            <Shortcut keys="Esc" description="Close the open profile menu" />
          </dl>
          <p className="border-t border-ink-100 px-4 py-3 text-[11px] text-ink-400 dark:border-white/10 sm:px-5">
            Shortcuts are disabled while typing in an input or text area.
          </p>
        </section>
      </div>
    </main>
  );
}

function SectionHeading({ icon: Icon, title, detail }) {
  return (
    <header className="flex items-center gap-2.5 border-b border-ink-100 px-4 py-3.5 dark:border-white/10 sm:px-5">
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent-subtle text-accent dark:bg-accent/15">
        <Icon size={16} />
      </span>
      <h2 className="db-panel-title">{title}</h2>
      {detail && <span className="ml-auto text-[10px] text-ink-400">{detail}</span>}
    </header>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">{label}</dt>
      <dd className="mt-1.5 break-words text-[13px] font-medium capitalize">{value}</dd>
    </div>
  );
}

function Shortcut({ keys, description }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5 text-[13px] sm:px-5">
      <dt>{description}</dt>
      <dd className="shrink-0 rounded-md border border-ink-100 bg-ink-50 px-2 py-1 font-mono text-[11px] dark:border-white/10 dark:bg-white/5">
        {keys}
      </dd>
    </div>
  );
}
