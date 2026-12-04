// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  getAccessTokenSilently: vi.fn(),
}));

vi.mock('@auth0/auth0-react', () => ({
  useAuth0: () => authState,
}));

vi.mock('../src/RoleRestricted', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('../src/LoginButton', () => ({
  default: () => <button>Login</button>,
}));

vi.mock('@googleworkspace/google-docs-hast', () => ({
  toHast: vi.fn(() => ({ type: 'root', children: [] })),
}));

vi.mock('hast-util-to-jsx-runtime', () => ({
  toJsxRuntime: vi.fn(() => 'Rendered document'),
}));

import PrivateDocument, { getApiWeb } from '../src/PrivateDocument';

describe('PrivateDocument', () => {
  beforeEach(() => {
    authState.getAccessTokenSilently.mockReset();
    authState.getAccessTokenSilently.mockResolvedValue('test-token');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test('getApiWeb requests the named document with authorization', async () => {
    const json = vi.fn().mockResolvedValue({ title: 'Private doc' });
    const fetchMock = vi.fn().mockResolvedValue({ json });
    vi.stubGlobal('fetch', fetchMock);

    await expect(getApiWeb('minutes', 'access-token')).resolves.toEqual({ title: 'Private doc' });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('doc_name=minutes'),
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Accept: 'application/javascript',
          Authorization: 'Bearer access-token',
        }),
      }),
    );
  });

  test('loads a document after obtaining a token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      json: vi.fn().mockResolvedValue({ title: 'Loaded' }),
    }));

    render(<PrivateDocument name="annual-report" />);

    await waitFor(() => expect(screen.getByText('Rendered document')).toBeInTheDocument());
    expect(authState.getAccessTokenSilently).toHaveBeenCalled();
  });

  test('renders safely without a document name', () => {
    render(<PrivateDocument />);
    expect(screen.getByRole('button', { name: 'Login' })).toBeInTheDocument();
  });
});
