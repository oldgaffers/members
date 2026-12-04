// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const updateState = vi.hoisted(() => ({
  auth: {
    user: undefined as Record<string, any> | undefined,
    getAccessTokenSilently: vi.fn<() => Promise<string>>(),
  },
  query: {
    loading: false,
    data: undefined as any,
  },
  filterable: undefined as any[] | undefined,
  postGeneralEnquiry: vi.fn(),
  postScopedData: vi.fn(),
  utils: {
    emailIndication: vi.fn((user: any) => `Email: ${user.email}`),
    infoOrEmpty: vi.fn((field: string, value: string) => `${field}: ${value || 'empty'}`),
    membershipType: vi.fn((user: any) => `Membership: ${user.type}`),
  },
}));

vi.mock('@mui/system', () => {
  return {
    Stack: ({
      children,
      paddingLeft: _paddingLeft,
      spacing: _spacing,
      width: _width,
      ...props
    }: any) => <div {...props}>{children}</div>,
  };
});

vi.mock('@mui/material/Grid', () => {
  return {
    default: ({ children, container: _container, size: _size, ...props }: any) => (
      <div {...props}>{children}</div>
    ),
  };
});

vi.mock('@mui/material', async () => {
  const React = await import('react');
  const Checkbox = ({ checked, disabled, onChange }: any) => (
    <input
      type="checkbox"
      checked={!!checked}
      disabled={disabled}
      onChange={(event) => onChange?.(event, event.target.checked)}
    />
  );
  const FormControlLabel = ({ control, label }: any) => <label>{control}{label}</label>;
  const Tabs = ({ children, onChange }: any) => (
    <div>
      {React.Children.map(children, (child: any, index) => (
        <button type="button" onClick={(event) => onChange(event, index)}>{child.props.label}</button>
      ))}
    </div>
  );
  const Snackbar = ({ children, open, onClose }: any) => (
    <div>{open ? <>{children}<button type="button" onClick={onClose}>dismiss snackbar</button></> : null}</div>
  );
  return {
    Alert: ({ children }: any) => <div role="alert">{children}</div>,
    Box: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    Button: ({ children, endIcon: _endIcon, ...props }: any) => <button {...props}>{children}</button>,
    CircularProgress: () => <div role="status">loading</div>,
    Checkbox,
    FormControlLabel,
    FormGroup: ({ children }: any) => <div>{children}</div>,
    FormLabel: ({ children }: any) => <div>{children}</div>,
    MenuItem: ({ children, value }: any) => <option value={value}>{children}</option>,
    Select: ({ children, value, onChange }: any) => (
      <select value={value ?? ''} onChange={(event) => onChange(event, { props: { value: event.target.value } })}>
        {children}
      </select>
    ),
    Snackbar,
    Stack: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    Tab: ({ label }: any) => <span>{label}</span>,
    Tabs,
    Typography: ({ children }: any) => <span>{children}</span>,
  };
});

vi.mock('@mui/icons-material/Edit', () => ({ default: () => <span>edit-icon</span> }));

vi.mock('@auth0/auth0-react', () => ({
  useAuth0: () => updateState.auth,
}));

vi.mock('@apollo/client', () => ({
  gql: (query: string) => query,
}));

vi.mock('@apollo/client/react', () => ({
  useQuery: () => updateState.query,
}));

vi.mock('../src/lib/utils.mts', () => ({
  emailIndication: updateState.utils.emailIndication,
  infoOrEmpty: updateState.utils.infoOrEmpty,
  membershipType: updateState.utils.membershipType,
}));

vi.mock('../src/lib/boatregister-api.mts', () => ({
  postGeneralEnquiry: updateState.postGeneralEnquiry,
  postScopedData: updateState.postScopedData,
}));

vi.mock('../src/ChooseABoat', () => ({
  useGetFilterable: () => updateState.filterable,
}));

vi.mock('../src/RoleRestricted', () => ({
  default: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('../src/MembersByMembership', () => ({
  default: ({ members, boats }: any) => (
    <div data-testid="members-by-membership" data-members={members.length} data-boats={boats.length} />
  ),
}));

vi.mock('../src/BoatsByMembership', () => ({
  default: ({ boats, onChange }: any) => (
    <div data-testid="boats-by-membership">
      {boats.map((boat: any) => (
        <button
          type="button"
          key={boat.oga_no}
          onClick={() => onChange({ oga_no: boat.oga_no }, 'crewing', true)}
        >
          toggle-{boat.oga_no}
        </button>
      ))}
    </div>
  ),
}));

vi.mock('../src/MemberStatus', () => ({
  default: ({ firstname, memberNo }: any) => <div>{firstname}-{memberNo}</div>,
}));

vi.mock('../src/ContactTheMembershipSecretary', () => ({
  default: ({ data, onSubmit, onCancel, open }: any) => (
    <div data-testid="secretary" data-open={String(open)} data-data={data}>
      <button type="button" onClick={() => onSubmit('Please update my details')}>submit secretary message</button>
      <button type="button" onClick={onCancel}>cancel secretary message</button>
    </div>
  ),
}));

vi.mock('../src/Profile', () => ({
  default: ({ profileName }: any) => <div>{profileName} profile</div>,
}));

vi.mock('../src/LoginButton', () => ({
  default: () => <button type="button">Login</button>,
}));

vi.mock('../src/Welcome', () => ({
  default: () => <div>Welcome page</div>,
}));

import Interests, { unfunded } from '../src/MemberDetails';
import UpdateMyDetails, { MyDetails, toHtml } from '../src/UpdateMyDetails';

const member = (overrides: Record<string, unknown> = {}) => ({
  id: 7,
  member: 42,
  firstname: 'Ada',
  lastname: 'Lovelace',
  salutation: 'Ms',
  address: ['1 Main Street', '  '],
  town: 'London',
  postcode: 'SW1A 1AA',
  country: 'UK',
  telephone: '020 1234 5678',
  mobile: '',
  email: 'ada@example.test',
  area: 'Solent',
  interests: ['SO'],
  smallboats: false,
  younger_member: false,
  primary: true,
  status: 'Current',
  type: 'Single',
  payment: 'standing order',
  GDPR: true,
  ...overrides,
});

const ownedBoat = (overrides: Record<string, unknown> = {}) => ({
  oga_no: 31,
  name: 'Windward',
  owners: [7],
  crewing: false,
  ...overrides,
});

function configureUpdateDetails(options: {
  user?: Record<string, any> | undefined;
  query?: any;
  filterable?: any[] | undefined;
} = {}) {
  const user = Object.prototype.hasOwnProperty.call(options, 'user')
    ? options.user
    : { 'https://oga.org.uk/id': 7, 'https://oga.org.uk/member': 42 };
  const query = Object.prototype.hasOwnProperty.call(options, 'query')
    ? options.query
    : { loading: false, data: { members: [member()] } };
  const filterable = Object.prototype.hasOwnProperty.call(options, 'filterable')
    ? options.filterable
    : [ownedBoat()];
  updateState.auth.user = user;
  updateState.auth.getAccessTokenSilently.mockResolvedValue('access-token');
  updateState.query.loading = query.loading;
  updateState.query.data = query.data;
  updateState.filterable = filterable;
  updateState.postGeneralEnquiry.mockResolvedValue({ ok: true });
  updateState.postScopedData.mockResolvedValue({ ok: true });
}

beforeEach(() => {
  vi.clearAllMocks();
  configureUpdateDetails();
});

afterEach(() => {
  cleanup();
});

describe('MemberDetails pure unit tests', () => {
  test('renders membership, address, contact, and membership information', () => {
    const onChange = vi.fn();
    render(<Interests user={member() as any} members={[member() as any]} onChange={onChange} />);

    expect(screen.queryByText(/You have been a member since/)).not.toBeInTheDocument();
    expect(screen.getByText((_text, element) =>
      element?.tagName === 'SPAN' && element.textContent?.includes("We don't have a record of when you joined.") === true,
    )).toBeInTheDocument();
    expect(screen.queryByText(/you will not receive further issues of Gaffers Log/)).not.toBeInTheDocument();
    expect(screen.getByText('1 Main Street,')).toBeInTheDocument();
    expect(screen.queryByText('  ,')).not.toBeInTheDocument();
    expect(screen.getByText('London,')).toBeInTheDocument();
    expect(screen.getByText('landline: 020 1234 5678')).toBeInTheDocument();
    expect(screen.getByText('mobile number: empty')).toBeInTheDocument();
    expect(screen.getByText('Membership: Single')).toBeInTheDocument();
    expect(screen.getByText(/The unfunded areas are currently/)).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('renders member since and Gaffers Log primary and fallback messages', () => {
    const primary = member({ start: '2001', primary: true });
    const { rerender } = render(<Interests user={primary as any} members={[primary as any]} onChange={vi.fn()} />);
    expect(screen.getByText(/You have been a member since 2001/)).toBeInTheDocument();
    expect(screen.getByText(/You are the 'primary' member/)).toBeInTheDocument();

    const secondary = member({ primary: false });
    rerender(<Interests user={secondary as any} members={[member({ firstname: 'Grace', primary: true }) as any]} onChange={vi.fn()} />);
    expect(screen.getByText(/Gaffers Log will be sent to Grace Lovelace/)).toBeInTheDocument();

    rerender(<Interests user={secondary as any} members={[]} onChange={vi.fn()} />);
    expect(screen.getByText(/Gaffers Log will be sent to none of the members/)).toBeInTheDocument();

    rerender(<Interests user={member({ status: 'Not Renewing' }) as any} members={[]} onChange={vi.fn()} />);
    expect(screen.getByText(/you will not receive further issues of Gaffers Log/)).toBeInTheDocument();
  });

  test('changes interests, primary area, and member preference checkboxes', () => {
    const onChange = vi.fn();
    const user = member({ interests: ['SO'], area: 'Solent' });
    const { rerender } = render(<Interests user={user as any} members={[user as any]} onChange={onChange} />);

    const smallBoats = screen.getByLabelText('Small boats');
    fireEvent.click(smallBoats);
    expect(onChange).toHaveBeenLastCalledWith({ ...user, smallboats: true });
    onChange.mockClear();

    fireEvent.click(screen.getByLabelText('Younger Members'));
    expect(onChange).toHaveBeenLastCalledWith({ ...user, younger_member: true });
    onChange.mockClear();

    fireEvent.change(screen.getByDisplayValue('Solent'), { target: { value: 'Dublin Bay' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...user, area: 'Dublin Bay' });
    onChange.mockClear();

    const solent = screen.getByLabelText('Solent');
    expect(solent).toBeChecked();
    expect(solent).toBeDisabled();
    const dublinBay = screen.getByLabelText('Dublin Bay');
    expect(dublinBay).not.toBeChecked();
    fireEvent.click(dublinBay);
    expect(onChange).toHaveBeenLastCalledWith({ ...user, interests: ['SO', 'DB'] });

    onChange.mockClear();
    const memberWithDublin = { ...user, interests: ['SO', 'DB'] };
    rerender(<Interests user={memberWithDublin as any} members={[user as any]} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Dublin Bay'));
    expect(onChange).toHaveBeenLastCalledWith({ ...user, interests: ['SO'] });
  });

  test('formats one and multiple unfunded area names', () => {
    expect(unfunded([{ label: 'Overseas', value: 'OS', funded: false }])).toBe('Overseas');
    expect(unfunded([
      { label: 'Europe', value: 'EU', funded: false },
      { label: 'Americas', value: 'AM', funded: false },
      { label: 'Solent', value: 'SO', funded: true },
      { label: 'Rest of World', value: 'RW', funded: false },
    ])).toBe('Europe, Americas and Rest of World');
  });
});

describe('UpdateMyDetails pure unit tests', () => {
  test('renders welcome and login when the account has no membership claim', () => {
    updateState.auth.user = {};
    render(<UpdateMyDetails />);
    expect(screen.getByText('Welcome page')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Login' })).toBeInTheDocument();
  });

  test('shows loading for pending, missing, and unavailable membership data', () => {
    configureUpdateDetails({ query: { loading: true, data: undefined } });
    const { rerender } = render(<UpdateMyDetails />);
    expect(screen.getByRole('status')).toBeInTheDocument();

    configureUpdateDetails({ query: { loading: false, data: undefined } });
    rerender(<UpdateMyDetails />);
    expect(screen.getByRole('status')).toBeInTheDocument();

    configureUpdateDetails({ filterable: undefined });
    rerender(<UpdateMyDetails />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  test('handles unauthenticated and unmatched membership records', () => {
    configureUpdateDetails({ user: undefined });
    const { rerender } = render(<MyDetails />);
    expect(screen.getByText('please log in')).toBeInTheDocument();

    configureUpdateDetails({ user: { 'https://oga.org.uk/id': 99, 'https://oga.org.uk/member': 42 } });
    rerender(<MyDetails />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  test('renders tabs, membership details, boats, and profile panels', async () => {
    configureUpdateDetails({
      query: { loading: false, data: { members: [member(), member({ id: 8, firstname: 'Grace', primary: false })] } },
      filterable: [
        ownedBoat(),
        ownedBoat({ oga_no: 32, owners: [8] }),
        ownedBoat({ oga_no: 33, owners: undefined }),
      ],
    });
    render(<UpdateMyDetails />);

    expect(screen.getByText((_content, element) =>
      element?.tagName === 'SPAN' && element.textContent?.includes('Hi Ada, your membership number is 42.') === true,
    )).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Contact the Membership Secretary' })).toBeInTheDocument();
    expect(screen.getByTestId('secretary')).toHaveAttribute('data-open', 'false');
    fireEvent.click(screen.getByLabelText('Small boats'));

    fireEvent.click(screen.getByRole('button', { name: 'About Your Membership' }));
    expect(screen.getByText('Ada-42')).toBeInTheDocument();
    expect(screen.getByTestId('members-by-membership')).toHaveAttribute('data-members', '2');
    expect(screen.getByTestId('members-by-membership')).toHaveAttribute('data-boats', '1');

    fireEvent.click(screen.getByRole('button', { name: 'Your Boats' }));
    expect(screen.getByTestId('boats-by-membership')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'toggle-31' }));
    await act(async () => { await Promise.resolve(); });
    expect(updateState.postScopedData).toHaveBeenCalledWith(
      'public', 'crewing', { oga_no: 31, crewing: true }, 'access-token',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Skipper Profile' }));
    expect(screen.getByText('skipper profile')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Crewing Profile' }));
    expect(screen.getByText('crewing profile')).toBeInTheDocument();
  });

  test('sends and cancels membership secretary requests and closes the success notice', async () => {
    render(<UpdateMyDetails />);
    await waitFor(() => expect(updateState.auth.getAccessTokenSilently).toHaveBeenCalled());
    await act(async () => { await Promise.resolve(); });

    fireEvent.click(screen.getByRole('button', { name: 'Contact the Membership Secretary' }));
    expect(screen.getByTestId('secretary')).toHaveAttribute('data-open', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'submit secretary message' }));
    await act(async () => { await Promise.resolve(); });

    expect(updateState.postGeneralEnquiry).toHaveBeenCalledWith('member', 'profile', {
      firstname: 'Ada',
      lastname: 'Lovelace',
      id: 7,
      text: 'Please update my details',
    }, 'access-token');
    expect(screen.getByRole('alert')).toHaveTextContent("Thanks, we'll get back to you.");

    fireEvent.click(screen.getByRole('button', { name: 'dismiss snackbar' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Contact the Membership Secretary' }));
    fireEvent.click(screen.getByRole('button', { name: 'cancel secretary message' }));
    expect(screen.getByTestId('secretary')).toHaveAttribute('data-open', 'false');
  });

  test('logs membership secretary request failures', async () => {
    updateState.postGeneralEnquiry.mockRejectedValueOnce(new Error('offline'));
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    render(<UpdateMyDetails />);
    await waitFor(() => expect(updateState.auth.getAccessTokenSilently).toHaveBeenCalled());
    await act(async () => { await Promise.resolve(); });

    fireEvent.click(screen.getByRole('button', { name: 'submit secretary message' }));
    await waitFor(() => expect(log).toHaveBeenCalledWith(
      'contact form post',
      expect.objectContaining({ message: 'offline' }),
    ));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    log.mockRestore();
  });

  test('logs unsuccessful boat changes and updates boats after successful saves', async () => {
    configureUpdateDetails({
      filterable: [
        ownedBoat({ oga_no: 32 }),
        ownedBoat({ oga_no: 31 }),
      ],
    });
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    render(<UpdateMyDetails />);
    fireEvent.click(screen.getByRole('button', { name: 'Your Boats' }));
    fireEvent.click(screen.getByRole('button', { name: 'toggle-32' }));
    await act(async () => { await Promise.resolve(); });
    expect(updateState.postScopedData).toHaveBeenCalled();

    updateState.postScopedData.mockResolvedValueOnce({ ok: false });
    fireEvent.click(screen.getByRole('button', { name: 'toggle-31' }));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  test('formats secretary messages for empty, raw string, and member details', () => {
    expect(toHtml(undefined)).toBe('');
    expect(toHtml('Raw message')).toBe('Raw message');

    const html = toHtml(member({ interests: [], GDPR: false, smallboats: false, younger_member: false }) as any);
    expect(html).toContain('Additional Areas: None');
    expect(toHtml(member({ interests: undefined, address: undefined }) as any))
      .toContain('Additional Areas: None');
    expect(html).toContain('Yearbook permission: No');
    expect(html).toContain('Small Boats: No');
    expect(html).toContain('Younger Members: No');

    expect(toHtml(member({ interests: ['SO', 'DB'], GDPR: true, smallboats: true, younger_member: true }) as any))
      .toContain('Additional Areas: SO, DB');
  });
});
