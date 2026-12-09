import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import {
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/features/auth/schemas/auth.schemas';
import { AuthGuard } from '@/features/auth/components/auth-guard';

const mockReplace = vi.fn();
let mockAuthStatus: 'loading' | 'authenticated' | 'anonymous' = 'loading';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => '/account/orders',
  useSearchParams: () => new URLSearchParams('page=2'),
}));

vi.mock('@/features/auth/components/auth-provider', () => ({
  useAuth: () => ({
    status: mockAuthStatus,
    isAuthenticated: mockAuthStatus === 'authenticated',
    isLoading: mockAuthStatus === 'loading',
    user: mockAuthStatus === 'authenticated' ? { id: 'u1', email: 'a@b.com', name: 'A', role: 'CUSTOMER' } : null,
  }),
}));

describe('Auth Zod schemas & AuthGuard', () => {
  beforeEach(() => {
    mockReplace.mockReset();
  });

  it('validates loginSchema and registerSchema password + BD phone rules', () => {
    expect(loginSchema.safeParse({ email: 'bad', password: '' }).success).toBe(false);
    expect(
      loginSchema.safeParse({ email: 'customer@diano.com', password: 'Password@123' }).success
    ).toBe(true);

    // Weak password rejected
    expect(
      registerSchema.safeParse({
        name: 'Ayesha',
        email: 'a@diano.com',
        phone: '01712345678',
        password: 'weak',
        confirmPassword: 'weak',
      }).success
    ).toBe(false);

    // Invalid BD phone rejected
    expect(
      registerSchema.safeParse({
        name: 'Ayesha',
        email: 'a@diano.com',
        phone: '12345',
        password: 'Password@123',
        confirmPassword: 'Password@123',
      }).success
    ).toBe(false);

    // Valid register payload passes
    expect(
      registerSchema.safeParse({
        name: 'Ayesha',
        email: 'a@diano.com',
        phone: '+8801712345678',
        password: 'Password@123',
        confirmPassword: 'Password@123',
      }).success
    ).toBe(true);

    // Mismatched confirm password rejected
    expect(
      resetPasswordSchema.safeParse({
        password: 'Password@123',
        confirmPassword: 'Password@456',
      }).success
    ).toBe(false);
  });

  it('renders skeleton while auth is loading and never flashes protected content', () => {
    mockAuthStatus = 'loading';
    render(
      <AuthGuard>
        <div>Secret Account Content</div>
      </AuthGuard>
    );
    expect(screen.queryByText('Secret Account Content')).not.toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('redirects unauthenticated users to /login?returnTo=<encoded path>', async () => {
    mockAuthStatus = 'anonymous';
    render(
      <AuthGuard>
        <div>Secret Account Content</div>
      </AuthGuard>
    );
    expect(screen.queryByText('Secret Account Content')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith(
        '/login?returnTo=%2Faccount%2Forders%3Fpage%3D2'
      );
    });
  });

  it('renders children when authenticated', () => {
    mockAuthStatus = 'authenticated';
    render(
      <AuthGuard>
        <div>Secret Account Content</div>
      </AuthGuard>
    );
    expect(screen.getByText('Secret Account Content')).toBeInTheDocument();
  });
});
