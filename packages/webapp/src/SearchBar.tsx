import * as React from "react"
import {
  type CategoryFilter,
  SEARCH_CATEGORIES,
  type SearchCategory,
} from "./search"

const CATEGORY_LABELS: Record<Exclude<SearchCategory, "group">, string> = {
  repos: "Repos",
  prs: "PRs",
  botPrs: "Bot PRs",
  vulns: "Vulnerabilities",
  dependencies: "Dependencies",
}

interface Props {
  value: string
  onChange: (value: string) => void
  /** Matches per category, or null when there is no search. */
  counts: Record<SearchCategory, number> | null
  /** What the table groups by, such as "Teams", labelling that category. */
  groupLabel: string
  category: CategoryFilter
  onCategoryChange: (category: CategoryFilter) => void
}

/** Search field above the table, with category filters once it has a query. */
export const SearchBar: React.FC<Props> = ({
  value,
  onChange,
  counts,
  groupLabel,
  category,
  onCategoryChange,
}) => {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const total =
    counts == null
      ? 0
      : SEARCH_CATEGORIES.reduce((sum, c) => sum + counts[c], 0)

  return (
    <div className="search-bar">
      <div className="search-field">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          className="search-input"
          placeholder="Search repos, PRs, vulnerabilities, dependencies"
          aria-label="Search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Clears the search without also closing the detail panel.
            if (e.key === "Escape" && value !== "") {
              e.stopPropagation()
              onChange("")
            }
          }}
        />
        {value !== "" && (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear search"
            title="Clear search"
            onClick={() => {
              onChange("")
              inputRef.current?.focus()
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
      </div>
      {counts != null && (
        <div
          className="search-categories"
          role="group"
          aria-label="Show matches in"
        >
          <CategoryButton
            label="All"
            count={total}
            active={category === "all"}
            onClick={() => onCategoryChange("all")}
          />
          {SEARCH_CATEGORIES.map((c) => (
            <CategoryButton
              key={c}
              label={c === "group" ? groupLabel : CATEGORY_LABELS[c]}
              count={counts[c]}
              active={category === c}
              onClick={() => onCategoryChange(c)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

const CategoryButton: React.FC<{
  label: string
  count: number
  active: boolean
  onClick: () => void
}> = ({ label, count, active, onClick }) => (
  <button
    type="button"
    className={`search-category${active ? " search-category--active" : ""}`}
    aria-pressed={active}
    disabled={count === 0 && !active}
    onClick={onClick}
  >
    {label}
    <span className="search-category-count">{count}</span>
  </button>
)
