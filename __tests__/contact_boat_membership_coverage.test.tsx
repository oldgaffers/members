// @vitest-environment jsdom
import React from 'react';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: {
    user: undefined as any,
    isAuthenticated: false,
    getAccessTokenSilently: vi.fn(),
  },
  api: {
    postGeneralEnquiry: vi.fn(),
    getFilterable: vi.fn(),
    getIsMember: vi.fn(),
    boatsWithHomeLocation: vi.fn(),
  },
  query: { result: {} as any },
}));

vi.mock('@auth0/auth0-react', () => ({ useAuth0: () => mocks.auth }));
vi.mock('../src/lib/boatregister-api.mts', () => mocks.api);
vi.mock('@apollo/client', () => ({
  gql: (query: string | TemplateStringsArray) => typeof query === 'string' ? query : query.join(''),
}));
vi.mock('@apollo/client/react', () => ({ useQuery: () => mocks.query.result }));
vi.mock('../src/BoatsAndOwners', () => ({ default: () => <div>boat owners</div> }));
vi.mock('../src/MembersAndBoats', () => ({ default: ({ members }: any) => <div>members:{members.length}</div> }));
vi.mock('@ogauk/react-tiny-editor', () => ({
  ReactReallyTinyEditor: ({ html, onChange }: any) => (
    <div>
      <textarea aria-label="editor" value={html} onChange={(event) => onChange(event.target.value)} />
    </div>
  ),
}));
vi.mock('@mui/icons-material/Send', () => ({ default: () => null }));
vi.mock('@mui/icons-material/Mail', () => ({ default: () => null }));

vi.mock('@mui/material', async () => {
  const ReactModule = await import('react');
  const wrap = (tag = 'div') => ({ children, ...props }: any) =>
    ReactModule.createElement(tag, props, children);
  const Button = ({ children, onClick, disabled }: any) => (
    <button type="button" disabled={disabled} onClick={onClick}>{children}</button>
  );
  const TextField = ({ label, value, onChange }: any) => (
    <input aria-label={label} value={value ?? ''} onChange={onChange} />
  );
  const Dialog = ({ children, open, onClose }: any) => open ? (
    <div>{children}{onClose && <button type="button" onClick={onClose}>close dialog</button>}</div>
  ) : null;
  const Autocomplete = ({ options = [], inputValue, onInputChange, onChange, renderInput }: any) => {
    const input = renderInput({});
    return (
      <div>
        {ReactModule.cloneElement(input, {
          value: inputValue ?? input.props.value ?? '',
          onChange: (event: any) => {
            input.props.onChange?.(event);
            onInputChange?.(event, event.target.value);
          },
        })}
        <button type="button" onClick={() => onChange?.(null, options[0] ?? null)}>select option</button>
      </div>
    );
  };
  const Snackbar = ({ children, onClose }: any) => (
    <div>{children}<button type="button" onClick={onClose}>close snackbar</button></div>
  );
  return {
    Alert: wrap(),
    Autocomplete,
    Box: wrap(),
    Button,
    CircularProgress: () => <div>loading</div>,
    Dialog,
    DialogActions: wrap(),
    DialogContent: wrap(),
    DialogContentText: wrap(),
    DialogTitle: wrap(),
    Snackbar,
    Stack: wrap(),
    TextField,
    Typography: wrap(),
  };
});

async function directMaterial() {
  const ReactModule = await import('react');
  const wrap = (tag = 'div') => ({ children, ...props }: any) =>
    ReactModule.createElement(tag, props, children);
  const Button = ({ children, onClick, disabled }: any) => (
    <button type="button" disabled={disabled} onClick={onClick}>{children}</button>
  );
  const Dialog = ({ children, open, onClose }: any) => open ? (
    <div>{children}{onClose && <button type="button" onClick={onClose}>close dialog</button>}</div>
  ) : null;
  const TextField = ({ label, value, onChange }: any) => (
    <input aria-label={label} value={value ?? ''} onChange={onChange} />
  );
  return { wrap, Button, TextField, Dialog };
}
vi.mock('@mui/material/Button', async () => ({ default: (await directMaterial()).Button }));
vi.mock('@mui/material/Snackbar', async () => {
  const ReactModule = await import('react');
  return { default: ({ children, onClose }: any) => (
    <div>{children}<button type="button" onClick={onClose}>close snackbar</button></div>
  ) };
});
vi.mock('@mui/material/TextField', async () => ({ default: (await directMaterial()).TextField }));
vi.mock('@mui/material/Dialog', async () => ({ default: (await directMaterial()).Dialog }));
vi.mock('@mui/material/DialogTitle', async () => ({ default: (await directMaterial()).wrap() }));
vi.mock('@mui/material/DialogActions', async () => ({ default: (await directMaterial()).wrap() }));
vi.mock('@mui/material/DialogContent', async () => ({ default: (await directMaterial()).wrap() }));
vi.mock('@mui/material/DialogContentText', async () => ({ default: (await directMaterial()).wrap() }));
vi.mock('@mui/material/ScopedCssBaseline', async () => ({ default: (await directMaterial()).wrap() }));
vi.mock('@mui/material/Stack', async () => ({ default: (await directMaterial()).wrap() }));
vi.mock('@mui/material/Box', async () => ({ default: (await directMaterial()).wrap() }));
vi.mock('@mui/material/Typography', async () => ({ default: (await directMaterial()).wrap() }));
vi.mock('@mui/material/Autocomplete', async () => ({
  default: (await import('@mui/material')).Autocomplete,
}));
vi.mock('@mui/x-date-pickers', async () => ({
  DatePicker: ({ onChange, label }: any) => (
    <button type="button" onClick={() => onChange({ year: () => 2020 })}>{label}</button>
  ),
  LocalizationProvider: ({ children }: any) => <>{children}</>,
}));
vi.mock('@mui/x-date-pickers/AdapterDayjs', () => ({ AdapterDayjs: () => null }));

import Associate, { ContactDialog as AssociateDialog } from '../src/Associate';
import Contact, { ContactDialog, ContactHelper } from '../src/Contact';
import ContactTheMembershipSecretary from '../src/ContactTheMembershipSecretary';
import ChooseABoat, { useGetFilterable } from '../src/ChooseABoat';
import BoatList, { useGetMembersBoats } from '../src/BoatList';
import CheckMembership from '../src/CheckMembership';
import MembersByMembership from '../src/MembersByMembership';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mocks.auth.user = undefined;
  mocks.auth.isAuthenticated = false;
  mocks.auth.getAccessTokenSilently.mockResolvedValue('token');
  mocks.api.postGeneralEnquiry.mockResolvedValue({});
  mocks.api.getFilterable.mockResolvedValue([]);
  mocks.api.getIsMember.mockResolvedValue({});
  mocks.api.boatsWithHomeLocation.mockResolvedValue([]);
  mocks.query.result = {};
});

describe('associate/contact flows', () => {
  test('sends and cancels the associate request, including the dialog callbacks', async () => {
    const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.auth.user = { email: 'member@example.test', name: 'Member', sub: 'auth0|1' };
    const { rerender } = render(<Associate />);
    fireEvent.click(screen.getByText('Please associate my login with my membership'));
    fireEvent.click(screen.getByText('Cancel'));
    rerender(<Associate />);
    fireEvent.click(screen.getByText('Please associate my login with my membership'));
    fireEvent.click(screen.getByText('close dialog'));
    fireEvent.click(screen.getByText('Please associate my login with my membership'));
    fireEvent.click(screen.getByText('Send'));
    await waitFor(() => expect(mocks.api.postGeneralEnquiry).toHaveBeenCalled());
    fireEvent.click(screen.getByText('close snackbar'));
    mocks.api.postGeneralEnquiry.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByText('Please associate my login with my membership'));
    fireEvent.click(screen.getByText('Send'));
    await waitFor(() => expect(consoleLog).toHaveBeenCalledWith('post', expect.any(Error)));

    const onCancel = vi.fn();
    const onSend = vi.fn();
    render(<AssociateDialog open title="Association" onCancel={onCancel} onSend={onSend} />);
    fireEvent.click(screen.getAllByText('Cancel').at(-1)!);
    fireEvent.click(screen.getAllByText('Send').at(-1)!);
    expect(onCancel).toHaveBeenCalled();
    expect(onSend).toHaveBeenCalled();
    fireEvent.click(screen.getAllByText('close dialog').at(-1)!);
    consoleLog.mockRestore();
  });

  test('edits contact details, sends, closes the snackbar, and toggles the contact dialog', async () => {
    const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.auth.user = { email: 'member@example.test', name: 'Member' };
    render(<Contact memberGoldId={7} />);
    fireEvent.click(screen.getByRole('button', { name: 'Contact' }));
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'new@example.test' } });
    fireEvent.change(screen.getByLabelText('About your enquiry'), { target: { value: 'Hello' } });
    fireEvent.click(screen.getByText('Send'));
    await waitFor(() => expect(mocks.api.postGeneralEnquiry).toHaveBeenCalled());
    fireEvent.click(screen.getByText('close snackbar'));
    fireEvent.click(screen.getByRole('button', { name: 'Contact' }));
    fireEvent.click(screen.getAllByText('close dialog').at(-1)!);

    const send = vi.fn();
    const cancel = vi.fn();
    render(<ContactDialog
      open title="Test" topic="contact" user={undefined} memberGoldId={3} onSend={send} onCancel={cancel}
    />);
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'valid@example.test' } });
    fireEvent.click(screen.getByText('Cancel'));
    fireEvent.click(screen.getByText('Send'));
    expect(send).toHaveBeenCalledWith({ type: 'contact', text: '', email: 'valid@example.test', member: 3 });
    expect(cancel).toHaveBeenCalled();

    const close = vi.fn();
    render(<ContactHelper memberGoldId={9} open onClose={close} />);
    fireEvent.click(screen.getAllByText('Send').at(-1)!);
    await waitFor(() => expect(close).toHaveBeenCalled());
    fireEvent.click(screen.getAllByText('close snackbar').at(-1)!);

    mocks.api.postGeneralEnquiry.mockRejectedValueOnce(new Error('offline'));
    const failedClose = vi.fn();
    render(<ContactHelper memberGoldId={10} open onClose={failedClose} />);
    fireEvent.click(screen.getAllByText('Send').at(-1)!);
    await waitFor(() => expect(consoleLog).toHaveBeenCalledWith('contact form post', expect.any(Error)));
    consoleLog.mockRestore();
  });
});

test('membership secretary editor supports changes, cancel, and submit', () => {
  const onCancel = vi.fn();
  const onSubmit = vi.fn();
  const { rerender } = render(<ContactTheMembershipSecretary data="<p>Initial</p>" open={false} onCancel={onCancel} onSubmit={onSubmit} />);
  rerender(<ContactTheMembershipSecretary data="<p>Initial</p>" open onCancel={onCancel} onSubmit={onSubmit} />);
  fireEvent.change(screen.getByLabelText('editor'), { target: { value: '<p>Updated</p>' } });
  fireEvent.click(screen.getByText('Cancel'));
  fireEvent.click(screen.getByText('Submit'));
  expect(onCancel).toHaveBeenCalled();
  expect(onSubmit).toHaveBeenCalledWith('<p>Updated</p>');
});

test('filterable boats load and the claim form submits selected boat and year', async () => {
  const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
  const filterable = [{ oga_no: 1, name: 'Existing', area: '', home_port: '', owners: [], ownerships: [] },
    { oga_no: 2, name: 'New boat', area: '', home_port: '', owners: [], ownerships: [] }];
  mocks.api.getFilterable.mockResolvedValue(filterable);
  const HookHarness = () => <div>{useGetFilterable()?.length ?? 'loading'}</div>;
  render(<HookHarness />);
  await waitFor(() => expect(screen.getByText('2')).toBeInTheDocument());
  mocks.api.getFilterable.mockRejectedValueOnce(new Error('offline'));
  cleanup();
  render(<HookHarness />);
  await waitFor(() => expect(consoleLog).toHaveBeenCalledWith(expect.any(Error)));
  cleanup();
  mocks.api.getFilterable.mockResolvedValue(filterable);
  mocks.auth.isAuthenticated = true;
  render(<ChooseABoat
    member={{ id: 5, member: 55, firstname: 'A', lastname: 'Sailor', email: 'a@example.test' }}
    boats={[filterable[0]]}
    onClick={vi.fn()}
  />);
  await waitFor(() => expect(screen.getByLabelText('Boat')).toBeInTheDocument());
  fireEvent.change(screen.getByLabelText('Boat'), { target: { value: 'New boat (2)' } });
  fireEvent.click(screen.getByText('Year you acquired her'));
  fireEvent.click(screen.getByText('Claim this boat'));
  await waitFor(() => expect(mocks.api.postGeneralEnquiry).toHaveBeenCalledWith(
    'public', 'claim', expect.objectContaining({ subject: 'claim boat New boat (2)' }), 'token',
  ));

  mocks.api.postGeneralEnquiry.mockRejectedValueOnce(new Error('offline'));
  cleanup();
  mocks.api.getFilterable.mockResolvedValue(filterable);
  render(<ChooseABoat
    member={{ id: 5, member: 55, firstname: 'A', lastname: 'Sailor', email: 'a@example.test' }}
    boats={[]}
    onClick={vi.fn()}
  />);
  await waitFor(() => expect(screen.getByLabelText('Boat')).toBeInTheDocument());
  fireEvent.change(screen.getByLabelText('Boat'), { target: { value: 'New boat (2)' } });
  fireEvent.click(screen.getByText('Year you acquired her'));
  fireEvent.click(screen.getByText('Claim this boat'));
  await waitFor(() => expect(consoleLog).toHaveBeenCalledWith('post', expect.any(Error)));

  mocks.api.getFilterable.mockRejectedValueOnce(new Error('offline'));
  cleanup();
  render(<ChooseABoat
    member={{ id: 5, member: 55, firstname: 'A', lastname: 'Sailor', email: 'a@example.test' }}
    boats={[]}
    onClick={vi.fn()}
  />);
  await waitFor(() => expect(consoleLog).toHaveBeenCalledWith(expect.any(Error)));
  consoleLog.mockRestore();
});

describe('boat list and membership views', () => {
  test('covers loading, errors, empty data, and loaded list selection', async () => {
    const places = [{ name: 'Harbor' }];
    mocks.query.result = { loading: true };
    const { rerender } = render(<BoatList places={places} />);
    expect(screen.getByText('loading')).toBeInTheDocument();

    mocks.query.result = { error: 'query failed' };
    rerender(<BoatList places={places} />);
    expect(screen.getByText(/query failed/)).toBeInTheDocument();

    mocks.query.result = {};
    rerender(<BoatList places={places} />);
    expect(screen.getByText(/Our apologies/)).toBeInTheDocument();

    const members = [{ id: 1, firstname: 'A', lastname: 'Member', GDPR: true }];
    mocks.query.result = { data: { members } };
    mocks.api.boatsWithHomeLocation.mockResolvedValue([
      { oga_no: 4, name: 'Boat', area: '', home_port: 'Harbor', owners: [1], ownerships: [] },
    ]);
    rerender(<BoatList places={places} />);
    await waitFor(() => expect(screen.getByText('boat owners')).toBeInTheDocument());
    fireEvent.click(screen.getByText('select option'));
    expect(mocks.api.boatsWithHomeLocation).toHaveBeenCalled();
  });

  test('the home-location hook stops for loading/errors and handles rejected fetches', async () => {
    const HookHarness = ({ result }: any) => <div>{JSON.stringify(useGetMembersBoats(result))}</div>;
    const { rerender } = render(<HookHarness result={{ loading: true }} />);
    rerender(<HookHarness result={{ error: new Error('skip') }} />);
    mocks.api.boatsWithHomeLocation.mockRejectedValueOnce(new Error('offline'));
    rerender(<HookHarness result={{}} />);
    await waitFor(() => expect(mocks.api.boatsWithHomeLocation).toHaveBeenCalled());
  });

  test('shows all-consented, all-private, and mixed membership entries', () => {
    const boats: any[] = [];
    const yes = [{ id: 1, firstname: 'A', lastname: 'B', GDPR: true }];
    const no = [{ id: 2, firstname: 'C', lastname: 'D', GDPR: false }];
    const { rerender } = render(<MembersByMembership members={yes} boats={boats} />);
    expect(screen.getByText(/online member list are:/)).toBeInTheDocument();
    rerender(<MembersByMembership members={no} boats={boats} />);
    expect(screen.getByText(/online member list would be:/)).toBeInTheDocument();
    rerender(<MembersByMembership members={[...yes, ...no]} boats={boats} />);
    expect(screen.getAllByText(/members:/)).toHaveLength(2);
  });
});

test('membership lookup displays waiting, found, and not-found messages', async () => {
  mocks.auth.user = {};
  const { rerender, unmount } = render(<CheckMembership />);
  expect(screen.getByText('Please wait while we check')).toBeInTheDocument();

  mocks.auth.user = { email: 'found@example.test' };
  mocks.api.getIsMember.mockResolvedValueOnce({ email: 'found@example.test' });
  rerender(<CheckMembership />);
  await waitFor(() => expect(screen.getByText(/Good news!/)).toBeInTheDocument());

  unmount();
  mocks.auth.user = { email: 'missing@example.test' };
  mocks.api.getIsMember.mockResolvedValueOnce({});
  render(<CheckMembership />);
  await waitFor(() => expect(screen.getByText(/couldn't find a membership record/)).toBeInTheDocument());
});
