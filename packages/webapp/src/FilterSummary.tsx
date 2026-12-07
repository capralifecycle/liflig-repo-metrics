import * as React from "react"

/** One removable part of the summary, such as a team or a filter. */
export interface SummaryPart {
  label: React.ReactNode
  /** Accessible name of the button that removes this part. */
  removeLabel: string
  onRemove: () => void
}

interface Props {
  shown: number
  total: number
  search: SummaryPart | null
  teams: SummaryPart[]
  filters: SummaryPart[]
  onClearAll: () => void
}

/**
 * States in one sentence what the table shows. The search, the teams and the
 * "show repos with" filters each narrow it further; several teams or filters
 * widen it, which the sentence spells out with "or".
 */
export const FilterSummary: React.FC<Props> = ({
  shown,
  total,
  search,
  teams,
  filters,
  onClearAll,
}) => {
  const filtered = search != null || teams.length > 0 || filters.length > 0
  return (
    <p className="filter-summary">
      <span className="visually-hidden" role="status">
        {shown} of {total} repos shown
      </span>
      {filtered ? (
        <>
          Showing <b>{shown}</b> of {total} repos
        </>
      ) : (
        <>Showing all {total} repos</>
      )}
      {search != null && (
        <>
          {" "}
          matching <Chip part={search} />
        </>
      )}
      {teams.length > 0 && (
        <>
          {" "}
          in <PartList parts={teams} />
        </>
      )}
      {filters.length > 0 && (
        <>
          {" "}
          with <PartList parts={filters} />
        </>
      )}
      {filtered && (
        <button
          type="button"
          className="filter-summary-clear"
          onClick={onClearAll}
        >
          Clear all
        </button>
      )}
    </p>
  )
}

const PartList: React.FC<{ parts: SummaryPart[] }> = ({ parts }) =>
  parts.map((part, idx) => (
    <React.Fragment key={part.removeLabel}>
      {idx > 0 && " or "}
      <Chip part={part} />
    </React.Fragment>
  ))

const Chip: React.FC<{ part: SummaryPart }> = ({ part }) => (
  <span className="filter-chip">
    {part.label}
    <button
      type="button"
      className="filter-chip-remove"
      aria-label={part.removeLabel}
      title={part.removeLabel}
      onClick={part.onRemove}
    >
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  </span>
)
