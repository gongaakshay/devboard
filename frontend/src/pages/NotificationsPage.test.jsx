import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NotificationsPage } from './NotificationsPage';

const state = vi.hoisted(() => ({ markRead: vi.fn(), markAllRead: vi.fn() }));

vi.mock('../hooks/useTasks', () => ({
  useTaskNotifications: () => ({
    notifications: [{
      id: 8,
      task_id: 12,
      project_id: 4,
      project_name: 'Platform',
      title: 'Repair deployment',
      type: 'task_blocked',
      message: 'Akshay marked the task as blocked',
      actor_name: 'Akshay',
      actor_username: 'akshay',
      created_at: '2025-01-03T10:00:00Z',
      is_read: false,
    }],
    unreadCount: 1,
    isRead: (id) => id === 8 ? false : true,
    markRead: state.markRead,
    markAllRead: state.markAllRead,
    isMarkingAllRead: false,
    isLoading: false,
    error: null,
  }),
}));

beforeEach(() => {
  state.markRead.mockReset();
  state.markAllRead.mockReset();
});

describe('notifications page', () => {
  it('renders real task notifications and marks them read when opened', () => {
    render(<MemoryRouter><NotificationsPage /></MemoryRouter>);
    expect(screen.getByText('Repair deployment')).toBeInTheDocument();
    expect(screen.getByText('Platform')).toBeInTheDocument();
    expect(screen.getByText('Akshay')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Repair deployment'));
    expect(state.markRead).toHaveBeenCalledWith(8);
  });

  it('offers bulk-read for unread notification items', () => {
    render(<MemoryRouter><NotificationsPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /mark all read/i }));
    expect(state.markAllRead).toHaveBeenCalledOnce();
  });
});
