// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  user: undefined as Record<string, unknown> | undefined,
}));

vi.mock('@auth0/auth0-react', () => ({
  useAuth0: () => authState,
}));

vi.mock('../src/CheckMembership', () => ({
  default: () => <div>Membership check</div>,
}));

import Welcome from '../src/Welcome';

afterEach(() => {
  cleanup();
  authState.user = undefined;
});

describe('Welcome', () => {
  test('shows login guidance when there is no user', () => {
    render(<Welcome />);
    expect(screen.getByText('This is the members area.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'join-up page' })).toHaveAttribute('href', '/join_us_/membership/membership.html');
  });

  test('greets users linked to a member', () => {
    authState.user = { 'https://oga.org.uk/id': 123, name: 'Ada' };
    render(<Welcome />);
    expect(screen.getByText('Hi Ada.')).toBeInTheDocument();
  });

  test('offers a membership check when no member is linked', () => {
    authState.user = { given_name: 'Ada' };
    render(<Welcome />);
    expect(screen.getByText(/Sorry Ada, we didn't manage to associate your login/)).toBeInTheDocument();
    expect(screen.getByText('Membership check')).toBeInTheDocument();
  });
});
