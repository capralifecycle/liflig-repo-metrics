import type * as React from "react"
import type { GroupStats } from "./groupStats"

/** A run of groups under an optional heading that selects them all. */
export interface GroupSection {
  label: string | null
  keys: string[]
}

interface Props {
  /** "Teams" or "Systems". */
  title: string
  rows: GroupStats[]
  sections: GroupSection[]
  /** Repos per group that pass the search and filters. */
  matching: Record<string, number>
  /** Whether a search or filter is narrowing the repos. */
  filtered: boolean
  allSelected: boolean
  isSelected: (groupKey: string) => boolean
  onToggle: (groupKey: string) => void
  onToggleSection: (keys: string[]) => void
  onSelectAll: () => void
}

/**
 * Selects the teams (or systems) the table shows, and compares them at a
 * glance: each row has a PR bar and a vulnerability bar, every bar of a kind
 * on one shared scale.
 */
export const TeamSelector: React.FC<Props> = ({
  title,
  rows,
  sections,
  matching,
  filtered,
  allSelected,
  isSelected,
  onToggle,
  onToggleSection,
  onSelectAll,
}) => {
  const byKey = new Map(rows.map((row) => [row.groupKey, row]))
  const maxPrs = Math.max(1, ...rows.map((row) => row.prs + row.botPrs))
  const maxVulns = Math.max(1, ...rows.map((row) => row.vulns))
  const shown = Object.values(matching).reduce((sum, n) => sum + n, 0)

  const row = (stats: GroupStats) => {
    const selected = isSelected(stats.groupKey)
    const count = matching[stats.groupKey] ?? 0
    return (
      <button
        type="button"
        key={stats.groupKey}
        className={`team-row${selected ? " team-row--selected" : ""}${allSelected || selected ? "" : " team-row--dimmed"}`}
        aria-pressed={selected}
        onClick={() => onToggle(stats.groupKey)}
      >
        <span className="team-row-head">
          <span className="team-row-name">{stats.groupKey}</span>
          <span className="team-row-repos">
            {filtered ? `${count} of ${stats.repos}` : stats.repos} repos
          </span>
        </span>
        <span className="visually-hidden">
          {`: ${stats.prs} open and ${stats.botPrs} bot PRs; ${stats.severeVulns} critical or high and ${stats.vulns - stats.severeVulns} medium or low vulnerabilities`}
        </span>
        <span className="team-row-metrics" aria-hidden="true">
          <span className="team-row-label">PRs</span>
          <span className="team-row-value">{stats.prs + stats.botPrs}</span>
          <Bar
            max={maxPrs}
            title={`${stats.prs} open PRs, ${stats.botPrs} bot PRs`}
            segments={[
              ["team-bar-pr", stats.prs],
              ["team-bar-bot-pr", stats.botPrs],
            ]}
          />
          <span className="team-row-label">Vulns</span>
          <span className="team-row-value">{stats.vulns}</span>
          <Bar
            max={maxVulns}
            title={`${stats.severeVulns} critical or high, ${stats.vulns - stats.severeVulns} medium or low`}
            segments={[
              ["team-bar-severe", stats.severeVulns],
              ["team-bar-rest", stats.vulns - stats.severeVulns],
            ]}
          />
        </span>
      </button>
    )
  }

  return (
    <div className="team-selector">
      <div className="team-selector-head">
        <span className="filter-group-label">{title}</span>
        <button
          type="button"
          className={`team-selector-all${allSelected ? " team-selector-all--active" : ""}`}
          aria-pressed={allSelected}
          onClick={onSelectAll}
        >
          All · {shown} repos
        </button>
      </div>
      {sections.map((section) => {
        const sectionSelected =
          !allSelected && section.keys.every((key) => isSelected(key))
        return (
          <div key={section.label ?? "all"} className="team-selector-section">
            {section.label != null && (
              <button
                type="button"
                className={`team-selector-section-label${sectionSelected ? " team-selector-section-label--active" : ""}`}
                aria-pressed={sectionSelected}
                onClick={() => onToggleSection(section.keys)}
              >
                {section.label}
              </button>
            )}
            {section.keys.flatMap((key) => {
              const stats = byKey.get(key)
              return stats ? [row(stats)] : []
            })}
          </div>
        )
      })}
      <div className="team-selector-legend" aria-hidden="true">
        <span>
          <span className="team-bar-swatch team-bar-pr" />
          Open PRs
        </span>
        <span>
          <span className="team-bar-swatch team-bar-bot-pr" />
          Bot PRs
        </span>
        <span>
          <span className="team-bar-swatch team-bar-severe" />
          Critical + high
        </span>
        <span>
          <span className="team-bar-swatch team-bar-rest" />
          Medium + low
        </span>
      </div>
    </div>
  )
}

/** A bar of touching segments, scaled so `max` fills the track. */
const Bar: React.FC<{
  max: number
  title: string
  segments: [className: string, value: number][]
}> = ({ max, title, segments }) => (
  <span className="team-bar" title={title}>
    {segments
      .filter(([, value]) => value > 0)
      .map(([className, value]) => (
        <span
          key={className}
          className={className}
          style={{ width: `${(value / max) * 100}%` }}
        />
      ))}
  </span>
)
