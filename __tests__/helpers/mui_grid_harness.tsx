import React from 'react';

export const gridState: { props: any } = { props: undefined };

export const resetGridState = () => {
  gridState.props = undefined;
};

export const Toolbar = ({ children }: any) => <div>{children}</div>;
export const ToolbarButton = ({ children }: any) => <div>{children}</div>;
export const GridToolbarContainer = ({ children }: any) => <div>{children}</div>;
export const GridToolbarFilterButton = () => <button type="button">filter</button>;
export const GridToolbarExport = ({ csvOptions }: any) => (
  <button type="button" data-file-name={csvOptions.fileName}>export</button>
);
export const GridActionsCellItem = ({ label, onClick }: any) => (
  <button type="button" aria-label={label} onClick={onClick}>{label}</button>
);
export const DataGrid = (props: any) => {
  gridState.props = props;
  const Toolbar = props.slots?.toolbar;
  const NoRows = props.slots?.noRowsOverlay;
  return (
    <div>
      {Toolbar ? <Toolbar /> : null}
      {props.rows.length === 0 && NoRows ? <NoRows /> : null}
      {props.rows.map((row: any) => (
        <button
          key={row.oga_no ?? row.id}
          type="button"
          onClick={() => props.onCellClick?.(
            { id: row.oga_no ?? row.id, field: 'hire', isEditable: true },
            { currentTarget: { contains: () => true }, target: {} },
          )}
        >
          row-{row.oga_no ?? row.id}
        </button>
      ))}
    </div>
  );
};

export const GridCellModes = { View: 'view', Edit: 'edit' };
export const MockBox = ({ children, sx: _sx, marginTop: _marginTop, textAlign: _textAlign, ...props }: any) => (
  <div {...props}>{children}</div>
);
export const MockTypography = ({ children }: any) => <span>{children}</span>;
