import type {
  AikidoSeverity,
  Metrics,
  Repo,
} from "@liflig/repo-metrics-repo-collector-types"
import { Highlight } from "./Highlight"
import { AikidoIcon, GitHubIcon, PrIcon, RenovateIcon } from "./Icons"
import { isBotPr } from "./prUtils"
import { type CategoryFilter, type RepoMatches, shows } from "./search"
import { severityCounts, severitySortKey } from "./severity"
import type { Column } from "./Table"

/** An active search: each repo's matches and which categories to list. */
export interface RepoSearch {
  matches: ReadonlyMap<string, RepoMatches>
  filter: CategoryFilter
}

const humanPrCount = (repo: Repo) =>
  repo.metrics.github.prs.filter((it) => !isBotPr(it)).length
const botPrCount = (repo: Repo) =>
  repo.metrics.github.prs.filter((it) => isBotPr(it)).length

const Count = ({ n }: { n: number }) => (n > 0 ? <b>{n}</b> : null)

/**
 * The repo table's columns. Each count column takes a share of the table's
 * width, kept between a floor that fits its content and a ceiling (cell
 * padding comes on top); the repo name takes the rest as the side panels open
 * and close.
 */
export const repoColumns = (search: RepoSearch | null): Column<Repo>[] => {
  const nameRanges = (repo: Repo) =>
    search != null && shows(search.filter, "repos")
      ? (search.matches.get(repo.id)?.repos ?? null)
      : null

  return [
    {
      header: "Repo",
      headerIcon: <GitHubIcon />,
      sortOn: (repo) => repo.name.toLowerCase(),
      render: (repo) => (
        <span className="repo-link" title={repo.name}>
          <span className="repo-name">
            <Highlight text={repo.name} ranges={nameRanges(repo)} />
          </span>
        </span>
      ),
    },
    {
      header: "PR",
      className: "col-prs",
      subheader: "GitHub",
      headerIcon: <PrIcon />,
      width: "clamp(48px, 9cqw, 120px)",
      align: "center",
      sortOn: humanPrCount,
      render: (repo) => <Count n={humanPrCount(repo)} />,
    },
    {
      header: "Bot PR",
      className: "col-bot-prs",
      subheader: "GitHub",
      headerIcon: <RenovateIcon />,
      width: "clamp(72px, 10cqw, 130px)",
      align: "center",
      sortOn: botPrCount,
      render: (repo) => <Count n={botPrCount(repo)} />,
    },
    {
      header: "Vulns",
      className: "col-vulns",
      subheader: "Aikido",
      headerIcon: <AikidoIcon />,
      width: "clamp(172px, 22cqw, 280px)",
      align: "center",
      sortOn: (repo) => severitySortKey(repo.metrics.aikido.issues),
      render: (repo) => {
        const aikido = repo.metrics.aikido
        if (!aikido.enabled) {
          return (
            <span className="state-missing" title="Not onboarded in Aikido">
              —
            </span>
          )
        }
        return (
          <AikidoSeverityCounts
            issues={aikido.issues}
            ignoredCount={aikido.ignoredCount}
          />
        )
      },
    },
    {
      header: "Coverage",
      className: "col-coverage",
      subheader: "Aikido",
      headerIcon: <AikidoIcon />,
      width: "clamp(92px, 11cqw, 140px)",
      align: "center",
      sortOn: (repo) => repo.metrics.coverage?.percentage,
      render: (repo) => {
        const coverage = repo.metrics.coverage
        return coverage ? (
          <span
            className={`test-coverage ${coverageClass(coverage.percentage)}`}
          >
            {coverage.percentage}
          </span>
        ) : (
          <span className="coverage-missing" title="No coverage uploaded">
            —
          </span>
        )
      },
    },
  ]
}

// Deep link to an issue group in the Aikido dashboard. Prefer the repo-scoped
// view (opens the issue in the repo's detail page); fall back to the queue.
export function aikidoIssueUrl(repoId: number | null, groupId: number): string {
  return repoId != null
    ? `https://app.aikido.dev/repositories/${repoId}?sidebarIssue=${groupId}`
    : `https://app.aikido.dev/queue?sidebarIssue=${groupId}`
}

type AikidoIssue = Metrics["aikido"]["issues"][number]

const SEVERITY_SLOTS: { key: AikidoSeverity; letter: string }[] = [
  { key: "critical", letter: "C" },
  { key: "high", letter: "H" },
  { key: "medium", letter: "M" },
  { key: "low", letter: "L" },
]

/**
 * Per-severity counts in fixed slots (critical, high, medium, low, then
 * ignored), so they line up down the column; a slot with nothing stays blank.
 */
function AikidoSeverityCounts({
  issues,
  ignoredCount,
}: {
  issues: AikidoIssue[]
  ignoredCount: number
}) {
  const counts = severityCounts(issues)
  return (
    <span className="sev-counts">
      {SEVERITY_SLOTS.map(({ key, letter }) => (
        <span key={key} className="sev-slot">
          {counts[key] > 0 && (
            <span
              className={`sev-chip sev-chip-${key}`}
              title={`${counts[key]} ${key}`}
            >
              <span className="sev-letter" aria-hidden="true">
                {letter}
              </span>
              {counts[key]}
              <span className="visually-hidden"> {key}</span>
            </span>
          )}
        </span>
      ))}
      <span className="sev-slot">
        {ignoredCount > 0 && (
          <span
            className="sev-chip sev-chip-ignored"
            title={`${ignoredCount} ignored`}
          >
            <EyeOffIcon />
            {ignoredCount}
            <span className="visually-hidden"> ignored</span>
          </span>
        )}
      </span>
    </span>
  )
}

const EyeOffIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
)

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

export const repoBaseUrl = (repo: Repo) =>
  `https://github.com/${repo.org}/${repo.name}`
