import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { CommandBar } from './CommandBar';

const state = vi.hoisted(() => ({
  projects: [{ id: 2, name: 'Platform' }, { id: 3, name: 'Website' }],
  tasks: [
    { id: 12, project_id: 2, title: 'Release the platform', status: 'in_progress' },
    { id: 13, project_id: 3, title: 'Update the website', status: 'todo' },
  ],
}));

vi.mock('../../hooks/useTasks', () => ({
  useProjects: () => ({ data: { projects: state.projects } }),
  useAllProjectTasks: () => ({ tasks: state.tasks, isLoading: false, error: null }),
}));

function CurrentPath() {
  const { pathname } = useLocation();
  return <output data-testid="current-path">{pathname}</output>;
}

describe('CommandBar', () => {
  beforeEach(() => {
    state.tasks = [
      { id: 12, project_id: 2, title: 'Release the platform', status: 'in_progress' },
      { id: 13, project_id: 3, title: 'Update the website', status: 'todo' },
    ];
  });

  it('filters authorized cached tasks and opens the selected project', () => {
    render(
      <MemoryRouter>
        <CommandBar />
        <CurrentPath />
      </MemoryRouter>,
    );
    const input = screen.getByPlaceholderText('Search authorized tasks…');
    fireEvent.change(input, { target: { value: 'release' } });

    expect(screen.getByTestId('search-results')).toHaveTextContent('Release the platform');
    expect(screen.queryByText('Update the website')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Release the platform/ }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/projects/2');
  });

  it('requires at least two characters before showing results', () => {
    render(<MemoryRouter><CommandBar /></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText('Search authorized tasks…'), { target: { value: 'r' } });
    expect(screen.queryByTestId('search-results')).not.toBeInTheDocument();
  });
});
