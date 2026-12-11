import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashboardPage } from './DashboardPage';

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 2, name: 'Mahesh Kumar', username: 'mahesh' }, isAdmin: false }),
}));

vi.mock('../hooks/useTasks', () => ({
  useProjects: () => ({
    data: { projects: [{ id: 1, name: 'Network refresh' }] },
    isLoading: false,
    error: null,
  }),
  useAllProjectTasks: () => ({
    tasks: [
      { id: 1, project_id: 1, title: 'Complete network plan', status: 'done' },
      { id: 2, project_id: 1, title: 'Review firewall rules', status: 'blocked' },
    ],
    isLoading: false,
    error: null,
  }),
  useEmployees: () => ({ data: { employees: [] }, isLoading: false, error: null }),
}));

vi.mock('../components/projects/ProjectCreateModal', () => ({
  ProjectCreateModal: () => null,
}));

describe('DashboardPage', () => {
  it('uses the authenticated profile and authorized task statistics', () => {
    render(<MemoryRouter><DashboardPage /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: 'Welcome back, Mahesh Kumar' })).toBeInTheDocument();
    expect(screen.getAllByText('Network refresh')).toHaveLength(3);
    expect(screen.getByText('Review firewall rules')).toBeInTheDocument();
    expect(screen.queryByText('Shubham')).not.toBeInTheDocument();
    expect(screen.queryByText('Alice Dev')).not.toBeInTheDocument();

    const stats = screen.getByRole('region', { name: 'Task statistics' });
    expect(within(stats).getByText('Completed').nextElementSibling).toHaveTextContent('1');
    expect(within(stats).getByText('Blocked').nextElementSibling).toHaveTextContent('1');
  });
});
