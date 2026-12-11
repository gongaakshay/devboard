import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { AnalyticsPage } from './AnalyticsPage';

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ isAdmin: true }),
}));

vi.mock('../hooks/useTasks', () => ({
  useProjects: () => ({
    data: { projects: [{ id: 7, name: 'Delivery' }] },
    isLoading: false,
    error: null,
  }),
  useAllProjectTasks: () => ({
    tasks: [
      { id: 1, project_id: 7, assignee_id: 2, status: 'done' },
      { id: 2, project_id: 7, assignee_id: 2, status: 'todo' },
      { id: 3, project_id: 7, assignee_id: 3, status: 'blocked' },
      { id: 4, project_id: 7, assignee_id: 3, status: 'in_progress' },
    ],
    isLoading: false,
    error: null,
  }),
  useEmployees: () => ({
    data: { employees: [
      { id: 2, name: 'Akshay', username: 'akshay' },
      { id: 3, name: 'Ajay', username: 'ajay' },
    ] },
    isLoading: false,
    error: null,
  }),
}));

describe('AnalyticsPage', () => {
  it('calculates metrics and workload from authorized tasks', () => {
    render(<AnalyticsPage />);
    const stats = screen.getByRole('region', { name: 'Task statistics' });

    expect(within(stats).getByText('Total tasks').nextElementSibling).toHaveTextContent('4');
    expect(within(stats).getByText('Completed').nextElementSibling).toHaveTextContent('1');
    expect(within(stats).getByText('Pending').nextElementSibling).toHaveTextContent('1');
    expect(within(stats).getByText('Blocked').nextElementSibling).toHaveTextContent('1');
    expect(within(stats).getByText('Completion').nextElementSibling).toHaveTextContent('25%');
    expect(screen.getByRole('progressbar', { name: 'Delivery completion' })).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByText('2 active · 2 total')).toBeInTheDocument();
  });
});
