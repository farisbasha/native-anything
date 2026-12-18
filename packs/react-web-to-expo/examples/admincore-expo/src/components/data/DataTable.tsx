// Port of src/components/data/DataTable.tsx at the phone width (global.css, tables.css @media (max-width: 700px / 800px)).
// The table engine (core/table/engine.ts: filter, sort, paginate, select, CSV) is the original's, unchanged.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { useWorkspace } from '../../app/context';
import { useColors } from '../../app/branding';
import { filterRows, paginate, selectedRows, sortRows, toCsv, toggleIds } from '../../core/table/engine';
import type { SortDirection, SortValue } from '../../core/table/engine';
import { formatNumber } from '../../format';
import { W, font } from '../../theme';
import { Icon } from '../Icon';
import { Button, Checkbox, useSurface } from '../ui';
import { Empty, Failure, Loading } from '../shared';
import { ColumnMenu, SelectField } from '../forms/SelectField';
import { cellWidths, distribute, specsOf, useTextWidths } from './autoTable';
import type { CellContent, ColumnSize } from './autoTable';

export interface TableColumn<T> {
  id: string;
  label: string;
  cell: (row: T) => ReactNode;
  /** what the cell draws, for the column width (autoTable.tsx) */
  content: (row: T) => CellContent;
  sortValue?: (row: T) => SortValue;
  exportValue?: (row: T) => string | number;
  required?: boolean;
}
export interface TableFilter<T> {
  id: string;
  label: string;
  options: readonly { value: string; label: string }[];
  value: (row: T) => string;
}
interface TableProps<T> {
  rows: readonly T[];
  rowId: (row: T) => string;
  rowLabel: (row: T) => string;
  columns: readonly TableColumn<T>[];
  filters?: readonly TableFilter<T>[];
  searchValues: (row: T) => string[];
  searchLabel: string;
  emptyTitle: string;
  emptyDescription?: string;
  initialSort: string;
  initialDirection?: SortDirection;
  filename: string;
  loading: boolean;
  error: unknown;
  retry: () => void;
}
const pageSizes = ['8', '16', '32'] as const;

/** `th, td { padding: 13px 18px }`; `.gad-data-table th:first-child, td:first-child { width: 42px; padding-inline: 12px }` */
const CELL_X = 18;
const SELECT_COL = 42;
/** `.gad-data-table table { min-width: 740px }` (width 100% of the scroll box, which is narrower on a phone) */
const TABLE_MIN = 740;
/** `th` 12px / 650; the sort button: inline-flex, gap 7; the unsorted mark "↕" at 14px; the sorted arrow at 1em (12). */
const TH = { fontSize: 12, fontWeight: W[650] };

export function DataTable<T>({
  rows,
  rowId,
  rowLabel,
  columns,
  filters = [],
  searchValues,
  searchLabel,
  emptyTitle,
  emptyDescription,
  initialSort,
  initialDirection = 'asc',
  filename,
  loading,
  error,
  retry,
}: TableProps<T>) {
  const { t, locale } = useWorkspace();
  const c = useColors();
  const surface = useSurface();
  const [query, setQuery] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ id: string; direction: SortDirection }>({ id: initialSort, direction: initialDirection });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<(typeof pageSizes)[number]>('8');
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [controlsWidth, setControlsWidth] = useState(0);
  const [scrollWidth, setScrollWidth] = useState(0);
  const visibleColumns = columns.filter((col) => col.required || !hidden.has(col.id));
  const sortColumn =
    visibleColumns.find((col) => col.id === sort.id && col.sortValue) ?? visibleColumns.find((col) => col.sortValue);
  const direction = sortColumn?.id === sort.id ? sort.direction : 'asc';
  const matching = filterRows(
    rows,
    query,
    searchValues,
    filters.map((filter) => ({ selected: filterValues[filter.id] ?? 'all', value: filter.value })),
  );
  const ordered = sortColumn?.sortValue ? sortRows(matching, sortColumn.sortValue, direction, locale) : matching;
  const pagination = paginate(ordered, page, Number(size));
  const ids = pagination.rows.map(rowId);
  const picked = selectedRows(ordered, selected, rowId);
  const all = ids.length > 0 && ids.every((id) => selected.has(id));
  const mixed = !all && ids.some((id) => selected.has(id));
  const ready = !loading && error === null;
  const activeFilters = !!query.trim() || Object.values(filterValues).some((value) => value !== 'all');
  const num = (n: number) => formatNumber(locale, n);
  const exportColumns = visibleColumns.flatMap((col) => (col.exportValue ? [{ label: col.label, value: col.exportValue }] : []));
  const resetSelection = () => {
    setPage(1);
    setSelected(new Set());
  };
  function exportRows() {
    if (!ready || !exportColumns.length) return;
    // download.ts saves a Blob as a file; an app hands the CSV text to the share sheet instead.
    void Share.share({ title: filename, message: toCsv(picked.length ? picked : ordered, exportColumns) });
  }

  // Column widths (autoTable.tsx): header and body cells of this page, from the strings they draw.
  const headerContent = (col: TableColumn<T>): CellContent =>
    col.sortValue
      ? {
          gap: 7,
          parts: [
            { spec: { text: col.label, ...TH }, wrap: 'nowrap' },
            sortColumn?.id === col.id ? { box: 12 } : { spec: { text: '↕', fontSize: 14, fontWeight: W[650] }, wrap: 'nowrap' },
          ],
        }
      : { parts: [{ spec: { text: col.label, ...TH }, wrap: 'nowrap' }] };
  const contents = useMemo(
    () => visibleColumns.map((col) => [headerContent(col), ...pagination.rows.map((row) => col.content(row))]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleColumns.map((col) => col.id).join(), ids.join(), sortColumn?.id, locale],
  );
  const { widths, measurer } = useTextWidths(useMemo(() => specsOf(contents.flat()), [contents]));
  const columnWidths = useMemo(() => {
    if (!widths || !scrollWidth) return null;
    const sizes: ColumnSize[] = [
      { min: SELECT_COL, max: SELECT_COL, fixed: SELECT_COL },
      ...contents.map((cells) => {
        const each = cells.map((cell) => cellWidths(cell, widths));
        return {
          min: Math.max(...each.map((w) => w.min)) + 2 * CELL_X,
          max: Math.max(...each.map((w) => w.max)) + 2 * CELL_X,
        };
      }),
    ];
    return distribute(sizes, Math.max(scrollWidth, TABLE_MIN));
  }, [widths, scrollWidth, contents]);

  const half = controlsWidth ? (controlsWidth - 8) / 2 : undefined;
  const cellStyle = (index: number, width: number) => ({
    width,
    paddingVertical: 13,
    paddingHorizontal: index === 0 ? 12 : CELL_X,
    alignItems: index === 0 ? ('center' as const) : ('flex-start' as const),
  });

  return (
    // `.surface.table-panel.gad-data-table` (overflow visible)
    <View style={surface}>
      {measurer}
      {/* `.table-toolbar`: padding 16, row, wrap, gap 12, align flex-start, bottom border */}
      <View
        style={{
          padding: 16,
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        }}
      >
        {/* `.search-field`: row, centred, gap 9, 1px border, radius 8, padding 0 11px, min-height 40, full line (phone), muted;
            the input: padding 8px 0, 14px at line-height 1.5 (font: inherit). Name = aria-label = placeholder (form.03). */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 9,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 8,
            paddingHorizontal: 11,
            minHeight: 40,
            width: '100%',
          }}
        >
          <Icon name="search" size={14} color={c.muted} hidden />
          <TextInput
            accessibilityLabel={searchLabel}
            placeholder={searchLabel}
            placeholderTextColor="#757575"
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              resetSelection();
            }}
            style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 0, ...font(14), color: c.text }}
          />
        </View>
        {/* `.filters.gad-table-controls`: a grid of two equal columns, full width, gap 8 (max-width 700px) */}
        <View
          onLayout={(event) => setControlsWidth(event.nativeEvent.layout.width)}
          style={{ width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}
        >
          {filters.map((filter) => (
            <SelectField
              key={filter.id}
              label={filter.label}
              value={filterValues[filter.id] ?? 'all'}
              options={filter.options}
              onChange={(value) => {
                setFilterValues((current) => ({ ...current, [filter.id]: value }));
                resetSelection();
              }}
              style={{ width: half }}
            />
          ))}
          <ColumnMenu
            label={t('columns')}
            columns={columns}
            hidden={hidden}
            onToggle={(id) =>
              setHidden((previous) => {
                const next = new Set(previous);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            style={{ width: half }}
          />
          <Button
            label={t('exportCsv')}
            icon="download"
            iconHidden
            disabled={!ready || ordered.length === 0 || exportColumns.length === 0}
            onPress={exportRows}
            style={{ width: half }}
          />
          {activeFilters && (
            <Button
              label={t('clearFilters')}
              icon="x"
              iconHidden
              onPress={() => {
                setQuery('');
                setFilterValues({});
                resetSelection();
              }}
              style={{ width: half }}
            />
          )}
        </View>
      </View>
      {ready && picked.length > 0 && (
        // `.gad-selection` (role="status"): row, space-between, gap 10, wrap, padding 10px 16px, accent-soft, accent-text, 12px
        <View
          accessibilityLiveRegion="polite"
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: 10,
            alignItems: 'center',
            flexWrap: 'wrap',
            paddingVertical: 10,
            paddingHorizontal: 16,
            borderBottomWidth: 1,
            borderBottomColor: c.border,
            backgroundColor: c.accentSoft,
          }}
        >
          <Text style={{ ...font(12), color: c.accentText }}>
            {num(picked.length)} {t('selectedRows')} · {t('exportSelectedHint')}
          </Text>
          <Button small label={t('clearSelection')} onPress={() => setSelected(new Set())} />
        </View>
      )}
      {error !== null ? (
        <Failure error={error} retry={retry} />
      ) : loading ? (
        <Loading />
      ) : pagination.rows.length === 0 ? (
        <Empty title={emptyTitle} description={emptyDescription} />
      ) : (
        // `.table-scroll { overflow: auto }`: the table is wider than the phone, so it scrolls sideways.
        <View onLayout={(event) => setScrollWidth(event.nativeEvent.layout.width)}>
          {columnWidths && (
            <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>
              <View>
                {/* thead: `th` surface-alt, muted, 12px, 650, nowrap, bottom border */}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: c.surfaceAlt,
                    borderBottomWidth: 1,
                    borderBottomColor: c.border,
                  }}
                >
                  <View style={cellStyle(0, columnWidths[0])}>
                    {/* `.gad-checkbox`: 16 x 16, margin 0, accent-color; indeterminate when some rows are picked */}
                    <Checkbox
                      label={t('selectPage')}
                      checked={all}
                      mixed={mixed}
                      onChange={(checked) => setSelected((current) => toggleIds(current, ids, checked))}
                    />
                  </View>
                  {visibleColumns.map((col, index) => (
                    <View key={col.id} style={cellStyle(index + 1, columnWidths[index + 1])}>
                      {col.sortValue ? (
                        // `.table-sort`: inline-flex, centred, gap 7, no border, no padding; named "Sort by <label>"
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${t('sortBy')} ${col.label}`}
                          onPress={() => {
                            setSort({
                              id: col.id,
                              direction: sortColumn?.id === col.id && direction === 'asc' ? 'desc' : 'asc',
                            });
                            setPage(1);
                          }}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}
                        >
                          <Text numberOfLines={1} style={{ ...font(12), fontWeight: TH.fontWeight, color: c.muted }}>
                            {col.label}
                          </Text>
                          {sortColumn?.id === col.id ? (
                            <Icon name={direction === 'asc' ? 'arrowUp' : 'arrowDown'} size={12} color={c.muted} hidden />
                          ) : (
                            // `.gad-sort-indicator`: opacity 0.55, 14px, aria-hidden (drawn, so it is a Text: a11y.05)
                            <Text
                              aria-hidden
                              style={{ ...font(14), fontWeight: TH.fontWeight, color: c.muted, opacity: 0.55 }}
                            >
                              ↕
                            </Text>
                          )}
                        </Pressable>
                      ) : (
                        <Text numberOfLines={1} style={{ ...font(12), fontWeight: TH.fontWeight, color: c.muted }}>
                          {col.label}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
                {pagination.rows.map((row, rowIndex) => {
                  const id = rowId(row);
                  const on = selected.has(id);
                  return (
                    // `td` 13px, bottom border except on the last row; a picked row is accent-soft
                    <View
                      key={id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        borderBottomWidth: rowIndex === pagination.rows.length - 1 ? 0 : 1,
                        borderBottomColor: c.border,
                        backgroundColor: on ? c.accentSoft : 'transparent',
                      }}
                    >
                      <View style={cellStyle(0, columnWidths[0])}>
                        <Checkbox
                          label={`${t('selectRow')} ${rowLabel(row)}`}
                          checked={on}
                          onChange={(checked) => setSelected((current) => toggleIds(current, [id], checked))}
                        />
                      </View>
                      {visibleColumns.map((col, index) => (
                        <View key={col.id} style={cellStyle(index + 1, columnWidths[index + 1])}>
                          {col.cell(row)}
                        </View>
                      ))}
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </View>
      )}
      {/* `.pagination`: padding 14px 16px, top border, row, centred, space-between, gap 12, wrap, muted, 12px */}
      <View
        style={{
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderTopWidth: 1,
          borderTopColor: c.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        {/* one span; the pieces join as the JSX joins them (text.12) */}
        <Text style={{ ...font(12), color: c.muted }}>
          {num(ready ? ordered.length : 0)} {t('results')} · {t('page')} {num(pagination.current)} {t('of')}{' '}
          {num(pagination.pages)}
        </Text>
        {/* `.gad-pagination-controls`: row, gap 6, centred, wrap, full width (max-width 700px) */}
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap', width: '100%' }}>
          <SelectField
            label={t('rowsPerPage')}
            value={size}
            compact
            options={pageSizes.map((value) => ({ value, label: `${num(Number(value))} ${t('rowsPerPage')}` }))}
            onChange={(value) => {
              setSize(value);
              setPage(1);
            }}
            above
            disabled={!ready}
          />
          <Button
            small
            label={t('previous')}
            icon="chevronLeft"
            disabled={!ready || pagination.current <= 1}
            onPress={() => setPage(pagination.current - 1)}
          />
          <Button
            small
            label={t('next')}
            iconAfter="chevronRight"
            disabled={!ready || pagination.current >= pagination.pages}
            onPress={() => setPage(pagination.current + 1)}
          />
        </View>
      </View>
    </View>
  );
}
