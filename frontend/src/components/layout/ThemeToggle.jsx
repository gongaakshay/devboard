import { IconSun, IconMoon } from '@tabler/icons-react';
import { useTheme } from './ThemeContext';

export function ThemeToggle() {
  const { effectiveTheme, setTheme } = useTheme();
  const isDark = effectiveTheme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      title={isDark ? 'Switch to light' : 'Switch to dark'}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="h-8 w-8 rounded-full inline-flex items-center justify-center
        text-ink-600 dark:text-ink-400
        hover:bg-ink-50 dark:hover:bg-white/5 hover:text-ink-950 dark:hover:text-white
        transition"
    >
      {isDark ? <IconSun size={15} stroke={1.6} /> : <IconMoon size={15} stroke={1.6} />}
    </button>
  );
}
