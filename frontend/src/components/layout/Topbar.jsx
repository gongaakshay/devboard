import { useLocation, useMatch, Link } from 'react-router-dom';
import { IconBell, IconBrandGithub, IconChevronRight } from '@tabler/icons-react';
import { CommandBar } from './CommandBar';
import { ProfileMenu } from './ProfileMenu';
import { ThemeToggle } from './ThemeToggle';
import { useProjects, useTaskNotifications } from '../../hooks/useTasks';

export function Topbar() {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 sm:gap-3 border-b border-ink-100 bg-white/95 px-3 backdrop-blur dark:border-white/10 dark:bg-[#181C24]/95 sm:px-4">
      <div className="hidden min-w-0 flex-1 items-center xl:flex">
        <Breadcrumb />
      </div>
      <div className="min-w-0 flex-1 xl:flex-[1.8]">
        <CommandBar />
      </div>
      <div className="shrink-0">
        <RightCluster />
      </div>
    </header>
  );
}

function Breadcrumb() {
  const location = useLocation();
  const projectMatch = useMatch('/projects/:id/*');
  const { data } = useProjects();
  const project = data?.projects?.find((p) => String(p.id) === projectMatch?.params?.id);
  const routeLabels = {
    '/': 'Dashboard',
    '/analytics': 'Analytics',
    '/notifications': 'Notifications',
    '/settings': 'Settings',
    '/ai': 'AI Assistant',
  };
  const page = projectMatch
    ? project?.name || `Project ${projectMatch.params.id}`
    : routeLabels[location.pathname] || 'Workspace';

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[12px]">
      <Link
        to="/"
        className="shrink-0 font-medium text-ink-600 transition-colors hover:text-accent dark:text-ink-400"
      >
        DevBoard
      </Link>
      <IconChevronRight size={13} stroke={1.8} className="shrink-0 text-ink-400" />
      <span className="truncate font-medium text-ink-950 dark:text-white">{page}</span>
    </nav>
  );
}

function RightCluster() {
  return (
    <div
      data-testid="right-cluster"
      className="flex items-center gap-1"
    >
      <a
        href="https://github.com/gongaakshay/devboard"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Source Code"
        title="Source Code"
        className="mr-1 inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[#D4D9E2] bg-[#F7F8FA] px-2.5 xl:px-3 text-[12px] font-semibold text-[#263244] transition-colors duration-150 hover:border-[#AAB4C3] hover:bg-[#EEF1F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-[#424B5A] dark:bg-[#252B35] dark:text-[#F1F5F9] dark:hover:border-[#64748B] dark:hover:bg-[#303846]"
      >
        <IconBrandGithub size={17} stroke={1.8} />
        <span className="hidden xl:inline">Source Code</span>
      </a>
      <NotificationsBell />
      <ThemeToggle />
      <ProfileMenu />
    </div>
  );
}

function NotificationsBell() {
  const { unreadCount } = useTaskNotifications();
  return (
    <Link
      to="/notifications"
      title="Notifications"
      aria-label={`Notifications (${unreadCount} unread)`}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg
        text-ink-600 dark:text-ink-400
        hover:bg-ink-50 dark:hover:bg-white/5 hover:text-ink-950 dark:hover:text-white
        transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
    >
      <IconBell size={15} stroke={1.6} />
      {unreadCount > 0 && (
        <span aria-hidden="true" className="absolute right-0 top-0 inline-flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-semibold text-white">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Link>
  );
}
