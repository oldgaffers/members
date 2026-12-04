// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  user: undefined as { [key: string]: string[] } | undefined,
  isAuthenticated: false,
}));

vi.mock('@auth0/auth0-react', () => ({
  useAuth0: () => authState,
}));

vi.mock('../src/LoginButton', () => ({
  default: () => <button>Login</button>,
}));

import RoleRestricted from '../src/RoleRestricted';
import memberPredicate, { areaAbbreviation } from '../src/lib/membership.mts';
import {
  getFilterable,
  getIsMember,
  getScopedData,
  getUploadCredentials,
  geolocate,
  geolocateGeonames,
  boatUrl,
  boatsWithHomeLocation,
  postGeneralEnquiry,
  postScopedData,
  prefix,
} from '../src/lib/boatregister-api.mts';
import {
  joinList,
  namelist,
  ownerAreaValueGetter,
  ownerList,
  ownerValueGetter,
} from '../src/lib/ownership.mts';
import { isEqual } from '../src/isEqual';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('membership helpers', () => {
  test('maps areas and filters members by status and consent', () => {
    expect(areaAbbreviation(undefined)).toBe('');
    expect(areaAbbreviation('Dublin Bay')).toBe('DB');
    expect(areaAbbreviation('Not an area')).toBeUndefined();

    const member = { id: 7, status: 'Current', GDPR: true };
    expect(memberPredicate(7, member)).toBe(true);
    expect(memberPredicate(8, member)).toBe(false);
    expect(memberPredicate(7, { ...member, GDPR: false })).toBe(false);
    expect(memberPredicate(7, { ...member, status: 'Deceased' }, false, false)).toBe(false);
    expect(memberPredicate(7, { ...member, status: 'Left OGA' }, false, false)).toBe(false);
    expect(memberPredicate(7, { ...member, status: 'Not Paid' })).toBe(false);
    expect(memberPredicate(7, { ...member, status: 'Not Paid' }, false, false)).toBe(true);
    expect(memberPredicate(7, { ...member, GDPR: false }, false, false)).toBe(true);
    expect(memberPredicate(7, undefined as never)).toBe(false);
  });
});

describe('ownership formatters', () => {
  const visible = [
    { firstname: 'Ada', lastname: 'Lovelace', GDPR: true, status: 'Current', area: 'Solent' },
    { firstname: 'Grace', lastname: 'Hopper', GDPR: true, status: 'Current', area: 'Solent' },
    { firstname: 'Augusta', lastname: 'Lovelace', GDPR: true, status: 'Current', area: 'Solent' },
  ];

  test('joins and groups owners by surname', () => {
    expect(joinList(['Ada'], ', ', ' & ')).toBe('Ada');
    expect(joinList(['Ada', 'Grace'], ', ', ' & ')).toBe('Ada & Grace');
    expect(namelist(visible)).toBe('Ada & Augusta Lovelace & Grace Hopper');
    expect(namelist([])).toBe(' & ');
    expect(ownerList(undefined as never)).toBe('');
    expect(ownerList(visible)).toBe('Ada & Augusta Lovelace & Grace Hopper');
  });

  test('hides owners without consent and marks partial visibility', () => {
    expect(ownerAreaValueGetter(undefined as never)).toBe('');
    expect(ownerAreaValueGetter([{ ...visible[0], GDPR: false }])).toBe('*');
    expect(ownerAreaValueGetter(visible)).toBe('Solent');

    expect(ownerValueGetter(undefined as never)).toBe('');
    expect(ownerValueGetter([{ ...visible[0], GDPR: false }])).toBe('*');
    expect(ownerValueGetter(visible)).toBe('Ada & Augusta Lovelace & Grace Hopper');
    expect(ownerValueGetter([visible[0], { ...visible[1], status: 'Not Paid' }])).toBe('Ada Lovelace, ...');
  });
});

describe('deep equality helper', () => {
  test('compares primitives, functions, arrays, and nested objects', () => {
    expect(isEqual(1, 1)).toBe(true);
    expect(isEqual(1, 2)).toBe(false);
    expect(isEqual(Number.NaN, Number.NaN)).toBe(true);
    expect(isEqual(() => 1, () => 1)).toBe(true);
    expect(isEqual(() => 1, () => 2)).toBe(false);
    expect(isEqual([1, { value: 'x' }], [1, { value: 'x' }])).toBe(true);
    expect(isEqual([1], [1, 2])).toBe(false);
    expect(isEqual([1], [2])).toBe(false);
    expect(isEqual({ value: 1 }, { value: 2 })).toBe(false);
    expect(isEqual({ value: 1 }, { other: 1 })).toBe(false);
    expect(isEqual({ value: 1 }, { value: 1, extra: true })).toBe(false);
    expect(isEqual(new Date(0), new Date(0))).toBe(true);
    expect(isEqual(
      { toString: () => 'left' },
      { toString: () => 'right' },
    )).toBe(false);
    expect(isEqual([], {})).toBe(false);
  });
});

describe('role restricted content', () => {
  beforeEach(() => {
    authState.user = undefined;
    authState.isAuthenticated = false;
  });

  test('prompts unauthenticated users and renders allowed content', () => {
    const { rerender } = render(<RoleRestricted role="member"><span>Members only</span></RoleRestricted>);
    expect(screen.getByText('Please login')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Login' })).toBeInTheDocument();

    authState.user = { 'https://oga.org.uk/roles': ['member'] };
    authState.isAuthenticated = true;
    rerender(<RoleRestricted role="member"><span>Members only</span></RoleRestricted>);
    expect(screen.getByText('Members only')).toBeInTheDocument();
  });

  test('hides or explains content for users without the requested role', () => {
    authState.isAuthenticated = true;
    const { rerender } = render(<RoleRestricted role="member"><span>Secret</span></RoleRestricted>);
    expect(screen.queryByText('Secret')).not.toBeInTheDocument();

    rerender(<RoleRestricted role="member" hide={false}><span>Secret</span></RoleRestricted>);
    expect(screen.getByText(/either you are not a member/)).toBeInTheDocument();

    authState.user = { 'https://oga.org.uk/roles': ['guest', 'editor'] };
    rerender(<RoleRestricted role="member" hide={false}><span>Secret</span></RoleRestricted>);
    expect(screen.getByText('Your roles are: guest, editor.')).toBeInTheDocument();
  });
});

describe('boat register API helpers', () => {
  const response = (body: unknown, ok = true) => ({
    ok,
    json: vi.fn().mockResolvedValue(body),
  });

  test('builds register links and handles geolocation responses', async () => {
    expect(prefix({ origin: 'https://example.test', pathname: '/test/boats' })).toBe('https://example.test/boat_register/test_');
    expect(prefix({ origin: 'https://example.test', pathname: '/boats' })).toBe('https://example.test/boat_register/');
    expect(boatUrl(42, { origin: 'https://example.test', pathname: '/' })).toBe('https://example.test/boat_register/boat?oga_no=42');

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ member: true }))
      .mockResolvedValueOnce(response({ lat: 51 }))
      .mockResolvedValueOnce(response({ message: 'unavailable' }, false));
    vi.stubGlobal('fetch', fetchMock);
    await expect(getIsMember('a@example.com', 'token')).resolves.toEqual({ member: true });
    await expect(geolocate('Harbor')).resolves.toEqual({ lat: 51 });
    await expect(geolocate('Unknown')).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer token');
  });

  test('sends and retrieves scoped data with optional authorization', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ sent: true }))
      .mockResolvedValueOnce(response({ sent: true }))
      .mockResolvedValueOnce(response({ sent: true }))
      .mockResolvedValueOnce(response({ Items: [{ id: 1 }] }))
      .mockResolvedValueOnce(response({}, false))
      .mockResolvedValueOnce(response([{ id: 2 }]))
      .mockResolvedValueOnce(response([], false))
      .mockResolvedValueOnce(response({ username: 'oga' }));
    vi.stubGlobal('fetch', fetchMock);

    await postGeneralEnquiry('public', 'enquiry', { text: 'hello' });
    await postGeneralEnquiry('member', 'enquiry', {}, 'token');
    await postScopedData('member', 'record', {}, 'token');
    await expect(getScopedData('member', 'record', { page: '1' }, 'token')).resolves.toEqual([{ id: 1 }]);
    await expect(getScopedData('public', 'record')).resolves.toEqual([]);
    await expect(getFilterable()).resolves.toEqual([{ id: 2 }]);
    await expect(getFilterable()).resolves.toEqual([]);
    await expect(getUploadCredentials()).resolves.toEqual({ username: 'oga' });

    expect(fetchMock.mock.calls[0][1].headers).toEqual({ 'content-type': 'application/json' });
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer token');
    expect(fetchMock.mock.calls[2][1].method).toBe('POST');
  });

  test('queries Geonames and enriches boats with matching locations', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ lat: 51, lng: -1 }))
      .mockResolvedValueOnce(response([
        { oga_no: 1, home_port: 'Harbor' },
        { oga_no: 2, home_port: 'Lost' },
        { oga_no: 3 },
      ]))
      .mockResolvedValueOnce(response({ Items: [{ oga_no: 1, crewing: true }] }))
      .mockResolvedValueOnce(response({ lat: 51, lng: -1 }))
      .mockResolvedValueOnce(response({ message: 'not found' }));
    vi.stubGlobal('fetch', fetchMock);

    const url = await geolocateGeonames('Harbor');
    expect(url).toEqual({ lat: 51, lng: -1 });
    const boats = await boatsWithHomeLocation();
    expect(boats).toEqual([
      { oga_no: 1, home_port: 'Harbor', crewing: true, home_location: { lat: 51, lng: -1 } },
      { oga_no: 2, home_port: 'Lost' },
      { oga_no: 3 },
    ]);
  });
});
