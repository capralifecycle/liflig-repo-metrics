import type {
  AikidoSeverity,
  Metrics,
  Repo,
} from "@liflig/repo-metrics-repo-collector-types"
import { Highlight } from "./Highlight"
import { AikidoIcon, GitHubIcon, PrIcon } from "./Icons"
import { PrColumnDetails } from "./PrColumnDetails"
import { isBotPr } from "./prUtils"
import {
  type CategoryFilter,
  type RepoMatches,
  type SearchCategory,
  shows,
} from "./search"
import type { Column } from "./Table"

/** An active search: each repo's matches and which categories to list. */
export interface RepoSearch {
  matches: ReadonlyMap<string, RepoMatches>
  filter: CategoryFilter
}

export const repoColumns = (props: {
  search: RepoSearch | null
  /**
   * Column widths for while the detail panel is open and the table is
   * squeezed to ~60% width.
   */
  compact?: boolean
}): Column<Repo>[] => {
  const { search, compact = false } = props

  /** The repo's matches in `category`, or null when they are not listed. */
  const matchesIn = <C extends SearchCategory>(
    repo: Repo,
    category: C,
  ): RepoMatches[C] | null => {
    if (search == null || !shows(search.filter, category)) return null
    return search.matches.get(repo.id)?.[category] ?? null
  }

  const columns: Column<Repo>[] = [
    {
      header: "Repo",
      headerIcon: <GitHubIcon />,
      width: compact ? "36%" : "18%",
      sortOn: (repo) => {
        return repo.name.toLowerCase()
      },
      render: (repo, _isExpanded) => {
        const dependencies = matchesIn(repo, "dependencies") ?? []
        return (
          <>
            <span className="repo-link" title={repo.name}>
              <span className="repo-name">
                <Highlight text={repo.name} ranges={matchesIn(repo, "repos")} />
              </span>
            </span>
            {dependencies.length > 0 && (
              <ul className="detail-list">
                {dependencies.map(({ item: dep, ranges }, idx) => (
                  <li
                    key={idx}
                    className={`detail-item${dep.isActionable ? "" : " detail-item-muted"}`}
                    title={dep.categoryName}
                  >
                    <span className="detail-index">{idx + 1}</span>
                    <span>
                      <Highlight text={dep.name} ranges={ranges} />
                      <span className="detail-meta"> → {dep.toVersion}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )
      },
    },
    {
      header: "PR",
      subheader: "GitHub",
      headerIcon: <PrIcon />,
      width: compact ? "13%" : "22%",
      align: "right",
      sortOn: (repo) =>
        repo.metrics.github.prs.filter((it) => !isBotPr(it)).length,
      render: (repo, _isExpanded) => {
        return (
          <PrColumnDetails
            prs={repo.metrics.github.prs.filter((it) => !isBotPr(it))}
            repoBaseUrl={repoBaseUrl(repo)}
            matches={matchesIn(repo, "prs") ?? []}
          />
        )
      },
    },
    {
      header: "Bot PR",
      subheader: "GitHub",
      headerIcon: <PrIcon />,
      width: compact ? "15%" : "18%",
      align: "right",
      sortOn: (repo) =>
        repo.metrics.github.prs.filter((it) => isBotPr(it)).length,
      render: (repo, _isExpanded) => {
        return (
          <PrColumnDetails
            prs={repo.metrics.github.prs.filter((it) => isBotPr(it))}
            repoBaseUrl={repoBaseUrl(repo)}
            matches={matchesIn(repo, "botPrs") ?? []}
          />
        )
      },
    },
    {
      header: "Vulns",
      subheader: "Aikido",
      headerIcon: <AikidoIcon />,
      width: compact ? "17%" : "9%",
      align: "right",
      sortOn: (repo) => aikidoSortValue(repo.metrics.aikido.issues),
      render: (repo, _isExpanded) => {
        const aikido = repo.metrics.aikido
        if (!aikido.enabled) {
          return <span className="state-missing" title="No data">—</span>
        }
        if (aikido.issues.length === 0 && aikido.ignoredCount === 0) {
          return null
        }

        const summary = (
          <AikidoSeverityCounts
            issues={aikido.issues}
            ignoredCount={aikido.ignoredCount}
          />
        )

        const matching = matchesIn(repo, "vulns") ?? []
        if (matching.length === 0) {
          return summary
        }

        const sorted = [...matching].sort(
          (a, b) =>
            AIKIDO_SEVERITY_ORDER.indexOf(a.item.severity) -
              AIKIDO_SEVERITY_ORDER.indexOf(b.item.severity) ||
            a.item.title.localeCompare(b.item.title),
        )
        return (
          <>
            {summary}
            <ul className="detail-list">
              {sorted.map(({ item: issue, ranges }, idx) => (
                <li key={issue.groupId} className="detail-item">
                  <span className="detail-index">{idx + 1}</span>
                  <a
                    href={aikidoIssueUrl(aikido.repoId, issue.groupId)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Highlight text={issue.title} ranges={ranges} />
                  </a>
                  <span
                    className={`detail-severity severity-${issue.severity}`}
                  >
                    {issue.severity}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )
      },
    },
    {
      header: "Coverage",
      subheader: "Aikido",
      headerIcon: <AikidoIcon />,
      width: compact ? "19%" : "4%",
      align: "right",
      sortOn: (repo) => repo.metrics.coverage?.percentage,
      render: (repo, _isExpanded) => {
        const coverage = repo.metrics.coverage
        return coverage ? (
          <span
            className={`test-coverage ${coverageClass(coverage.percentage)}`}
          >
            {coverage.percentage}
          </span>
        ) : (
          <span className="coverage-missing">missing</span>
        )
      },
    },
  ]

  return columns
}

const AIKIDO_SEVERITY_ORDER: AikidoSeverity[] = [
  "critical",
  "high",
  "medium",
  "low",
]

// Deep link to an issue group in the Aikido dashboard. Prefer the repo-scoped
// view (opens the issue in the repo's detail page); fall back to the queue.
function aikidoIssueUrl(repoId: number | null, groupId: number): string {
  return repoId != null
    ? `https://app.aikido.dev/repositories/${repoId}?sidebarIssue=${groupId}`
    : `https://app.aikido.dev/queue?sidebarIssue=${groupId}`
}

type AikidoIssue = Metrics["aikido"]["issues"][number]

function aikidoSeverityBuckets(issues: AikidoIssue[]): Record<AikidoSeverity, number> {
  const counts: Record<AikidoSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  }
  for (const issue of issues) counts[issue.severity]++
  return counts
}

// Severity-weighted sort key so critical-heavy repos rank above low-severity ones.
function aikidoSortValue(issues: AikidoIssue[]): number {
  const c = aikidoSeverityBuckets(issues)
  return c.critical * 1000 + c.high * 100 + c.medium * 10 + c.low
}

const AIKIDO_COUNT_META: {
  key: AikidoSeverity
  cls: string
  label: string
}[] = [
  { key: "critical", cls: "sev-c", label: "Critical" },
  { key: "high", cls: "sev-h", label: "High" },
  { key: "medium", cls: "sev-m", label: "Medium" },
  { key: "low", cls: "sev-l", label: "Low" },
]

// Colorized per-severity counts (critical/high/medium/low) plus a muted count
// of ignored issues, mirroring how Aikido presents a repo's issues.
function AikidoSeverityCounts({
  issues,
  ignoredCount,
}: {
  issues: AikidoIssue[]
  ignoredCount: number
}) {
  const counts = aikidoSeverityBuckets(issues)
  return (
    <span className="aikido-counts">
      {AIKIDO_COUNT_META.map((meta) =>
        counts[meta.key] > 0 ? (
          <span key={meta.key} className={meta.cls} title={meta.label}>
            {counts[meta.key]}
          </span>
        ) : null,
      )}
      {ignoredCount > 0 && (
        <span className="sev-i" title="Ignorert">
          {ignoredCount}
        </span>
      )}
    </span>
  )
}

export function isActionableRepo(repo: Metrics): boolean {
  return (
    (repo.github.availableUpdates ?? []).filter((it) => it.isActionable)
      .length > 0 ||
    repo.github.prs.filter((it) => isBotPr(it)).length > 0
  )
}

export function coverageClass(percentage: number): string {
  if (percentage > 70) return "coverage-good"
  if (percentage > 45) return "coverage-mid"
  return "coverage-low"
}

const repoBaseUrl = (repo: Repo) =>
  `https://github.com/${repo.org}/${repo.name}`
