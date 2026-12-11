import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProjectPage } from './ProjectPage';

const state = vi.hoisted(() => ({ isAdmin: false, mutate: vi.fn() }));

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ isAdmin: state.isAdmin }),
}));

vi.mock('../hooks/useTasks', () => ({
  useProjects: () => ({ data: { projects: [{ id: 1, name: 'Release' }] } }),
  useTasks: () => ({
    data: {
      source: 'database',
      tasks: [{ id: 42, title: 'Ship release', status: 'todo', priority: 'high', assignee_id: 2 }],
    },
  }),
  useEmployees: () => ({
    data: { employees: [{ id: 2, name: 'Akshay' }, { id: 3, name: 'Ajay' }] },
  }),
  useCreateTask: () => ({ reset: () => {}, mutateAsync: async () => {}, error: null, isPending: false }),
  useUpdateTask: () => ({ mutate: state.mutate, error: null }),
}));

function renderProject() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/projects/1']}>
        <Routes><Route path="/projects/:id" element={<ProjectPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  state.mutate.mockReset();
  localStorage.clear();
});

describe('project role controls', () => {
  it('lets employees update status but hides task creation and reassignment', () => {
    state.isAdmin = false;
    renderProject();

    expect(screen.queryByRole('button', { name: /new task/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Status for Ship release')).toBeInTheDocument();
    expect(screen.queryByLabelText('Assignee for Ship release')).not.toBeInTheDocument();
  });

  it('shows assignment controls to admins and submits the selected employee', () => {
    state.isAdmin = true;
    renderProject();

    expect(screen.getByRole('button', { name: /new task/i })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Assignee for Ship release'), { target: { value: '3' } });
    expect(state.mutate.mock.calls[0][0]).toEqual({ id: 42, assignee_id: 3 });
  });
});
