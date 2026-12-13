import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import ProtectedRoute from '../components/ProtectedRoute';

function renderWithAuth(role: 'USER' | 'ADMIN' | null, requiredRole?: 'ADMIN') {
  return render(
    <AuthContext.Provider
      value={{
        user: role
          ? {
              id: 'u-1',
              name: 'Test User',
              email: 'test@example.com',
              role,
              createdAt: new Date().toISOString(),
            }
          : null,
        token: role ? 'tok' : null,
        isLoading: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute requiredRole={requiredRole}>
                <div>Secret Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Screen</div>} />
          <Route path="/events" element={<div>Events Screen</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to /login', () => {
    renderWithAuth(null);
    expect(screen.getByText('Login Screen')).toBeInTheDocument();
  });

  it('redirects non-admin users away from admin routes', () => {
    renderWithAuth('USER', 'ADMIN');
    expect(screen.getByText('Events Screen')).toBeInTheDocument();
  });

  it('renders protected content for authorized admin users', () => {
    renderWithAuth('ADMIN', 'ADMIN');
    expect(screen.getByText('Secret Content')).toBeInTheDocument();
  });
});
