import type {
  Repo,
  WebappData,
} from "@liflig/repo-metrics-repo-collector-types"
import { formatDistance } from "date-fns"
import { countBy, groupBy, sumBy } from "lodash-es"
import * as React from "react"
import { createPortal } from "react-dom"
import { Checkbox } from "./Checkbox"
import { DataGroup } from "./DataGroup"
import {
  type BooleanFilterKey,
  ENABLE_GLOBAL_STATS,
  ENABLE_SORT_BY_RENOVATE_DAYS,
  effectiveTeams,
  type Filter,
  passesRepoFilters,
  REPO_FILTERS,
  type RepoFilterKey,
  toQueryString,
  toggleSection,
  toggleTeam,
} from "./filter"
import { FilterSummary, type SummaryPart } from "./FilterSummary"
import { AikidoIcon, PrIcon, RenovateIcon } from "./Icons"
import { FilterActionType, filterReducer } from "./filterReducer"
import { Highlight } from "./Highlight"
import { isActionableRepo, type RepoSearch } from "./Repo"
import { RepoSidebar } from "./RepoSidebar"
import { SearchBar } from "./SearchBar"
import { type GroupSection, TeamSelector } from "./TeamSelector"
import { groupStats } from "./groupStats"
import {
  countByCategory,
  hasMatches,
  type MatchRange,
  parseQuery,
  type SearchCategory,
  searchRepo,
  shows,
} from "./search"
import { isBotPr } from "./prUtils"
import { buildMarkdownSummary } from "./copyUtils"
import { commitHash } from "./commitHash" with { type: "macro" }

const build = commitHash()

const FILTER_ICONS: Record<RepoFilterKey, React.ReactNode> = {
  showOnlyWithPrs: <PrIcon />,
  showOnlyWithBotPrs: <RenovateIcon />,
  showOnlyWithVulns: <AikidoIcon />,
  showOnlyMissingCoverage: <AikidoIcon />,
}

/** Search categories as they read after "in": "“jackson” in vulnerabilities". */
const categoryPhrase = (category: SearchCategory, groupBy: Filter["groupBy"]) =>
  ({
    group: groupBy === "system" ? "system names" : "team names",
    repos: "repo names",
    prs: "PRs",
    botPrs: "bot PRs",
    vulns: "vulnerabilities",
    dependencies: "dependencies",
  })[category]

/** The team or system a repo is listed under, depending on the grouping. */
const groupKeyOf = (repo: Repo, groupBy: Filter["groupBy"]) =>
  (groupBy === "system" ? repo.system : repo.responsible) ?? "Unknown"

/** The repo name in the `?selectedRepo=<name>` deep link, if any. */
export const selectedRepoNameFromUrl = (): string | null =>
  new URLSearchParams(location.search).get("selectedRepo") || null

interface Props {
  data: WebappData
  filter: Filter
  sidebarCollapsed: boolean
  onSidebarCollapsedChange: (collapsed: boolean) => void
}

export const DataList: React.FC<Props> = ({
  data,
  filter,
  sidebarCollapsed,
  onSidebarCollapsedChange,
}) => {
  const [state, dispatch] = React.useReducer(filterReducer, filter)
  // Initialise the selected repo from the `?selectedRepo=<name>` URL param so
  // the detail sidebar is deep-linkable. Matched by repo name, not id.
  const [selectedRepoId, setSelectedRepoId] = React.useState<string | null>(
    () => {
      const name = selectedRepoNameFromUrl()
      if (name == null) return null
      return data.repos.find((r) => r.name === name)?.id ?? null
    },
  )

  const selectedRepo = React.useMemo(
    () => data.repos.find((r) => r.id === selectedRepoId) ?? null,
    [data.repos, selectedRepoId],
  )

  // The filter sidebar collapses while the detail panel is open, then returns
  // to how it was before the panel opened.
  const [sidebarCollapsedBeforePanel, setSidebarCollapsedBeforePanel] =
    React.useState(false)

  const selectRepo = (id: string | null) => {
    if (selectedRepoId == null && id != null) {
      setSidebarCollapsedBeforePanel(sidebarCollapsed)
      onSidebarCollapsedChange(true)
    } else if (selectedRepoId != null && id == null) {
      onSidebarCollapsedChange(sidebarCollapsedBeforePanel)
    }
    setSelectedRepoId(id)
  }

  const handleSelectRepo = (repo: Repo) =>
    selectRepo(repo.id === selectedRepoId ? null : repo.id)

  React.useEffect(() => {
    const parts = [toQueryString(state)].filter(Boolean)
    if (selectedRepo) {
      parts.push(`selectedRepo=${encodeURIComponent(selectedRepo.name)}`)
    }
    const queryString = parts.join("&")
    history.replaceState(null, "", queryString ? `?${queryString}` : "/")
  }, [state, selectedRepo])

  const searchTerms = React.useMemo(
    () => parseQuery(state.search),
    [state.search],
  )
  const searchMatches = React.useMemo(
    () =>
      searchTerms == null
        ? null
        : new Map(
            data.repos.map((repo) => [
              repo.id,
              searchRepo(searchTerms, repo, groupKeyOf(repo, state.groupBy)),
            ]),
          ),
    [searchTerms, data.repos, state.groupBy],
  )
  const search: RepoSearch | null =
    searchMatches == null
      ? null
      : { matches: searchMatches, filter: state.searchCategory }

  const matchesSearch = (repo: Repo) => {
    if (search == null) return true
    const matches = search.matches.get(repo.id)
    return matches != null && hasMatches(matches, search.filter)
  }

  const sidebarFilteredRepos = data.repos.filter((repo) =>
    passesRepoFilters(state, repo),
  )
  const filteredRepos = sidebarFilteredRepos.filter(matchesSearch)

  const byResponsible = groupBy(
    filteredRepos,
    (it) => it.responsible ?? "Unknown",
  )

  const bySystem = groupBy(filteredRepos, (it) => it.system ?? "Unknown")

  const allByResponsible = React.useMemo(
    () => groupBy(data.repos, (it) => it.responsible ?? "Unknown"),
    [data.repos],
  )

  const allBySystem = React.useMemo(
    () => groupBy(data.repos, (it) => it.system ?? "Unknown"),
    [data.repos],
  )

  const createOnCheckHandler = (prop: BooleanFilterKey) => () =>
    dispatch({
      type: FilterActionType.TOGGLE_BOOLEAN,
      prop,
    })

  const formatLocalTimestamp = (timestamp: string) => {
    const d = new Date(timestamp)
    const pad = (n: number) => String(n).padStart(2, "0")
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  }

  const activeStats = React.useMemo(
    () => groupStats(data.repos, (repo) => groupKeyOf(repo, state.groupBy)),
    [data.repos, state.groupBy],
  )
  const activeGrouped =
    state.groupBy === "system" ? bySystem : byResponsible
  const activeAllGrouped =
    state.groupBy === "system" ? allBySystem : allByResponsible

  const groupKeys = activeStats.map((row) => row.groupKey)
  const { teams: chosenTeams, all: allTeamsSelected } = effectiveTeams(
    state.selectedTeams,
    groupKeys,
  )

  const visibleTeams = (
    allTeamsSelected
      ? Object.keys(activeGrouped)
      : chosenTeams.filter((t) => t in activeGrouped)
  ).sort((a, b) => a.localeCompare(b))

  const inSelectedTeams = (repo: Repo) =>
    allTeamsSelected || chosenTeams.includes(groupKeyOf(repo, state.groupBy))
  const repoFiltersActive = REPO_FILTERS.some((filter) => state[filter.key])

  // Each team, filter and search category counts the repos (or matches) it
  // would show, given every other active choice.
  const teamCounts = countBy(filteredRepos, (repo) =>
    groupKeyOf(repo, state.groupBy),
  )
  const scopedRepos = data.repos.filter(
    (repo) => matchesSearch(repo) && inSelectedTeams(repo),
  )
  const filterCounts = Object.fromEntries(
    REPO_FILTERS.map((filter) => [
      filter.key,
      scopedRepos.filter(filter.test).length,
    ]),
  ) as Record<RepoFilterKey, number>
  const shownCount = filteredRepos.filter(inSelectedTeams).length

  const searchCounts =
    searchMatches == null
      ? null
      : countByCategory(
          sidebarFilteredRepos
            .filter(inSelectedTeams)
            .flatMap((repo) => searchMatches.get(repo.id) ?? []),
        )

  const groupSections: GroupSection[] =
    state.groupBy === "system"
      ? [
          {
            label: "Liflig",
            keys: groupKeys.filter((key) => key.startsWith(LIFLIG_PREFIX)),
          },
          {
            label: "Customer",
            keys: groupKeys.filter((key) => !key.startsWith(LIFLIG_PREFIX)),
          },
        ]
      : [{ label: null, keys: groupKeys }]

  const setTeams = (teams: string[]) =>
    dispatch({ type: FilterActionType.SET_TEAMS, teams })
  const clickTeam = (team: string) =>
    setTeams(toggleTeam(chosenTeams, team, allTeamsSelected))

  const searchInputRef = React.useRef<HTMLInputElement>(null)

  // Keyboard: "/" focuses the search; j and k move the focus through the
  // repos in table order, leaving the detail panel as it is.
  const onKeyDown = React.useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || isEditable(e.target)) return
    if (e.key === "/") {
      e.preventDefault()
      searchInputRef.current?.focus()
      return
    }
    if (e.key !== "j" && e.key !== "k") return
    const rows = [
      ...document.querySelectorAll<HTMLElement>(".main-content tr[data-row-key]"),
    ]
    if (rows.length === 0) return
    e.preventDefault()
    const focused = rows.indexOf(document.activeElement as HTMLElement)
    const at =
      focused !== -1
        ? focused
        : rows.findIndex((row) => row.dataset.rowKey === selectedRepoId)
    const step = e.key === "j" ? 1 : -1
    const next =
      at === -1
        ? rows[step === 1 ? 0 : rows.length - 1]
        : rows[Math.min(Math.max(at + step, 0), rows.length - 1)]
    next.focus({ preventScroll: true })
    next.scrollIntoView({ block: "nearest" })
  })
  React.useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyDown(e)
    window.addEventListener("keydown", listener)
    return () => window.removeEventListener("keydown", listener)
  }, [])

  // Closing from the panel hands focus back to the repo's row.
  const closePanel = () => {
    const closedId = selectedRepoId
    const focusInPanel =
      document.activeElement === document.body ||
      document.activeElement?.closest(".repo-sidebar") != null
    selectRepo(null)
    if (closedId != null && focusInPanel) {
      document
        .querySelector<HTMLElement>(
          `.main-content tr[data-row-key="${CSS.escape(closedId)}"]`,
        )
        ?.focus({ preventScroll: true })
    }
  }

  const summarySearch: SummaryPart | null =
    search == null
      ? null
      : {
          label: (
            <>
              “{state.search.trim()}”
              {state.searchCategory !== "all" &&
                ` in ${categoryPhrase(state.searchCategory, state.groupBy)}`}
            </>
          ),
          removeLabel: "Clear the search",
          onRemove: () =>
            dispatch({ type: FilterActionType.SET_SEARCH, search: "" }),
        }

  const sidebarEl = React.useMemo(() => document.getElementById("sidebar-filters"), [])
  const footerEl = React.useMemo(() => document.getElementById("sidebar-footer"), [])
  const statusEl = React.useMemo(() => document.getElementById("topbar-status"), [])

  return (
    <>
      {sidebarEl && createPortal(
        <>
          <div className="filter-group">
            <span className="filter-group-label">Grouping</span>
            <div className="team-grid">
              <button
                type="button"
                className={`team-btn${state.groupBy === "responsible" ? " team-btn-active" : ""}`}
                aria-pressed={state.groupBy === "responsible"}
                onClick={() =>
                  dispatch({
                    type: FilterActionType.SET_GROUP_BY,
                    groupBy: "responsible",
                  })
                }
              >
                Responsible
              </button>
              <button
                type="button"
                className={`team-btn${state.groupBy === "system" ? " team-btn-active" : ""}`}
                aria-pressed={state.groupBy === "system"}
                onClick={() =>
                  dispatch({
                    type: FilterActionType.SET_GROUP_BY,
                    groupBy: "system",
                  })
                }
              >
                System
              </button>
            </div>
          </div>
          <TeamSelector
            title={state.groupBy === "system" ? "Systems" : "Teams"}
            rows={activeStats}
            sections={groupSections}
            matching={teamCounts}
            filtered={search != null || repoFiltersActive}
            allSelected={allTeamsSelected}
            isSelected={(key) => !allTeamsSelected && chosenTeams.includes(key)}
            onToggle={clickTeam}
            onToggleSection={(keys) =>
              setTeams(toggleSection(chosenTeams, keys, allTeamsSelected))
            }
            onSelectAll={() => setTeams([])}
          />
          <div className="filter-group">
            <span className="filter-group-label">Show repos with any of</span>
            {REPO_FILTERS.map((filter) => (
              <Checkbox
                key={filter.key}
                checked={state[filter.key]}
                onCheck={createOnCheckHandler(filter.key)}
                icon={FILTER_ICONS[filter.key]}
                count={filterCounts[filter.key]}
              >
                {filter.label}
              </Checkbox>
            ))}
          </div>
          {ENABLE_SORT_BY_RENOVATE_DAYS && (
            <div className="filter-group">
              <span className="filter-group-label">Sort</span>
              <Checkbox
                checked={state.sortByRenovateDays}
                onCheck={createOnCheckHandler("sortByRenovateDays")}
              >
                Sort by Renovate days
              </Checkbox>
            </div>
          )}
          {ENABLE_GLOBAL_STATS && <GlobalStats repos={data.repos} />}
        </>,
        sidebarEl,
      )}
      {statusEl && createPortal(
        <span title={`Data collected ${formatLocalTimestamp(data.aggregatedAt)}`}>
          Updated {formatDistance(data.aggregatedAt, new Date(), { addSuffix: true })}
        </span>,
        statusEl,
      )}
      {footerEl && createPortal(
        <>
          <p className="timestamps shortcuts">
            <span>
              <kbd>/</kbd> search
            </span>
            <span>
              <kbd>j</kbd> <kbd>k</kbd> move
            </span>
            <span>
              <kbd>Enter</kbd> open
            </span>
            <span>
              <kbd>Esc</kbd> close
            </span>
          </p>
          <p className="timestamps">
            Build: <a href={`https://github.com/capralifecycle/liflig-repo-metrics/commit/${build}`}>{build}</a>
          </p>
        </>,
        footerEl,
      )}
      <SearchBar
        inputRef={searchInputRef}
        value={state.search}
        onChange={(value) =>
          dispatch({ type: FilterActionType.SET_SEARCH, search: value })
        }
        counts={searchCounts}
        groupLabel={state.groupBy === "system" ? "Systems" : "Teams"}
        category={state.searchCategory}
        onCategoryChange={(category) =>
          dispatch({ type: FilterActionType.SET_SEARCH_CATEGORY, category })
        }
      >
        <FilterSummary
          shown={shownCount}
          total={data.repos.length}
          search={summarySearch}
          teams={
            allTeamsSelected
              ? []
              : chosenTeams.map(
                  (team): SummaryPart => ({
                    label: team,
                    removeLabel: `Remove ${team}`,
                    onRemove: () =>
                      setTeams(chosenTeams.filter((it) => it !== team)),
                  }),
                )
          }
          filters={REPO_FILTERS.filter((filter) => state[filter.key]).map(
            (filter): SummaryPart => ({
              label: filter.phrase,
              removeLabel: `Remove the ${filter.label} filter`,
              onRemove: createOnCheckHandler(filter.key),
            }),
          )}
          onClearAll={() =>
            dispatch({ type: FilterActionType.CLEAR_FILTERS })
          }
        />
      </SearchBar>
      {!visibleTeams.some((key) => activeGrouped[key]) && (
        <p className="empty-state">
          {search != null
            ? `No matches for “${state.search.trim()}”${repoFiltersActive || !allTeamsSelected ? " with the current filters" : ""}.`
            : "No repos match the current filters."}
        </p>
      )}
      {visibleTeams.map((groupKey) => {
        const repos = activeGrouped[groupKey]
        if (!repos) return null
        return (
          <React.Fragment key={groupKey}>
            <SectionHeader
              id={sectionId(groupKey)}
              responsible={groupKey}
              nameRanges={
                search != null && shows(search.filter, "group")
                  ? (search.matches.get(repos[0].id)?.group?.ranges ?? null)
                  : null
              }
              repos={repos}
              allRepos={activeAllGrouped[groupKey] ?? repos}
              aggregatedAt={data.aggregatedAt}
            />
            <DataGroup
              labelledBy={sectionId(groupKey)}
              repos={repos}
              sortByRenovateDays={state.sortByRenovateDays}
              search={search}
              selectedRepoId={selectedRepoId ?? undefined}
              onSelectRepo={handleSelectRepo}
            />
          </React.Fragment>
        )
      })}
      <RepoSidebar repo={selectedRepo} onClose={closePanel} />
    </>
  )
}

/** Systems named with this prefix are Liflig's own; the rest are customers'. */
const LIFLIG_PREFIX = "liflig-"

const sectionId = (groupKey: string) =>
  `section-${groupKey.replace(/[^\w-]/g, "-")}`

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))


const SectionHeader: React.FC<{
  id: string
  responsible: string
  /** Spans of the name to highlight as search matches. */
  nameRanges: readonly MatchRange[] | null
  repos: Repo[]
  allRepos: Repo[]
  aggregatedAt: string
}> = ({ id, responsible, nameRanges, repos, allRepos, aggregatedAt }) => {
  const updates = sumBy(
    repos,
    (it) =>
      (it.metrics.github.availableUpdates ?? []).flatMap((c) =>
        c.isActionable ? c.updates : [],
      ).length,
  )
  const prs = sumBy(repos, (it) => it.metrics.github.prs.filter((p) => !isBotPr(p)).length)
  const botPrs = sumBy(repos, (it) => it.metrics.github.prs.filter((p) => isBotPr(p)).length)

  return (
    <div className="section-header">
      <div className="section-title-row">
        <h2 id={id}>
          <Highlight text={responsible} ranges={nameRanges} />
        </h2>
        <CopySummaryButton repos={allRepos} team={responsible} aggregatedAt={aggregatedAt} />
      </div>
      <div className="section-stats">
        <span className="section-badge">{plural(repos.length, "repo", "repos")}</span>
        <span
          className={`section-badge ${updates > 0 ? "badge-renovate" : "badge-ok"}`}
          title="Actionable dependency updates on Renovate's dependency dashboards"
        >
          {plural(updates, "update", "updates")}
        </span>
        <span className={`section-badge ${prs > 0 ? "badge-pr" : "badge-ok"}`}>
          {plural(prs, "PR", "PRs")}
        </span>
        <span className={`section-badge ${botPrs > 0 ? "badge-pr" : "badge-ok"}`}>
          {plural(botPrs, "bot PR", "bot PRs")}
        </span>
      </div>
    </div>
  )
}

const GlobalStats: React.FC<{ repos: Repo[] }> = ({ repos }) => {
  const totalRepos = repos.length
  const totalPrs = sumBy(repos, (r) => r.metrics.github.prs.length)
  const totalUpdates = sumBy(
    repos,
    (r) =>
      (r.metrics.github.availableUpdates ?? []).flatMap((c) =>
        c.isActionable ? c.updates : [],
      ).length,
  )
  const aikidoVul = sumBy(repos, (r) => r.metrics.aikido.issues.length)
  const actionable = repos.filter((r) => isActionableRepo(r.metrics)).length
  const vulnerable = repos.filter(
    (r) => r.metrics.aikido.issues.length > 0,
  ).length

  return (
    <div className="filter-group">
      <span className="filter-group-label">Global Stats</span>
      <div className="global-stats">
        <div className="global-stat">
          <span className="global-stat-value">{totalRepos}</span>
          <span className="global-stat-label">repos</span>
        </div>
        <div className="global-stat">
          <span className="global-stat-value">{actionable}</span>
          <span className="global-stat-label">with updates/bot PRs</span>
        </div>
        <div className="global-stat">
          <span className="global-stat-value">{totalPrs}</span>
          <span className="global-stat-label">PRs</span>
        </div>
        <div className="global-stat">
          <span className="global-stat-value">{totalUpdates}</span>
          <span className="global-stat-label">updates</span>
        </div>
        <div className="global-stat stat-danger">
          <span className="global-stat-value">{vulnerable}</span>
          <span className="global-stat-label">vulnerable repos</span>
        </div>
        <div className="global-stat stat-danger">
          <span className="global-stat-value">{aikidoVul}</span>
          <span className="global-stat-label">vulnerabilities</span>
        </div>
      </div>
    </div>
  )
}

const CopySummaryButton: React.FC<{
  repos: Repo[]
  team: string
  aggregatedAt: string
}> = ({ repos, team, aggregatedAt }) => {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = () => {
    const md = buildMarkdownSummary({ repos, team, aggregatedAt })
    navigator.clipboard.writeText(md).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const label = copied ? "Copied" : `Copy ${team} summary as Markdown`
  return (
    <button
      type="button"
      className="copy-summary-btn"
      onClick={handleCopy}
      aria-label={label}
      title={label}
    >
      {copied ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  )
}
