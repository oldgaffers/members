// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: {
    user: undefined as Record<string, any> | undefined,
    getAccessTokenSilently: vi.fn().mockResolvedValue('token'),
  },
  members: { loading: false, data: { members: [] as any[] } },
  dropzone: { options: undefined as any },
  apollo: {
    data: undefined as any,
    loading: false,
    refetch: vi.fn(),
    mutate: vi.fn().mockResolvedValue({}),
  },
  getFilterable: vi.fn(),
  postPhotos: vi.fn(),
  getPrivateImage: vi.fn(),
  postGeneralEnquiry: vi.fn(),
  postScopedData: vi.fn(),
}));

vi.mock('@auth0/auth0-react', () => ({ useAuth0: () => mocks.auth }));
vi.mock('@apollo/client/react', () => ({
  useQuery: () => ({ loading: mocks.apollo.loading, data: mocks.apollo.data, refetch: mocks.apollo.refetch }),
  useMutation: () => [mocks.apollo.mutate],
}));
vi.mock('../src/Members', () => ({ useMembers: () => mocks.members }));
vi.mock('../src/lib/postphotos', () => ({
  getPrivateImage: mocks.getPrivateImage,
  postPhotos: mocks.postPhotos,
}));
vi.mock('../src/lib/boatregister-api.mts', () => ({
  getFilterable: mocks.getFilterable,
  postGeneralEnquiry: mocks.postGeneralEnquiry,
  postScopedData: mocks.postScopedData,
}));
vi.mock('../src/lib/members_boats.mts', () => ({ default: () => [{ name: 'Tern', oga_no: 42 }] }));
vi.mock('react-dropzone', () => ({
  useDropzone: (options: any) => {
    mocks.dropzone.options = options;
    return { getRootProps: () => ({}), getInputProps: () => ({ type: 'file' }) };
  },
}));
vi.mock('@ogauk/react-tiny-editor', () => ({
  ReactReallyTinyEditor: ({ html, onChange }: { html: string, onChange: (value: string) => void }) =>
    <textarea aria-label="Editor" value={html} onChange={(event) => onChange(event.target.value)} />,
}));
vi.mock('@mui/material', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@mui/material')>();
  return {
    ...actual,
    Autocomplete: ({ renderInput }: { renderInput: (params: any) => React.ReactNode }) =>
      <>{renderInput({})}</>,
    TextField: ({ label, name, value, defaultValue, onChange, placeholder }: any) =>
      <input
        aria-label={label}
        name={name}
        value={value ?? undefined}
        defaultValue={defaultValue}
        onChange={onChange}
        placeholder={placeholder}
      />,
  };
});
vi.mock('@mui/x-date-pickers/DatePicker', () => ({
  DatePicker: ({ label, onChange }: { label: string, onChange: (value: any) => void }) =>
    <>
      <button type="button" onClick={() => onChange({ toISOString: () => label === 'Start' ? '2027-06-01T00:00:00.000Z' : '2027-06-03T00:00:00.000Z' })}>Set {label}</button>
      <button type="button" onClick={() => onChange(null)}>Clear {label}</button>
    </>,
}));
vi.mock('../src/LocationPicker', () => ({
  default: ({ open, onCancel, onClose }: { open: boolean, onCancel: () => void, onClose: (places: any[]) => void }) =>
    open ? <div>
      <button type="button" onClick={onCancel}>Cancel map</button>
      <button type="button" onClick={() => onClose([{ lat: 1, lng: 2 }])}>One map place</button>
      <button type="button" onClick={() => onClose([{ lat: 1, lng: 2 }, { lat: 3, lng: 4 }])}>Two map places</button>
    </div> : null,
}));
vi.mock('../src/RoleRestricted', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('../src/LoginButton', () => ({ default: () => <div>Login button</div> }));
vi.mock('../src/Welcome', () => ({ default: () => <div>Welcome</div> }));
vi.mock('../src/AYearOfEvents', () => ({ default: () => <div>Events</div> }));
vi.mock('../src/VoyageCards', () => ({ VoyageCards: () => <div>Voyage cards</div> }));
vi.mock('../src/Disclaimer', () => ({ default: () => <div>Disclaimer</div> }));

import CrewCard from '../src/CrewCard';
import { CrewCards } from '../src/CrewCards';
import EditableCardImage from '../src/EditableCardImage';
import EventForm from '../src/EventForm';
import Photodrop from '../src/PhotoDrop';
import FindACruise from '../src/FindACruise';
import FindCrew, { createOrUpdateVoyage, processCrewInvitations } from '../src/FindCrew';
import Profile from '../src/Profile';

for (const fieldName of ['boat', 'eventTitle', 'skipper', 'type', 'visibility', 'distance']) {
  Object.defineProperty(HTMLFormElement.prototype, fieldName, {
    configurable: true,
    get() { return this.elements.namedItem(fieldName); },
  });
}

const member = {
  id: 12,
  firstname: 'Ada',
  lastname: 'Lovelace',
  email: 'ada@example.test',
  member: true,
  crewing: { published: true, text: 'Ready to sail', pictures: [] },
};

const voyage = {
  organiserGoldId: 12,
  organiserEmail: 'captain@example.test',
  title: 'Summer cruise',
  skipper: 'Captain',
  boat: { name: 'Tern', oga_no: 42 },
  type: 'round trip cruise',
  visibility: 'public',
  distance: '30',
  start: '2027-06-01',
  end: '2027-06-03',
  places: [],
  specifics: 'Details',
} as any;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  mocks.auth.user = undefined;
  mocks.auth.getAccessTokenSilently.mockReset().mockResolvedValue('token');
  mocks.members.loading = false;
  mocks.members.data = { members: [] };
  mocks.dropzone.options = undefined;
  mocks.apollo.loading = false;
  mocks.apollo.data = undefined;
  mocks.apollo.refetch.mockReset();
  mocks.apollo.mutate.mockReset().mockResolvedValue({});
  mocks.getFilterable.mockReset().mockResolvedValue([{ name: 'Tern', oga_no: 42 }]);
  mocks.postPhotos.mockReset().mockImplementation((...args: any[]) => {
    args[6]?.();
    return Promise.resolve([{ uuid: 'photo-id', contentType: 'image/jpeg' }]);
  });
  mocks.getPrivateImage.mockReset().mockResolvedValue('private-image.jpg');
  mocks.postGeneralEnquiry.mockReset().mockResolvedValue({});
  mocks.postScopedData.mockReset().mockResolvedValue({ ok: true });
});

beforeEach(() => {
  mocks.getFilterable.mockResolvedValue([{ name: 'Tern', oga_no: 42 }]);
  mocks.postPhotos.mockImplementation((...args: any[]) => {
    args[6]?.();
    return Promise.resolve([{ uuid: 'photo-id', contentType: 'image/jpeg' }]);
  });
  mocks.getPrivateImage.mockResolvedValue('private-image.jpg');
  mocks.apollo.mutate.mockResolvedValue({});
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => 'blob:preview'),
    revokeObjectURL: vi.fn(),
  });
});

describe('CrewCard', () => {
  test('edits text, saves or cancels, and updates invitation state', () => {
    const onChangeText = vi.fn();
    const onSaveInvited = vi.fn();
    render(<CrewCard
      name="Ada Lovelace"
      goldId={12}
      email="ada@example.test"
      profile={{ text: '<p>Original</p>', published: true, pictures: [] }}
      editEnabled
      inviteEnabled
      onChangeText={onChangeText}
      onSaveInvited={onSaveInvited}
    />);

    expect(screen.getByRole('textbox', { name: 'Editor' })).toHaveValue('<p>Original</p>');
    fireEvent.click(screen.getAllByRole('button')[0]);
    fireEvent.change(screen.getByRole('textbox', { name: 'Editor' }), { target: { value: '<p>Changed</p>' } });
    fireEvent.click(screen.getAllByRole('button')[0]);
    expect(onChangeText).toHaveBeenCalledWith('<p>Changed</p>');
    fireEvent.click(screen.getAllByRole('button')[1]);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Invite' }));
    expect(onSaveInvited).toHaveBeenCalledWith(true);
  });

  test('uses the default image deletion handler', () => {
    render(<CrewCard
      name="Ada"
      goldId={12}
      email=""
      profile={{ text: '', published: true, pictures: ['public.jpg'] }}
      editEnabled
    />);
    fireEvent.click(screen.getByLabelText('delete'));
  });
});

describe('CrewCards', () => {
  test('shows loading then maps members, guests, invitations, and callbacks', () => {
    mocks.members.loading = true;
    const onUpdateInvite = vi.fn();
    const { rerender } = render(<CrewCards onUpdateInvite={onUpdateInvite} />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();

    mocks.members.loading = false;
    mocks.members.data = { members: [member] };
    rerender(<CrewCards
      useTestData
      contactEnabled
      inviteEnabled
      invites={[member as any]}
      onUpdateInvite={onUpdateInvite}
    />);
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('James Turner')).toBeInTheDocument();
    const checks = screen.getAllByRole('checkbox');
    expect(checks[0]).toBeChecked();
    fireEvent.click(checks[0]);
    fireEvent.click(checks[1]);
    expect(onUpdateInvite).toHaveBeenNthCalledWith(1, member, false);
    expect(onUpdateInvite).toHaveBeenNthCalledWith(2, expect.objectContaining({ id: -1 }), true);
  });
});

describe('EditableCardImage', () => {
  test('handles avatar, web, upload, deletion, and public/private image errors', async () => {
    const onAddImage = vi.fn();
    const onDeleteImage = vi.fn();
    const onUseAvatar = vi.fn();
    const { rerender, unmount } = render(<EditableCardImage
      editEnabled
      id={12}
      name="Ada"
      email="ada@example.test"
      pictures={[]}
      onAddImage={onAddImage}
      onDeleteImage={onDeleteImage}
      onUseAvatar={onUseAvatar}
    />);
    fireEvent.click(screen.getByLabelText('My Login Picture'));
    expect(onUseAvatar).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByLabelText('From Web'));
    fireEvent.change(screen.getByPlaceholderText('type or paste a url'), { target: { value: 'https://example.test/a.jpg' } });
    fireEvent.click(screen.getByText('set'));
    expect(onAddImage).toHaveBeenCalledWith('https://example.test/a.jpg');

    vi.useFakeTimers();
    fireEvent.click(screen.getByLabelText('From This Device'));
    const file = new File(['image'], 'photo.jpg', { type: 'image/jpeg' });
    await act(async () => {
      mocks.dropzone.options.onDrop([file]);
      await Promise.resolve();
    });
    expect(mocks.postPhotos).toHaveBeenCalledWith(
      mocks.auth.getAccessTokenSilently, [file], '', 'ada@example.test', 12, undefined, expect.any(Function),
    );
    act(() => vi.advanceTimersByTime(2000));
    expect(onAddImage).toHaveBeenCalledWith('s3://boatregister-public/12/photo-id.jpeg');
    vi.useRealTimers();

    rerender(<EditableCardImage editEnabled id={12} name="Ada" email="" pictures={['https://example.test/public.jpg']} onDeleteImage={onDeleteImage} onUseAvatar={onUseAvatar} />);
    fireEvent.error(screen.getByRole('img'));
    expect((screen.getByRole('img') as HTMLImageElement).src).toContain('image+not+loading');
    fireEvent.click(screen.getByLabelText('delete'));
    expect(onDeleteImage).toHaveBeenCalledOnce();
    expect(onUseAvatar).toHaveBeenLastCalledWith(false);

    rerender(<EditableCardImage editEnabled id={12} name="Ada" email="" pictures={['https://boatregister-public/12/private.jpg']} />);
    await waitFor(() => expect(mocks.getPrivateImage).toHaveBeenCalled());
    fireEvent.error(screen.getByRole('img'));
    expect((screen.getByRole('img') as HTMLImageElement).src).toContain('image+not+loading');
    unmount();
  });

  test('clears a pending uploaded-image timeout on unmount and hides non-editable empty images', async () => {
    const onAddImage = vi.fn();
    const { unmount } = render(<EditableCardImage editEnabled id={7} name="Bo" email="" pictures={[]} onAddImage={onAddImage} />);
    vi.useFakeTimers();
    fireEvent.click(screen.getByLabelText('From This Device'));
    await act(async () => {
      mocks.dropzone.options.onDrop([new File(['x'], 'x.png', { type: 'image/png' })]);
      await Promise.resolve();
    });
    unmount();
    act(() => vi.advanceTimersByTime(2000));
    expect(onAddImage).not.toHaveBeenCalled();
    vi.useRealTimers();
    render(<EditableCardImage editEnabled={false} id={7} name="Bo" email="" pictures={[]} />);
  });
});

describe('PhotoDrop', () => {
  test('previews accepted files, revokes preview URLs, and varies helper text for batches', () => {
    const onDrop = vi.fn();
    const { rerender, unmount } = render(<Photodrop onDrop={onDrop} />);
    expect(onDrop).toHaveBeenCalledWith([]);
    expect(screen.getByText('Drag a picture in, or click to add a file')).toBeInTheDocument();
    const file = new File(['image'], 'crew.jpg', { type: 'image/jpeg' });
    act(() => mocks.dropzone.options.onDrop([file]));
    expect(onDrop).toHaveBeenLastCalledWith([file]);
    const thumbnail = document.querySelector('img')!;
    fireEvent.load(thumbnail);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');

    rerender(<Photodrop onDrop={onDrop} preview={false} maxFiles={3} />);
    expect(screen.getByText('Drag some pictures in, or click to add files')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  });
});

describe('EventForm', () => {
  test('handles date/map/invite form state and creates a populated voyage', async () => {
    mocks.members.data = { members: [member] };
    mocks.auth.user = {
      name: 'Ada Captain',
      email: 'captain@example.test',
      'https://oga.org.uk/id': 12,
    };
    const onCreate = vi.fn();
    render(<EventForm onCreate={onCreate} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Create an Entry/ })).toBeDisabled());
    fireEvent.click(screen.getByText('Clear Start'));
    fireEvent.click(screen.getByText('Clear End'));
    fireEvent.click(screen.getByText('Set Start'));
    fireEvent.click(screen.getByText('Set End'));
    fireEvent.click(screen.getByText('Choose on a Map'));
    fireEvent.click(screen.getByText('Two map places'));
    expect(screen.getByText("You've added 2 places to your voyage")).toBeInTheDocument();
    fireEvent.click(screen.getByText('Choose on a Map'));
    fireEvent.click(screen.getByText('One map place'));
    expect(screen.getByText("You've added one place to your voyage")).toBeInTheDocument();
    fireEvent.click(screen.getByText('Choose on a Map'));
    fireEvent.click(screen.getByText('Cancel map'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Editor' }), { target: { value: '<b>All aboard</b>' } });

    const inputs = screen.getAllByRole('textbox');
    const boatInput = inputs.find((input) => (input as HTMLInputElement).name === 'boat')!;
    const visibilityInput = inputs.find((input) => (input as HTMLInputElement).name === 'visibility')!;
    const typeInput = inputs.find((input) => (input as HTMLInputElement).name === 'type')!;
    fireEvent.change(boatInput, { target: { value: 'Tern (42)' } });
    fireEvent.change(visibilityInput, { target: { value: 'public' } });
    fireEvent.change(typeInput, { target: { value: 'round trip cruise' } });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Invite' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Invite' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Invite' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /over 18 years old/ }));
    fireEvent.click(screen.getByRole('button', { name: /Create an Entry/ }));
    expect(onCreate).toHaveBeenCalledOnce();
    const [created, invites] = onCreate.mock.calls[0];
    expect(created).toMatchObject({
      organiserGoldId: 12,
      organiserEmail: 'captain@example.test',
      boat: { name: 'Tern', oga_no: 42 },
      start: '2027-06-01',
      end: '2027-06-03',
      places: [{ lat: 1, lng: 2 }],
      specifics: '<b>All aboard</b>',
    });
    expect(invites).toEqual([member]);
  });
});

describe('FindACruise and FindCrew', () => {
  test('renders both introduction branches based on the member role', () => {
    const { rerender } = render(<FindACruise />);
    expect(screen.getByText(/current list of public voyages/)).toBeInTheDocument();
    mocks.auth.user = { 'https://oga.org.uk/roles': ['member'] };
    rerender(<FindACruise />);
    expect(screen.getByText(/current list of voyages/)).toBeInTheDocument();
    expect(screen.getByText(/Go to your member page/)).toBeInTheDocument();
  });

  test('sends invitations, creates public/private voyages, and routes the form callback', async () => {
    const organiser: any = { given_name: 'Ada', family_name: 'Lovelace', email: 'ada@example.test' };
    const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.postScopedData.mockResolvedValue({ ok: true });
    const sent = await processCrewInvitations(voyage, [member as any], organiser);
    expect(mocks.postGeneralEnquiry).toHaveBeenCalledWith('public', 'crew', expect.objectContaining({
      bcc: ['Ada Lovelace <ada@example.test>'],
      'reply-to': 'Ada Lovelace <ada@example.test>',
    }));
    expect(sent[0]).toMatchObject({ id: 12, invited: expect.any(String) });
    await createOrUpdateVoyage(voyage, mocks.auth.getAccessTokenSilently);
    await waitFor(() => expect(mocks.postScopedData).toHaveBeenCalledWith('public', 'voyage', voyage));
    await createOrUpdateVoyage({ ...voyage, visibility: 'members only' }, mocks.auth.getAccessTokenSilently);
    await waitFor(() => expect(mocks.postScopedData).toHaveBeenCalledWith('member', 'voyage', expect.anything(), 'token'));
    mocks.postScopedData.mockRejectedValueOnce(new Error('public failure'));
    await createOrUpdateVoyage(voyage, mocks.auth.getAccessTokenSilently);
    await waitFor(() => expect(consoleLog).toHaveBeenCalledWith('BAD', expect.any(Error)));
    mocks.postScopedData.mockResolvedValueOnce({ ok: false });
    await createOrUpdateVoyage({ ...voyage, visibility: 'members only' }, mocks.auth.getAccessTokenSilently);
    await waitFor(() => expect(mocks.postScopedData).toHaveBeenLastCalledWith('member', 'voyage', expect.anything(), 'token'));
    mocks.postScopedData.mockRejectedValueOnce(new Error('member failure'));
    await createOrUpdateVoyage({ ...voyage, visibility: 'members only' }, mocks.auth.getAccessTokenSilently);
    await waitFor(() => expect(consoleLog).toHaveBeenCalledWith('BAD', expect.any(Error)));
    consoleLog.mockRestore();

    mocks.auth.user = { ...organiser, 'https://oga.org.uk/id': 12 };
    mocks.members.data = { members: [member] };
    render(<FindCrew />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Create an Entry/ })).toBeInTheDocument());
    fireEvent.click(screen.getByText('Set Start'));
    fireEvent.click(screen.getByText('Set End'));
    fireEvent.click(screen.getByRole('checkbox', { name: /over 18 years old/ }));
    fireEvent.click(screen.getByRole('button', { name: /Create an Entry/ }));
    await waitFor(() => expect(mocks.postGeneralEnquiry).toHaveBeenCalledTimes(2));
  });
});

describe('Profile', () => {
  test('loads and saves profile edits, avatar choices, and publish state', async () => {
    mocks.auth.user = {
      picture: 'avatar.png',
      'https://oga.org.uk/id': 12,
    };
    mocks.apollo.data = {
      members: [{
        ...member,
        crewing: { published: false, text: 'Old profile' },
      }],
    };
    render(<Profile profileName="crewing" />);
    await waitFor(() => expect(screen.getByText('Ada Lovelace')).toBeInTheDocument());

    fireEvent.click(screen.getAllByRole('button')[0]);
    fireEvent.change(screen.getByRole('textbox', { name: 'Editor' }), { target: { value: 'New profile' } });
    fireEvent.click(screen.getAllByRole('button')[0]);
    await waitFor(() => expect(mocks.apollo.mutate).toHaveBeenCalled());

    fireEvent.click(screen.getByLabelText('My Login Picture'));
    await waitFor(() => expect(mocks.apollo.mutate).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByLabelText('delete'));
    await waitFor(() => expect(mocks.apollo.mutate).toHaveBeenCalledTimes(3));

    fireEvent.click(screen.getByLabelText('From Web'));
    fireEvent.change(screen.getByPlaceholderText('type or paste a url'), { target: { value: 'avatar.png' } });
    fireEvent.click(screen.getByText('set'));
    await waitFor(() => expect(mocks.apollo.mutate).toHaveBeenCalledTimes(4));
    fireEvent.click(screen.getByLabelText('delete'));
    await waitFor(() => expect(mocks.apollo.mutate).toHaveBeenCalledTimes(5));

    fireEvent.click(screen.getByRole('checkbox', { name: /over 18 years old/ }));
    fireEvent.click(screen.getByRole('switch', { name: 'Published' }));
    await waitFor(() => expect(mocks.apollo.mutate).toHaveBeenCalledTimes(6));
    expect(mocks.apollo.refetch).toHaveBeenCalled();
  });

  test('renders loading state and handles skipper profiles', () => {
    mocks.apollo.loading = true;
    const { rerender } = render(<Profile profileName="skipper" />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    mocks.apollo.loading = false;
    mocks.apollo.data = { members: [{ ...member, skipper: { text: 'Skipper', published: true, pictures: [] } }] };
    mocks.auth.user = { 'https://oga.org.uk/id': 12 };
    rerender(<Profile profileName="skipper" />);
    expect(screen.getByText('This is your skipper profile card')).toBeInTheDocument();
  });
});
