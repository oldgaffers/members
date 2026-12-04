// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

const state = vi.hoisted(() => ({
  auth: {
    user: undefined as Record<string, any> | undefined,
    isAuthenticated: false,
    getAccessTokenSilently: vi.fn(),
  },
  getScopedData: vi.fn(),
  s3Send: vi.fn(),
  getAWSCredentials: vi.fn(),
  getS3ClientFromCredentials: vi.fn(),
  getSignedUrl: vi.fn(),
  mapHandlers: undefined as any,
  fitBounds: vi.fn(),
  icon: vi.fn((options: unknown) => options),
  mermaidRender: vi.fn(),
}));

vi.mock('@auth0/auth0-react', () => ({
  useAuth0: () => state.auth,
}));

vi.mock('../src/lib/boatregister-api.mts', () => ({
  getScopedData: state.getScopedData,
  postGeneralEnquiry: vi.fn().mockResolvedValue({}),
}));

vi.mock('../src/lib/aws-utils.mts', () => ({
  getAWSCredentials: state.getAWSCredentials,
  getS3ClientFromCredentials: state.getS3ClientFromCredentials,
}));

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: state.getSignedUrl,
}));

vi.mock('mermaid', () => ({
  default: {
    initialize: vi.fn(),
    render: state.mermaidRender,
  },
}));

vi.mock('../src/RoleRestricted', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('../src/LoginButton', () => ({
  default: () => <button>Login</button>,
}));

vi.mock('../src/SkipperPopover', () => ({
  default: ({ onClose }: { onClose: () => void }) => <button onClick={onClose}>Close skipper</button>,
}));

vi.mock('../src/Disclaimer', () => ({
  default: () => <div>Disclaimer</div>,
}));

vi.mock('@googleworkspace/google-docs-hast', () => ({
  toHast: vi.fn(() => ({ type: 'root', children: [] })),
}));

vi.mock('hast-util-to-jsx-runtime', () => ({
  toJsxRuntime: vi.fn(() => 'Rendered document'),
}));

vi.mock('@apollo/client', () => ({
  ApolloClient: class ApolloClient {
    constructor(public options: unknown) {}
  },
  HttpLink: class HttpLink {
    constructor(public options: unknown) {}
  },
  InMemoryCache: class InMemoryCache {},
}));

vi.mock('@apollo/client/react', () => ({
  ApolloProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('react-leaflet/MapContainer', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('react-leaflet/TileLayer', () => ({
  TileLayer: () => null,
}));

vi.mock('react-leaflet/Marker', () => ({
  Marker: ({ children, eventHandlers }: { children?: React.ReactNode; eventHandlers?: { click?: () => void } }) => {
    eventHandlers?.click?.();
    return <>{children}</>;
  },
}));

vi.mock('react-leaflet/Popup', () => ({
  Popup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TileLayer: () => null,
  Marker: ({ children, eventHandlers }: { children?: React.ReactNode; eventHandlers?: { click?: () => void } }) => {
    eventHandlers?.click?.();
    return <>{children}</>;
  },
  Popup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useMapEvents: (handlers: unknown) => {
    state.mapHandlers = handlers;
    return { fitBounds: state.fitBounds, locate: vi.fn() };
  },
}));

vi.mock('@mui/material/Snackbar', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@mui/material/Snackbar')>();
  return {
    ...actual,
    default: ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => (
      <div>
        <button onClick={onClose}>Dismiss message</button>
        {children}
      </div>
    ),
  };
});

vi.mock('@mui/material/Grid', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

let AYearOfEvents: any;
let CustomMap: any;
let mapHelpers: any;
let GOLDProvider: any;
let PrivateFolder: any;
let PrivateDocument: any;
let getApiWeb: any;
let VoyageCard: any;
let voyageInvitationBody: any;
let VoyageCards: any;

const voyage = (overrides: Record<string, any> = {}) => ({
  organiserGoldId: 7,
  organiserEmail: 'organiser@example.test',
  title: 'Harbor Run',
  skipper: 'Ada',
  boat: { name: 'Spray', oga_no: 42 },
  type: 'Coastal',
  visibility: 'public',
  distance: '20',
  start: '2026-06-01',
  end: '2026-06-03',
  places: [],
  specifics: 'A pleasant trip',
  ...overrides,
});

beforeAll(async () => {
  Object.assign(window, {
    L: {
      icon: state.icon,
    },
  });
  AYearOfEvents = (await import('../src/AYearOfEvents')).default;
  const customMap = await import('../src/CustomMap');
  CustomMap = customMap.default;
  mapHelpers = customMap;
  GOLDProvider = (await import('../src/GOLDProvider')).default;
  PrivateFolder = (await import('../src/PrivateFolder')).default;
  const privateDocument = await import('../src/PrivateDocument');
  PrivateDocument = privateDocument.default;
  getApiWeb = privateDocument.getApiWeb;
  const voyageCard = await import('../src/VoyageCard');
  VoyageCard = voyageCard.default;
  voyageInvitationBody = voyageCard.voyageInvitationBody;
  VoyageCards = (await import('../src/VoyageCards')).VoyageCards;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  state.auth.user = undefined;
  state.auth.isAuthenticated = false;
  state.auth.getAccessTokenSilently.mockReset().mockResolvedValue('test-token');
  state.getScopedData.mockReset();
  state.s3Send.mockReset();
  state.getAWSCredentials.mockReset().mockResolvedValue({ identity: 'test' });
  state.getS3ClientFromCredentials.mockReset().mockReturnValue({ send: state.s3Send });
  state.getSignedUrl.mockReset().mockResolvedValue('https://files.example.test/document.pdf');
  state.mapHandlers = undefined;
  state.fitBounds.mockClear();
  state.icon.mockClear();
});

afterAll(() => {
  delete (window as any).onClickVoyage;
});

describe('year of events', () => {
  test('builds and renders voyage timeline, opens a voyage, and closes the dialog', async () => {
    const today = new Date().toISOString().slice(0, 10);
    state.getScopedData.mockImplementation(async (scope: string) => scope === 'public'
      ? [voyage({ start: today, end: today })]
      : [{ ...voyage({ start: today, end: today }), organiserGoldId: 7, member: 7 }]);
    state.mermaidRender.mockImplementation(async () => ({
      svg: '<svg></svg>',
      bindFunctions: () => (window as any).onClickVoyage('42', 'Harbor Run'),
    }));

    render(<AYearOfEvents />);

    await waitFor(() => expect(screen.getByText('Fancy this ?')).toBeInTheDocument());
    expect(state.mermaidRender).toHaveBeenCalledWith('voyages', expect.stringContaining('Harbor Run'));
    expect(screen.getAllByText(/Harbor Run on Spray/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText('Done'));
    await waitFor(() => expect(screen.getByText('Fancy this ?')).toBeInTheDocument());
  });
});

describe('custom map', () => {
  test('loads scoped locations and renders supplied and recent boat markers', async () => {
    state.getScopedData.mockResolvedValue([{
      oga_no: 9,
      name: 'Recent boat',
      visible: true,
      location: {
        latitude: 51,
        longitude: -1,
        timestamp: new Date().toISOString(),
        source: '',
      },
    }]);

    render(<CustomMap
      scope="public"
      height={400}
      center={[51, -1]}
      markers={[{ latitude: 52, longitude: 0, name: 'Harbor' }]}
    />);

    await waitFor(() => expect(state.getScopedData).toHaveBeenCalledWith('public', 'location'));
    mapHelpers.port();
    mapHelpers.gaffer('blue');
    const sampleBoat = {
      oga_no: 9,
      name: 'Recent boat',
      location: { latitude: 51, longitude: -1, timestamp: new Date().toISOString(), source: 'test' },
    };
    const marker = mapHelpers.BoatMarker({ boat: sampleBoat });
    marker.props.eventHandlers.click();
    mapHelpers.BoatMarkers({ entries: [{ ...sampleBoat, visible: true }] });
    expect(mapHelpers.port()).toBeTruthy();
    expect(mapHelpers.gaffer('blue')).toBeTruthy();
    expect(screen.getByText(/Recent boat/)).toBeInTheDocument();
  });
});

describe('GOLD provider', () => {
  test('creates an unauthenticated client and an authenticated client', async () => {
    const { rerender } = render(<GOLDProvider><span>Graph content</span></GOLDProvider>);
    await waitFor(() => expect(screen.getByText('Graph content')).toBeInTheDocument());

    state.auth.isAuthenticated = true;
    rerender(<GOLDProvider><span>Private graph content</span></GOLDProvider>);
    await waitFor(() => expect(screen.getByText('Private graph content')).toBeInTheDocument());
    expect(state.auth.getAccessTokenSilently).toHaveBeenCalled();
  });
});

describe('private folder', () => {
  test('loads a folder and signs a PDF link', async () => {
    state.s3Send.mockResolvedValue({
      Contents: [{ Key: 'minutes/Annual.pdf' }, { Key: 'minutes/notes.txt' }],
    });

    render(<PrivateFolder name="minutes" />);

    expect(await screen.findByRole('link', { name: 'Annual.pdf' })).toHaveAttribute(
      'href',
      'https://files.example.test/document.pdf',
    );
    expect(state.getAWSCredentials).toHaveBeenCalledWith('test-token');
    expect(state.getS3ClientFromCredentials).toHaveBeenCalled();
    expect(state.getSignedUrl).toHaveBeenCalled();
  });

  test('handles a missing folder name and an empty folder', async () => {
    const { unmount } = render(<PrivateFolder />);
    expect(screen.getByText('No folder specified')).toBeInTheDocument();
    unmount();

    state.s3Send.mockResolvedValue({ Contents: [{ Key: 'minutes/notes.txt' }] });
    render(<PrivateFolder name="minutes" />);
    expect(await screen.findByText('No files found')).toBeInTheDocument();
  });
});

describe('private document', () => {
  test('requests a document using its token and renders the result', async () => {
    const json = vi.fn().mockResolvedValue({ title: 'Annual report' });
    const fetchMock = vi.fn().mockResolvedValue({ json });
    vi.stubGlobal('fetch', fetchMock);
    render(<PrivateDocument name="annual-report" />);

    expect(await screen.findByText('Rendered document')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('doc_name=annual-report'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    );
    await expect(getApiWeb('minutes', 'access-token')).resolves.toEqual({ title: 'Annual report' });
  });
});

describe('voyage card', () => {
  test('collects interest details, sends an enquiry, and closes its popover and notice', async () => {
    state.auth.user = { name: '', email: '', 'https://oga.org.uk/member': 7 };
    const { postGeneralEnquiry } = await import('../src/lib/boatregister-api.mts');
    render(<VoyageCard voyage={voyage()} />);

    fireEvent.click(screen.getByText("I'm Interested"));
    fireEvent.change(screen.getByLabelText('Your Email'), { target: { value: 'crew@example.test' } });
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: 'Grace' } });
    fireEvent.click(screen.getByLabelText('I confirm I am over 18 years old'));
    fireEvent.click(screen.getByText('Yes'));
    await waitFor(() => expect(postGeneralEnquiry).toHaveBeenCalled());

    fireEvent.click(screen.getByTestId('InfoIcon'));
    fireEvent.click(screen.getByText('Close skipper'));
    await waitFor(
      () => expect(screen.queryByText("Thanks, we've let them know.")).not.toBeInTheDocument(),
      { timeout: 3000 },
    );

    fireEvent.click(screen.getByText("I'm Interested"));
    fireEvent.click(screen.getByText('No'));
  });

  test('formats invitation messages for the organiser as skipper and a separate skipper', () => {
    expect(voyageInvitationBody(voyage({ skipper: 'Ada' }), 'Ada', 'Grace')).toContain('I will be the skipper');
    expect(voyageInvitationBody(voyage({ skipper: 'Grace' }), 'Ada', 'Grace')).toContain('The skipper will be Grace.');
  });

  test('handles a failed enquiry from a logged-out viewer', async () => {
    const { postGeneralEnquiry } = await import('../src/lib/boatregister-api.mts');
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.mocked(postGeneralEnquiry).mockRejectedValueOnce(new Error('offline'));
    state.auth.user = undefined;

    render(<VoyageCard voyage={voyage()} />);
    fireEvent.click(screen.getByText("I'm Interested"));
    fireEvent.change(screen.getByLabelText('Your Email'), { target: { value: 'crew@example.test' } });
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: 'Grace' } });
    fireEvent.click(screen.getByLabelText('I confirm I am over 18 years old'));
    fireEvent.click(screen.getByText('Yes'));

    await waitFor(() => expect(log).toHaveBeenCalledWith('post', expect.any(Error)));
    log.mockRestore();
  });
});

describe('voyage cards list', () => {
  test('loads visible public and member voyages and sorts by start date', async () => {
    state.getScopedData.mockImplementation(async (scope: string) => scope === 'public'
      ? [voyage({ title: 'Later', start: '2026-07-01' }), voyage({ title: 'Earlier', start: '2026-05-01' })]
      : [{ ...voyage({ title: 'Hidden' }), visibility: 'hidden' }]);
    render(<VoyageCards />);
    await waitFor(() => expect(state.getScopedData).toHaveBeenCalledWith('member', 'voyage', undefined, 'test-token'));
    expect(screen.getByText(/Earlier/)).toBeInTheDocument();
    expect(screen.getByText(/Later/)).toBeInTheDocument();
    expect(screen.queryByText(/Hidden/)).not.toBeInTheDocument();
  });
});

describe('voyage map', () => {
  test('fits its bounds and adds a marker when the map is clicked', async () => {
    const { LatLng } = await import('leaflet');
    vi.doMock('react-leaflet', () => ({
      MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
      TileLayer: () => null,
      Marker: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
      Popup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
      useMapEvents: (handlers: unknown) => {
        state.mapHandlers = handlers;
        return { fitBounds: state.fitBounds, locate: vi.fn() };
      },
    }));
    const VoyageMap = (await import('../src/VoyageMap')).default;
    render(<VoyageMap places={[new LatLng(51, -1), new LatLng(52, 0)]} />);
    expect(state.mapHandlers).toBeDefined();
    expect(state.fitBounds).toHaveBeenCalled();

    act(() => (state.mapHandlers as any).click({ latlng: new LatLng(53, 1) }));
    expect(state.fitBounds).toHaveBeenCalledTimes(2);
  });
});
