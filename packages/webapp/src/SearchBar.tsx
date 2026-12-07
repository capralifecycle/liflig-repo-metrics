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
  /** Shown under the field and filters, inside the sticky bar. */
  children?: React.ReactNode
  /** The search field, for callers that move focus to it. */
  inputRef: React.RefObject<HTMLInputElement | null>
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
  children,
  inputRef,
  value,
  onChange,
  counts,
  groupLabel,
  category,
  onCategoryChange,
}) => {
  const barRef = React.useRef<HTMLDivElement>(null)

  // Publishes the bar's height, which varies as the filters wrap, so the
  // sticky table headers can sit directly below it.
  React.useLayoutEffect(() => {
    const bar = barRef.current
    const scroller = bar?.closest<HTMLElement>(".main-content")
    if (bar == null || scroller == null) return
    const observer = new ResizeObserver(() =>
      scroller.style.setProperty(
        "--search-bar-height",
        `${bar.offsetHeight}px`,
      ),
    )
    observer.observe(bar)
    return () => observer.disconnect()
  }, [])
  const total =
    counts == null
      ? 0
      : SEARCH_CATEGORIES.reduce((sum, c) => sum + counts[c], 0)

  return (
    <div className="search-bar" ref={barRef}>
      <div className="search-field">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          className="search-input"
          placeholder="Search repos, PRs, vulns, dependencies"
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
        {value === "" && (
          <kbd className="search-kbd" aria-hidden="true">
            /
          </kbd>
        )}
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
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
      </div>
      {counts != null && (
        <div
          className="search-categories"
          role="radiogroup"
          aria-label="Show matches in"
          onKeyDown={(e) => {
            const step =
              e.key === "ArrowRight" || e.key === "ArrowDown"
                ? 1
                : e.key === "ArrowLeft" || e.key === "ArrowUp"
                  ? -1
                  : 0
            if (step === 0) return
            e.preventDefault()
            const radios = [
              ...e.currentTarget.querySelectorAll<HTMLButtonElement>(
                "[role=radio]:not(:disabled)",
              ),
            ]
            const next =
              radios[
                (radios.indexOf(e.target as HTMLButtonElement) +
                  step +
                  radios.length) %
                  radios.length
              ]
            next?.focus()
            next?.click()
          }}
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
      {children}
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
    role="radio"
    className={`search-category${active ? " search-category--active" : ""}`}
    aria-checked={active}
    tabIndex={active ? 0 : -1}
    disabled={count === 0 && !active}
    onClick={onClick}
  >
    {label}
    <span className="search-category-count">{count}</span>
  </button>
)
