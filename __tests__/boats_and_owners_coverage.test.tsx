// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const helpers = vi.hoisted(() => ({
  ownerValueGetter: vi.fn((row: any) => row?.owners?.[0]?.lastname || ''),
  areaAbbreviation: vi.fn((area: string | undefined) => area === 'Solent' ? 'SO' : ''),
  distanceInNM: vi.fn((_from: unknown, _to: unknown) => 321),
  distanceFormatterNm: vi.fn((value: number) => value ? `${value} nm` : '?'),
  boatUrl: vi.fn((ogaNo: number) => `https://register.test/boat/${ogaNo}`),
}));

vi.mock('@mui/material', async () => ({
  Box: (await import('./helpers/mui_grid_harness')).MockBox,
}));

vi.mock('@mui/material/Typography', async () => ({
  default: (await import('./helpers/mui_grid_harness')).MockTypography,
}));

vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span>mail-icon</span> }));
vi.mock('@mui/icons-material/ReadMore', () => ({ default: () => <span>more-icon</span> }));

vi.mock('@mui/x-data-grid', async () => import('./helpers/mui_grid_harness'));

vi.mock('../src/RoleRestricted', () => ({
  default: ({ children, role }: any) => <div data-role={role}>{children}</div>,
}));

vi.mock('../src/Contact', () => ({
  ContactHelper: (props: any) => (
    <div>
      <span
        data-testid="contact-helper"
        data-member={props.memberGoldId}
        data-open={String(props.open)}
      />
      <button type="button" onClick={props.onClose}>close contact</button>
    </div>
  ),
}));

vi.mock('../src/lib/boatregister-api.mts', () => ({
  boatUrl: helpers.boatUrl,
}));

vi.mock('../src/lib/ownership.mts', () => ({
  ownerValueGetter: helpers.ownerValueGetter,
}));

vi.mock('../src/lib/membership.mts', () => ({
  areaAbbreviation: helpers.areaAbbreviation,
}));

vi.mock('../src/lib/utils.mts', () => ({
  distanceInNM: helpers.distanceInNM,
  distanceFormatterNm: helpers.distanceFormatterNm,
}));

import BoatsAndOwners, {
  CustomToolbar,
  CustomNoRowsOverlay,
  renderBoat,
  gotoboatregister,
  columns,
} from '../src/BoatsAndOwners';
import { gridState, resetGridState } from './helpers/mui_grid_harness';

const boat = (overrides: Record<string, unknown> = {}) => ({
  oga_no: 42,
  name: 'Windward',
  owners: [{ lastname: 'Lovelace', area: 'Solent' }],
  home_port: 'Cowes',
  generic_type: 'Yacht',
  updated_at: '2026-01-01',
  ownerships: [],
  area: '',
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  resetGridState();
  vi.stubGlobal('open', vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('BoatsAndOwners pure helpers', () => {
  test('renders the boat name and formats no-row and toolbar states', () => {
    render(<>{renderBoat({ value: 'Ada' } as any)}</>);
    expect(screen.getByText('Ada')).toBeInTheDocument();

    const toolbar = render(<CustomToolbar />);
    expect(screen.getByRole('button', { name: 'filter' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'export' })).toHaveAttribute('data-file-name', 'ogaboats');
    toolbar.unmount();

    render(<CustomNoRowsOverlay />);
    expect(screen.getByText('Please Wait')).toBeInTheDocument();
  });

  test('builds base columns and proximity, hire, crew, and action variants', () => {
    const proximity = { lat: 51, lng: -1 };
    const onContact = vi.fn();
    const withProximity = columns(true, true, true, proximity, onContact);

    expect(withProximity.map((column) => column.field)).toEqual([
      'name', 'oga_no', 'owners', 'home_port', 'generic_type', 'updated_at',
      'home_location', 'area', 'hire', 'crewing', 'actions',
    ]);

    const proximityColumn = withProximity.find((column) => column.field === 'home_location')!;
    expect(proximityColumn.valueGetter!({ lat: 50, lng: 0 } as any)).toBe(321);
    expect(proximityColumn.valueFormatter!(321 as any, {} as any, {} as any, {} as any)).toBe('321 nm');

    expect(columns(false, false, false, undefined, onContact).at(-1)?.headerName).toBe('More');
    const contactActions = withProximity.at(-1)!.getActions!({ row: boat() } as any);
    expect(contactActions).toHaveLength(2);
  });

  test('opens the boat register and invokes contact actions', () => {
    const registerParams = { row: boat({ oga_no: 99 }) } as any;
    gotoboatregister(registerParams);
    expect(helpers.boatUrl).toHaveBeenCalledWith(99, { origin: '', pathname: '' });
    expect(window.open).toHaveBeenCalledWith('https://register.test/boat/99', '_blank');

    const onContact = vi.fn();
    const baseActions = columns(false, false, true, undefined, onContact).at(-1)!;
    const actions = baseActions.getActions!({ row: boat(), id: 42 } as any);
    render(<>{actions}</>);
    fireEvent.click(screen.getByRole('button', { name: 'more' }));
    expect(onContact).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'contact' }));
    expect(onContact).toHaveBeenCalledOnce();

    const moreActions = columns(false, false, false, undefined, onContact).at(-1)!;
    const more = moreActions.getActions!({ row: boat(), id: 42 } as any);
    expect(more).toHaveLength(1);
    render(<>{more}</>);
    fireEvent.click(screen.getAllByRole('button', { name: 'more' }).at(-1)!);
    expect(onContact).toHaveBeenCalledWith({ row: boat(), id: 42 });
  });
});

describe('BoatsAndOwners component', () => {
  test('renders with default boats and no proximity', () => {
    render(<BoatsAndOwners boats={[]} />);
    expect(gridState.props.rows).toEqual([]);
    expect(gridState.props.getRowId({ oga_no: 42 })).toBe(42);
    expect(gridState.props.initialState.sorting.sortModel).toEqual([{ field: 'name', sort: 'asc' }]);
    expect(screen.getByText('Please Wait')).toBeInTheDocument();
  });

  test('mutates boat areas and passes proximity and base configuration', () => {
    const boats = [boat(), boat({ oga_no: 43, owners: [{ lastname: 'Hopper', area: 'Unknown' }] })];
    render(<BoatsAndOwners boats={boats} proximityTo={{ lat: 51.5, lng: -0.5 }} />);

    expect(boats[0].area).toBe('SO');
    expect(boats[1].area).toBe('');
    expect(gridState.props.columns.map((column: any) => column.field)).toContain('home_location');
  });

  test('handles view-only, portal, editable, and mode-model cell interactions', () => {
    render(<BoatsAndOwners boats={[boat()]} />);

    gridState.props.onCellClick(
      { id: 42, field: 'hire', isEditable: false },
      { currentTarget: { contains: vi.fn(() => true) }, target: {} },
    );
    gridState.props.onCellClick(
      { id: 42, field: 'hire', isEditable: true },
      { currentTarget: { contains: vi.fn(() => false) }, target: {} },
    );
    gridState.props.onCellClick(
      { id: 42, field: 'hire', isEditable: true },
      { currentTarget: { contains: vi.fn(() => true) }, target: {} },
    );
    gridState.props.onCellClick(
      { id: 42, field: 'crewing', isEditable: true },
      { currentTarget: { contains: vi.fn(() => true) }, target: {} },
    );

    gridState.props.onCellModesModelChange({
      42: { hire: { mode: 'view' } },
    });
    expect(gridState.props.cellModesModel).toBeDefined();
  });

  test('opens and closes the contact helper from a row action', () => {
    render(<BoatsAndOwners boats={[boat()]} />);
    const actionsColumn = gridState.props.columns.find((column: any) => column.field === 'actions');
    const actions = actionsColumn.getActions({ id: 42, row: boat() });
    render(<>{actions}</>);
    fireEvent.click(screen.getByRole('button', { name: 'contact' }));

    expect(screen.getByTestId('contact-helper')).toHaveAttribute('data-member', '42');
    expect(screen.getByTestId('contact-helper')).toHaveAttribute('data-open', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'close contact' }));
    expect(screen.getByTestId('contact-helper')).toHaveAttribute('data-open', 'false');
  });
});
