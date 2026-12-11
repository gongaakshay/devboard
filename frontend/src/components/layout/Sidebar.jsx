import { NavLink } from 'react-router-dom';
import {
  IconLayoutDashboard, IconChartBar, IconBell,
  IconSettings, IconChevronRight, IconFolder, IconSparkles,
} from '@tabler/icons-react';
import { Logo } from '../ui/Logo';
import { Avatar } from '../ui/Avatar';
import { useAuth } from '../../auth/AuthContext';
import { useProjects } from '../../hooks/useTasks';

export function Sidebar() {
  const { user } = useAuth();
  const { data } = useProjects();
  const projects = data?.projects || [];
  const nav = [
    { to: '/', label: 'Dashboard', icon: IconLayoutDashboard },
    { to: '/analytics', label: 'Analytics', icon: IconChartBar },
    { to: '/notifications', label: 'Notifications', icon: IconBell },
    { to: '/ai', label: 'AI Assistant', icon: IconSparkles, accent: true },
    { to: '/settings', label: 'Settings', icon: IconSettings },
  ];

  return (
    <aside className="flex w-16 shrink-0 flex-col border-r border-ink-100 bg-white dark:border-white/10
                      dark:bg-[#181C24] md:w-[224px]">
      <div className="flex h-14 items-center justify-center border-b border-ink-100 px-2 dark:border-white/10 md:justify-start md:px-4">
        <span className="hidden md:inline-flex"><Logo compact /></span>
        <span className="md:hidden"><Logo compact iconOnly /></span>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-1.5 py-4 text-[13px] md:px-2.5">
        <Section label="Workspace">
          {nav.map((item) => <SidebarItem key={item.to} {...item} />)}
        </Section>

        <Section label="Projects" count={projects.length}>
          {projects.map((p) => (
            <SidebarItem
              key={p.id}
              to={`/projects/${p.id}`}
              icon={IconFolder}
              label={p.name}
              compact
            />
          ))}
          {projects.length === 0 && (
            <div className="hidden px-3 py-2 text-[12px] italic text-ink-400 md:block">No projects yet</div>
          )}
        </Section>
      </nav>

      <div className="border-t border-ink-100 p-2 dark:border-white/10 md:p-3">
        {user && (
          <div className="mb-2 flex items-center justify-center gap-2 rounded-lg px-1 py-2 md:justify-start md:px-2">
            <Avatar name={user.name} username={user.username} size={30} />
            <span className="hidden min-w-0 flex-1 md:block">
              <span className="block truncate text-[12px] font-medium text-ink-950 dark:text-white">{user.name}</span>
              <span className="block text-[10px] capitalize text-ink-400">{user.role}</span>
            </span>
          </div>
        )}
        <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono text-ink-400 md:justify-between">
          <span className="inline-flex items-center gap-1.5" title="Workspace">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            <span className="hidden md:inline">workspace</span>
          </span>
          <span className="hidden md:inline">v1.0.0</span>
        </div>
      </div>
    </aside>
  );
}

function Section({ label, count, children }) {
  return (
    <div className="space-y-0.5">
      <div className="mb-1.5 hidden items-center gap-2 px-3 md:flex">
        <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-ink-400">
          {label}
        </span>
        {typeof count === 'number' && (
          <span className="font-mono text-[10px] text-ink-400">{count}</span>
        )}
      </div>
      {children}
    </div>
  );
}

function SidebarItem({ to, label, icon: Icon, accent, compact }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      title={label}
      aria-label={label}
      className={({ isActive }) =>
        `group relative flex h-9 items-center justify-center gap-2 rounded-lg px-0 transition-colors md:h-9 md:justify-start md:px-3
        ${isActive
          ? 'bg-accent-subtle/80 dark:bg-accent/15 text-accent-strong dark:text-white font-medium'
          : 'text-ink-950 dark:text-ink-100 hover:bg-ink-50 dark:hover:bg-white/5'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              aria-hidden
              className="absolute left-0 top-2 bottom-2 w-[2px] rounded-r bg-accent"
            />
          )}
          <Icon
            size={15}
            stroke={1.6}
            className={isActive ? 'text-accent dark:text-accent' : (accent ? 'text-accent' : '')}
          />
          <span className={`hidden min-w-0 flex-1 truncate md:block ${compact ? 'text-[12.5px]' : ''}`}>
            {label}
          </span>
          {isActive && (
            <IconChevronRight size={12} stroke={2} className="hidden text-accent opacity-70 md:block" />
          )}
        </>
      )}
    </NavLink>
  );
}
