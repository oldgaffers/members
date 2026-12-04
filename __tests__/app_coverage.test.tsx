// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ReactNode } from 'react';

vi.mock('@auth0/auth0-react', () => ({
  Auth0Provider: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('../src/GOLDProvider', () => ({
  default: ({ children, next }: { children: ReactNode; next: boolean }) => (
    <div data-next={String(next)}>{children}</div>
  ),
}));

import App from '../src/App';

afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
});

test('passes the next query parameter through the app providers', () => {
  window.history.replaceState({}, '', '/?next=true');
  render(<App><span>Application content</span></App>);

  expect(screen.getByText('Application content')).toBeInTheDocument();
  expect(document.querySelector('[data-next="true"]')).toBeInTheDocument();
});
