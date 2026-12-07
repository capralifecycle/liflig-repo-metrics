import * as React from "react"

export interface Column<T> {
  header: string
  headerIcon?: React.ReactNode
  subheader?: string
  subheaderTitle?: string
  width?: string
  align?: "left" | "right" | "center"
  /** Set on the column's header and cells, e.g. to hide it below a width. */
  className?: string
  render: (value: T, isExpanded: boolean) => React.ReactNode
  sortOn?: (value: T) => string | number | undefined
}

interface SortState {
  column: string
  sortAsc: boolean
}

interface Props<T extends object> {
  columns: Column<T>[]
  data: T[]
  rowKey?: (item: T) => string
  /**
   * When provided, clicking a row selects it (e.g. to open a detail sidebar)
   * instead of expanding it inline. `selectedKey` marks the active row.
   */
  onRowClick?: (item: T) => void
  selectedKey?: string
  /** Content for a full-width row under an item's row, or null for none. */
  renderSubRow?: (item: T) => React.ReactNode
  /** Id of the element naming the table, such as its section heading. */
  labelledBy?: string
}

function compareValues<T>(
  mapper: (value: T) => string | number | undefined,
  sortAsc: boolean,
): (a: T, b: T) => number {
  return (a, b) => {
    const valA = mapper(a)
    const valB = mapper(b)
    if (valA === valB) return 0

    const result =
      valA == null
        ? -1
        : valB == null
          ? 1
          : valA > valB
            ? 1
            : valA < valB
              ? -1
              : 0
    return sortAsc ? result : -result
  }
}

function columnKey<T>(column: Column<T>): string {
  return column.subheader
    ? `${column.header}-${column.subheader}`
    : column.header
}

function Table<T extends object>({
  columns,
  data,
  rowKey,
  onRowClick,
  selectedKey,
  renderSubRow,
  labelledBy,
}: Props<T>) {
  const selectable = onRowClick != null
  const [sortState, setSortstate] = React.useState<SortState>()
  const [expandedRows, setExpandedRows] = React.useState<Set<string>>(
    new Set(),
  )

  const toggleSortState = (header: string) => {
    setSortstate((prev) => {
      if (prev?.column !== header) {
        return { column: header, sortAsc: true }
      }
      if (prev.sortAsc === true) {
        return { column: header, sortAsc: false }
      }
      return undefined
    })
  }

  const toggleRow = (key: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  const valueMapperForSorting = columns.find(
    (it) => columnKey(it) === sortState?.column,
  )?.sortOn

  const sortedData =
    valueMapperForSorting == null || sortState == null
      ? data
      : [...data].sort(compareValues(valueMapperForSorting, sortState.sortAsc))

  const columnCount = columns.length + (rowKey && !selectable ? 1 : 0)
  const hasSelectedRow =
    selectedKey != null && data.some((item) => rowKey?.(item) === selectedKey)

  return (
    <table
      style={{ width: "100%", tableLayout: "fixed" }}
      aria-labelledby={labelledBy}
    >
      <thead>
        <tr>
          {rowKey && !selectable && <th className="expand-col" />}
          {columns.map((it) => {
            const sorted = sortState?.column === columnKey(it)
            const label = (
              <>
                <span
                  className="column-header-row"
                  style={
                    it.align === "right" || it.align === "center"
                      ? {
                          justifyContent:
                            it.align === "right" ? "flex-end" : "center",
                        }
                      : undefined
                  }
                >
                  {it.headerIcon}
                  {it.header}
                  {sorted && (
                    <span aria-hidden="true">
                      {sortState.sortAsc ? " ▲" : " ▼"}
                    </span>
                  )}
                </span>
                {it.subheader && (
                  <span className="column-subheader" title={it.subheaderTitle}>
                    {it.subheader}
                  </span>
                )}
              </>
            )
            return (
              <th
                key={columnKey(it)}
                className={it.className}
                style={{ width: it.width, textAlign: it.align }}
                aria-sort={
                  sorted
                    ? sortState.sortAsc
                      ? "ascending"
                      : "descending"
                    : undefined
                }
              >
                {it.sortOn ? (
                  <button
                    type="button"
                    className="column-sort"
                    onClick={() => toggleSortState(columnKey(it))}
                  >
                    {label}
                  </button>
                ) : (
                  label
                )}
              </th>
            )
          })}
        </tr>
      </thead>
      {sortedData.map((item, idx) => {
        const key = rowKey ? rowKey(item) : String(idx)
        // One tab stop per table: the selected row, else the first.
        const isTabStop = hasSelectedRow ? key === selectedKey : idx === 0
        const isSelected = selectable && key === selectedKey
        const isExpanded = selectable ? false : expandedRows.has(key)
        const isInteractive = Boolean(rowKey) || selectable
        const subRow = renderSubRow?.(item)
        const rowClass = isInteractive
          ? `expandable-row${isSelected ? " selected-row" : ""}`
          : undefined
        const activate = () => {
          if (selectable) onRowClick(item)
          else toggleRow(key)
        }
        const onClick = isInteractive
          ? (e: React.MouseEvent) => {
              if ((e.target as HTMLElement).closest("a, button, input")) return
              activate()
            }
          : undefined
        return (
          <tbody key={key} className="row-group">
            <tr
              className={rowClass}
              data-row-key={isInteractive ? key : undefined}
              tabIndex={isInteractive ? (isTabStop ? 0 : -1) : undefined}
              aria-current={isSelected || undefined}
              onClick={onClick}
              onKeyDown={
                isInteractive
                  ? (e) => {
                      if (e.target !== e.currentTarget) return
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        activate()
                      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        e.preventDefault()
                        focusSiblingRow(e.currentTarget, e.key === "ArrowDown" ? 1 : -1)
                      }
                    }
                  : undefined
              }
            >
              {rowKey && !selectable && (
                <td className="expand-toggle">
                  <span
                    className={`expand-chevron ${isExpanded ? "expanded" : ""}`}
                  >
                    ›
                  </span>
                </td>
              )}
              {columns.map((column) => (
                <td
                  key={columnKey(column)}
                  className={column.className}
                  style={column.align ? { textAlign: column.align } : undefined}
                >
                  {column.render(item, isExpanded)}
                </td>
              ))}
            </tr>
            {subRow != null && (
              <tr className={`sub-row ${rowClass ?? ""}`} onClick={onClick}>
                <td colSpan={columnCount}>{subRow}</td>
              </tr>
            )}
          </tbody>
        )
      })}
    </table>
  )
}

/** Moves focus to the next or previous row of the same table. */
function focusSiblingRow(row: HTMLElement, step: 1 | -1) {
  const rows = [
    ...(row.closest("table")?.querySelectorAll<HTMLElement>(
      "tr[data-row-key]",
    ) ?? []),
  ]
  rows[rows.indexOf(row) + step]?.focus()
}

export default Table
