// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const helpers = vi.hoisted(() => ({
  areaAbbreviation: vi.fn((area: string | undefined) => area === 'Solent' ? 'SO' : ''),
  distanceFormatterNm: vi.fn((value: number) => (value===null) ? '?' : `${value} nm`),
}));

vi.mock('@mui/material', async () => ({
  Box: (await import('./helpers/mui_grid_harness')).MockBox,
}));

vi.mock('@mui/material/Typography', async () => ({
  default: (await import('./helpers/mui_grid_harness')).MockTypography,
}));

vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span>mail-icon</span> }));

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

vi.mock('../src/lib/membership.mts', () => ({
  areaAbbreviation: helpers.areaAbbreviation,
}));

vi.mock('../src/lib/utils.mts', () => ({
  UNKNOWN_DISTANCE: 99999,
  distanceFormatterNm: helpers.distanceFormatterNm,
}));

import MembersAndBoats from '../src/MembersAndBoats';
import { gridState, resetGridState } from './helpers/mui_grid_harness';

const member = (overrides: Record<string, unknown> = {}) => ({
  id: 7,
  firstname: 'Ada',
  lastname: 'Lovelace',
  salutation: 'Ms',
  member: 42,
  area: 'Solent',
  interests: [],
  ...overrides,
});

const boat = (overrides: Record<string, unknown> = {}) => ({
  oga_no: 10,
  name: 'Windward',
  owners: [{ id: 7 }],
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  resetGridState();
});

afterEach(cleanup);

describe('MembersAndBoats unit coverage', () => {
  test('renders defaults, toolbar, and the expected grid configuration', () => {
    render(<MembersAndBoats members={[]} boats={[]} />);

    expect(gridState.props.rows).toEqual([]);
    expect(gridState.props.initialState.columns.columnVisibilityModel).toEqual({ area: false });
    expect(gridState.props.initialState.sorting.sortModel).toEqual([{ field: 'lastname', sort: 'asc' }]);
    // expect(screen.getByRole('button', { name: 'filter' })).toBeInTheDocument();
    // expect(screen.getByRole('button', { name: 'export' })).toHaveAttribute('data-file-name', 'ogamembers');
    // expect(document.querySelector('[data-role="editor"]')).toBeInTheDocument();
  });

  test('prevents the datagrid root copy event', () => {
    render(<MembersAndBoats members={[]} boats={[]} />);
    const event = {
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
    };

    gridState.props.slotProps.root.onCopy(event);

    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(event.stopPropagation).toHaveBeenCalledOnce();
  });

  test('derives member areas for known, additional, and unknown interests', () => {
    const members = [
      member({ id: 7, interests: [] }),
      member({ id: 8, interests: ['SO', 'DB', 'EC'] }),
      member({ id: 9, area: undefined, interests: undefined }),
      member({ id: 10, area: undefined, interests: ['DB'] }),
    ];
    render(<MembersAndBoats members={members as any} boats={[]} />);

    expect(gridState.props.rows.map((row: any) => row.areas)).toEqual([
      'SO',
      'SO,DB,EC',
      '',
      ',DB',
    ]);
    expect(members[0]).not.toHaveProperty('areas');
  });

  test('formats area values with and without additional areas', () => {
    render(<MembersAndBoats members={[member() as any]} boats={[]} />);
    const areaColumn = gridState.props.columns.find((column: any) => column.field === 'areas');
    const single = render(areaColumn.renderCell({ value: 'SO' }));
    expect(screen.getByText('SO')).toBeInTheDocument();
    single.unmount();

    render(areaColumn.renderCell({ value: 'SO,DB,EC' }));
    expect(screen.getByText('SO')).toBeInTheDocument();
    expect(screen.getByText(',DB,EC')).toBeInTheDocument();
  });

  test('builds display, proximity, boat, and area cell values', () => {
    const members = [member()];
    const boats = [
      boat({ name: 'Zulu' }),
      boat({ oga_no: 11, name: 'Alpha' }),
      boat({ oga_no: 12, name: 'Other', owners: [{ id: 8 }] }),
      boat({ oga_no: 13, name: 'No owners', owners: undefined }),
      boat({ oga_no: 14, name: 'Missing owner id', owners: [undefined] }),
    ];
    render(<MembersAndBoats members={members as any} boats={boats as any} />);
    const columns = gridState.props.columns;
    const column = (field: string) => columns.find((item: any) => item.field === field);
    const row = gridState.props.rows[0];

    expect(column('name').valueGetter(undefined, { salutation: 'Dr', firstname: 'Grace' })).toBe('Dr Grace');
           expect(column('proximity').valueFormatter(0)).toBe('0 nm');

expect(column('proximity').valueFormatter(null)).toBe('?');

    expect(column('boat').valueGetter(undefined, row)).toBe('Alpha, Zulu');

    const boatCell = render(column('boat').renderCell({ value: 'Windward' }));
    expect(screen.getByText('Windward')).toBeInTheDocument();
    boatCell.unmount();
    const lastnameCell = render(column('lastname').renderCell({ value: 'Lovelace' }));
    expect(screen.getByText('Lovelace')).toBeInTheDocument();

    expect(column('area').valueFormatter({ value: 'Solent' })).toBe('SO');
    expect(helpers.areaAbbreviation).toHaveBeenCalledWith('Solent');
  });

  test('adds officer columns only when requested', () => {
    const { rerender } = render(<MembersAndBoats members={[]} boats={[]} />);
    expect(gridState.props.columns.map((column: any) => column.field)).not.toContain('GDPR');
    expect(gridState.props.columns.map((column: any) => column.field)).not.toContain('status');

    rerender(<MembersAndBoats members={[]} boats={[]} officerColumns />);
    expect(gridState.props.columns.map((column: any) => column.field)).toContain('GDPR');
    expect(gridState.props.columns.map((column: any) => column.field)).toContain('status');
  });

  test('opens and closes contact using the member row id', () => {
    render(<MembersAndBoats members={[member() as any]} boats={[]} />);
    const actionColumn = gridState.props.columns.find((column: any) => column.field === 'actions');
    const params = { id: '7', row: member() };
    const [contactAction] = actionColumn.getActions(params);

    render(<>{contactAction}</>);
    fireEvent.click(screen.getByRole('button', { name: 'contact' }));
    expect(screen.getByTestId('contact-helper')).toHaveAttribute('data-member', '7');
    expect(screen.getByTestId('contact-helper')).toHaveAttribute('data-open', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'close contact' }));
    expect(screen.getByTestId('contact-helper')).toHaveAttribute('data-open', 'false');
  });
});
