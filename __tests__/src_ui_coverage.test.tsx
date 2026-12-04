// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  loginWithRedirect: vi.fn(),
  logout: vi.fn(),
  user: undefined as Record<string, unknown> | undefined,
  isAuthenticated: false,
}));

vi.mock('@auth0/auth0-react', () => ({
  useAuth0: () => authState,
}));

vi.mock('../src/CheckMembership', () => ({
  default: () => <div>Membership check</div>,
}));

vi.mock('../src/RoleRestricted', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('../src/BoatList', () => ({
  default: ({ places }: { places: unknown[] }) => <div>Places: {places.length}</div>,
}));

vi.mock('../src/Welcome', () => ({
  default: () => <div>Welcome content</div>,
}));

import LoginButton from '../src/LoginButton';
import Disclaimer from '../src/Disclaimer';
import Boats from '../src/Boats';

afterEach(() => {
  cleanup();
  authState.loginWithRedirect.mockReset();
  authState.logout.mockReset();
  authState.user = undefined;
  authState.isAuthenticated = false;
});

describe('LoginButton', () => {
  test('starts login with the supplied label', () => {
    render(<LoginButton label="Sign in" />);
    fireEvent.click(screen.getByText('Sign in'));
    expect(authState.loginWithRedirect).toHaveBeenCalledOnce();
  });

  test('logs out authenticated users and supports hiding the avatar', () => {
    authState.user = { name: 'Ada', picture: 'avatar.png' };
    authState.isAuthenticated = true;
    render(<LoginButton avatar={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    expect(authState.logout).toHaveBeenCalledWith({
      logoutParams: { returnTo: window.location.origin },
    });
  });
});

test('renders the service disclaimer', () => {
  render(<Disclaimer />);
  expect(screen.getByText(/only providing an introduction service/)).toBeInTheDocument();
  expect(screen.getByText(/No recommendation is made or implied/)).toBeInTheDocument();
  expect(screen.getByText(/each party must assure/)).toBeInTheDocument();
});

test('renders the boats area with its configured places', () => {
  render(<Boats />);
  expect(screen.getByText('Welcome content')).toBeInTheDocument();
  expect(screen.getByText('Places: 32')).toBeInTheDocument();
});
