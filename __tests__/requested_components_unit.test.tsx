// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: {
    getAccessTokenSilently: vi.fn(),
    user: undefined as Record<string, unknown> | undefined,
  },
  queryResult: { loading: false, data: { members: [] as any[] } },
  membershipResult: { data: { members: [] as any[] } },
  mapHandlers: {} as Record<string, (event: any) => void>,
  locate: vi.fn(),
  getFilterable: vi.fn(),
  getScopedData: vi.fn(),
  postGeneralEnquiry: vi.fn(),
  lookup: vi.fn(),
}));

vi.mock('@auth0/auth0-react', () => ({ useAuth0: () => mocks.auth }));
vi.mock('@apollo/client/react', () => ({ useQuery: () => mocks.queryResult }));
vi.mock('@apollo/client', () => ({ gql: (query: unknown) => query }));
vi.mock('node-postcodes.io', () => ({ default: { lookup: mocks.lookup } }));
vi.mock('../src/lib/boatregister-api.mts', () => ({
  getFilterable: mocks.getFilterable,
  getScopedData: mocks.getScopedData,
  postGeneralEnquiry: mocks.postGeneralEnquiry,
  boatUrl: (id: number) => `/boats/${id}`,
}));
vi.mock('../src/lib/ownership.mts', () => ({
  ownerList: () => 'Boat owners',
  ownerValueGetter: () => 'Visible owners',
}));
vi.mock('../src/lib/membership.mts', () => ({
  default: () => true,
  useGetMembership: () => mocks.membershipResult,
}));
vi.mock('../src/lib/members_boats.mts', () => ({ default: () => [] }));
vi.mock('../src/lib/links.mts', () => ({
  browseTheRegisterLink: '/register',
  openStreetMapCopyrightLink: '/copyright',
}));
vi.mock('../src/ChooseABoat', () => ({
  default: ({ onClick }: { onClick: () => void }) => <button onClick={onClick}>Choose a boat</button>,
}));
vi.mock('../src/LoginButton', () => ({ default: () => <div>Login</div> }));
vi.mock('../src/Welcome', () => ({ default: () => <div>Welcome</div> }));
vi.mock('../src/RoleRestricted', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('../src/MembersAndBoats', () => ({
  default: ({ members, officerColumns }: { members: any[]; officerColumns: boolean }) => (
    <div>Member list: {members.length}, officer: {String(officerColumns)}</div>
  ),
}));
vi.mock('../src/VoyageMap', () => ({ defaultIcon: {} }));
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Marker: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Popup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TileLayer: () => <div />,
  useMapEvents: (handlers: Record<string, (event: any) => void>) => {
    mocks.mapHandlers = handlers;
    return { locate: mocks.locate };
  },
}));
vi.mock('@react-pdf/renderer', () => ({
  Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  View: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Document: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  StyleSheet: { create: (styles: unknown) => styles },
}));

import BoatsByMembership from '../src/BoatsByMembership';
import Members, { MembersList, useMembers } from '../src/Members';
import { DownLoadLink, MembersListDoc } from '../src/MembersPDF';
import UpdateConsent from '../src/UpdateConsent';
import { ResourceGroups } from '../src/ResourceGroups';
import SkipperPopover from '../src/SkipperPopover';
import LocationPicker from '../src/LocationPicker';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

beforeEach(() => {
  mocks.auth.getAccessTokenSilently.mockReset().mockResolvedValue('token');
  mocks.auth.user = {
    'https://oga.org.uk/id': 1,
    'https://oga.org.uk/member': 100,
    'https://oga.org.uk/roles': ['officer'],
  };
  mocks.queryResult = { loading: false, data: { members: [{ id: 2, firstname: 'Other', lastname: 'Owner' }] } };
  mocks.membershipResult = {
    data: { members: [{ id: 1, postcode: 'AB1', firstname: 'A', lastname: 'Member' }] },
  };
  mocks.getFilterable.mockReset().mockResolvedValue([]);
  mocks.getScopedData.mockReset().mockResolvedValue([{ hire: true, crewing: false }]);
  mocks.postGeneralEnquiry.mockReset().mockResolvedValue({});
  mocks.lookup.mockReset().mockResolvedValue({ result: [{ result: { latitude: 51, longitude: -1 } }] });
  mocks.locate.mockReset();
  mocks.mapHandlers = {};
});

test('renders membership boats, resolves owners, updates switches, and closes the notice', async () => {
  const onChange = vi.fn();
  const member = { id: 1, firstname: 'A', lastname: 'Member', GDPR: true } as any;
  const boat = { oga_no: 42, name: 'Ada', owners: [1, 2, 3] } as any;
  render(<BoatsByMembership boats={[boat]} member={member} onChange={onChange} />);

  expect(await screen.findByText('Ada')).toBeInTheDocument();
  const switches = screen.getAllByRole('switch');
  fireEvent.click(switches[0]);
  fireEvent.click(switches[1]);
  expect(onChange).toHaveBeenNthCalledWith(1, expect.objectContaining({ oga_no: 42 }), 'hire', false);
  expect(onChange).toHaveBeenNthCalledWith(2, expect.objectContaining({ oga_no: 42 }), 'crewing', true);
  fireEvent.click(screen.getByText('Choose a boat'));
  expect(screen.getByText(/forwarded your message/)).toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
});

function MembersHookHarness({ location }: { location?: { latitude: number; longitude: number } }) {
  const result = useMembers(false, false, false, location);
  return <div>{result.loading ? 'Loading members' : `Members: ${result.data?.members.length}`}</div>;
}

test('loads member lists with and without a location and exercises the officer filters', async () => {
  const matchingMember = {
    id: 1, member: 100, firstname: 'Ada', lastname: 'Lovelace', status: 'Current',
    GDPR: true, crewing: { published: true }, postcode: 'AB1',
  };
  mocks.queryResult = { loading: false, data: { members: [matchingMember] } };
  const { rerender } = render(<MembersHookHarness />);
  expect(await screen.findByText('Members: 1')).toBeInTheDocument();
  rerender(<MembersHookHarness location={{ latitude: 51, longitude: -1 }} />);
  expect(screen.getByText('Members: 1')).toBeInTheDocument();
  cleanup();

  render(<Members />);
  expect(await screen.findByText('Member list: 1, officer: true')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('switch', { name: 'Exclude not paid' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Exclude no Consent' }));
  await waitFor(() => expect(mocks.lookup).toHaveBeenCalledWith(['AB1']));
});

test('renders and paginates member PDF rows and download labels', () => {
  const members = Array.from({ length: 21 }, (_, index) => ({
    id: index + 1,
    lastname: `Surname ${String(index).padStart(2, '0')}`,
    firstname: 'Member',
    salutation: 'Mx',
    member: index + 1,
    telephone: '123',
    town: 'Harbor',
    area: 'Solent',
  })) as any[];
  const boats = [{ name: 'Z boat', owners: [{ id: 1 }] }, { name: 'A boat', owners: [{ id: 1 }] }] as any[];
  render(<MembersListDoc members={members} boats={boats} />);
  expect(screen.getAllByText('Name')).toHaveLength(2);
  expect(screen.getByText('A boat, Z boat')).toBeInTheDocument();
  expect(DownLoadLink({ loading: true })).toBe('Loading document...');
  expect(DownLoadLink({ loading: false })).toBe('Download now!');
});

test('submits and cancels consent requests for both consent states', async () => {
  const member = { id: 1, member: 100, firstname: 'Ada', lastname: 'Lovelace', GDPR: false } as any;
  const { rerender } = render(<UpdateConsent member={member} />);
  const giveConsent = screen.getByText('Give Consent');
  fireEvent.click(giveConsent);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  fireEvent.click(giveConsent);
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(mocks.postGeneralEnquiry).toHaveBeenCalledOnce());
  expect(screen.getByText(/we'll get back to you/)).toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });

  mocks.postGeneralEnquiry.mockRejectedValueOnce(new Error('offline'));
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  rerender(<UpdateConsent member={{ ...member, GDPR: true }} />);
  fireEvent.click(screen.getAllByText('Withdraw Consent')[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(log).toHaveBeenCalled());
});

test('selects resource groups and notifies the caller', async () => {
  const onChange = vi.fn();
  const { rerender } = render(<ResourceGroups items={[]} onChange={onChange} />);
  rerender(<ResourceGroups items={[{ id: 'one', name: 'One' }, { id: 'two', name: 'Two' }]} onChange={onChange} />);
  await waitFor(() => expect(onChange).toHaveBeenCalledWith({ selected: { id: 'one', name: 'One' } }));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'two' } });
  expect(onChange).toHaveBeenLastCalledWith({ selected: { id: 'two', name: 'Two' } });
});

test('shows loading and skipper profile/fallback text', () => {
  const voyage = { organiserGoldId: 7, skipper: 'Ada Lovelace' } as any;
  mocks.queryResult = { loading: true, data: undefined } as any;
  const { rerender } = render(<SkipperPopover voyage={voyage} open onClose={vi.fn()} anchorEl={undefined} />);
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
  mocks.queryResult = {
    loading: false,
    data: { members: [{ firstname: 'Ada', lastname: 'Lovelace', skipper: { text: 'Sailing notes', published: true } }] },
  };
  rerender(<SkipperPopover voyage={voyage} open onClose={vi.fn()} anchorEl={undefined} />);
  expect(screen.getByText('Sailing notes')).toBeInTheDocument();
  rerender(<SkipperPopover voyage={{ ...voyage, skipper: 'Someone else' }} open onClose={vi.fn()} anchorEl={undefined} />);
  expect(screen.getByText("We don't have any details about Someone else")).toBeInTheDocument();
});

test('adds and removes map markers and handles picker actions', async () => {
  const onClose = vi.fn();
  const onCancel = vi.fn();
  render(<LocationPicker open data={[]} onClose={onClose} onCancel={onCancel} />);
  const firstPosition = { lat: 51, lng: -1, equals: () => false };
  mocks.mapHandlers.click({ latlng: firstPosition });
  expect(mocks.locate).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.getByText('Remove marker')).toBeInTheDocument());
  mocks.mapHandlers.locationfound({ latitude: 51 });
  fireEvent.click(screen.getByText('Remove marker'));
  const secondPosition = { lat: 52, lng: -2, equals: (other: any) => other === secondPosition };
  mocks.mapHandlers.click({ latlng: secondPosition });
  fireEvent.click(screen.getByText('Remove marker'));
  mocks.mapHandlers.click({ latlng: firstPosition });
  expect(mocks.locate).toHaveBeenCalledTimes(3);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onCancel).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledOnce();
});
