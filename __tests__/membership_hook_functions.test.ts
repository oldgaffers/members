// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';

const state = vi.hoisted(() => ({
  useQuery: vi.fn(),
}));

vi.mock('@apollo/client', () => ({
  gql: (query: string) => query,
}));

vi.mock('@apollo/client/react', () => ({
  useQuery: state.useQuery,
}));

import { renderHook } from '@testing-library/react';
import { useGetMembership } from '../src/lib/membership.mts';

beforeEach(() => {
  state.useQuery.mockReset();
  state.useQuery.mockReturnValue({ data: { members: [] }, loading: false });
});

describe('membership query hook', () => {
  test('queries the requested membership number', () => {
    const { result } = renderHook(() => useGetMembership(42));
    expect(result.current).toEqual({ data: { members: [] }, loading: false });
    expect(state.useQuery).toHaveBeenCalledWith(expect.any(String), {
      variables: { members: [42] },
    });
  });
});
