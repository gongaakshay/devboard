import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import { LoginPage } from '../pages/LoginPage';
import { ProtectedRoute } from './ProtectedRoute';

function response(status, data = null) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => data ? JSON.stringify(data) : '',
  };
}

function renderWithAuth(path = '/login') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<ProtectedRoute><p>Protected dashboard</p></ProtectedRoute>} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/private" element={<ProtectedRoute><p>Protected dashboard</p></ProtectedRoute>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async (path) => (
    String(path).endsWith('/auth/me') ? response(401, { error: 'authentication required' }) : response(404)
  )));
});

describe('authentication pages', () => {
  it('redirects protected pages to login when the session is missing', async () => {
    renderWithAuth('/private');
    expect(await screen.findByRole('heading', { name: 'Sign in to DevBoard' })).toBeInTheDocument();
    expect(screen.queryByText('Protected dashboard')).not.toBeInTheDocument();
  });

  it('shows invalid credentials without navigating away', async () => {
    fetch.mockImplementation(async (path) => (
      String(path).endsWith('/auth/login')
        ? response(401, { error: 'invalid username or password' })
        : response(401, { error: 'authentication required' })
    ));
    renderWithAuth();
    await screen.findByRole('heading', { name: 'Sign in to DevBoard' });
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'mahesh' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'incorrect' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('username or password is incorrect');
    expect(screen.queryByText('Protected dashboard')).not.toBeInTheDocument();
  });

  it('reveals and hides the password only when requested', async () => {
    renderWithAuth();
    await screen.findByRole('heading', { name: 'Sign in to DevBoard' });
    const password = screen.getByLabelText('Password');

    expect(password).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('accepts a valid session and opens the protected page', async () => {
    fetch.mockImplementation(async (path) => (
      String(path).endsWith('/auth/login')
        ? response(200, {
          user: { id: 1, name: 'Mahesh', username: 'mahesh', email: 'mahesh@devboard.local', role: 'admin' },
          csrf_token: 'csrf-token',
        })
        : response(401, { error: 'authentication required' })
    ));
    renderWithAuth();
    await screen.findByRole('heading', { name: 'Sign in to DevBoard' });
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'mahesh' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'runtime-secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Protected dashboard')).toBeInTheDocument();
    await waitFor(() => {
      const loginCall = fetch.mock.calls.find(([path]) => String(path).endsWith('/auth/login'));
      expect(JSON.parse(loginCall[1].body)).toEqual({ username: 'mahesh', password: 'runtime-secret' });
    });
    const stored = Array.from({ length: localStorage.length }, (_, index) => {
      const key = localStorage.key(index);
      return `${key}=${localStorage.getItem(key)}`;
    }).join(';');
    expect(stored).not.toContain('runtime-secret');
    expect(stored).not.toContain('csrf-token');
  });
});
