import type { Repo } from "@liflig/repo-metrics-repo-collector-types"
import { isEqual } from "lodash-es"
import { isBotPr } from "./prUtils"
import { type CategoryFilter, parseCategoryFilter } from "./search"

export const ENABLE_SORT_BY_RENOVATE_DAYS = false
export const ENABLE_GLOBAL_STATS = false

export interface Filter
  extends Record<string, boolean | string | string[] | number> {
  showOnlyWithPrs: boolean
  showOnlyWithBotPrs: boolean
  showOnlyWithVulns: boolean
  showOnlyMissingCoverage: boolean
  sortByRenovateDays: boolean
  selectedTeams: string[]
  /** Free-text search across repos, PRs, vulnerabilities and dependencies. */
  search: string
  /** Which category of search matches to show. */
  searchCategory: CategoryFilter
  groupBy: "responsible" | "system"
}

export const defaultValues: Filter = {
  showOnlyWithPrs: false,
  showOnlyWithBotPrs: false,
  showOnlyWithVulns: false,
  showOnlyMissingCoverage: false,
  sortByRenovateDays: false,
  selectedTeams: [],
  search: "",
  searchCategory: "all",
  groupBy: "responsible",
}

const BOOLEAN_KEYS = [
  "showOnlyWithPrs",
  "showOnlyWithBotPrs",
  "showOnlyWithVulns",
  "showOnlyMissingCoverage",
  "sortByRenovateDays",
] as const

export type BooleanFilterKey = (typeof BOOLEAN_KEYS)[number]

/**
 * Reads a filter from a URL query string. Keys it does not know, such as the
 * selected repo, are left to their readers; invalid values keep the default.
 */
export function parseFilter(query: string): Filter {
  const params = new URLSearchParams(query)
  const filter: Filter = { ...defaultValues }
  for (const key of BOOLEAN_KEYS) filter[key] = params.get(key) === "true"
  filter.search = params.get("search") ?? defaultValues.search
  filter.searchCategory = parseCategoryFilter(
    params.get("searchCategory") ?? "",
  )
  filter.selectedTeams = (params.get("selectedTeams") ?? "")
    .split(",")
    .filter(Boolean)
  const groupBy = params.get("groupBy")
  filter.groupBy =
    groupBy === "system" || groupBy === "responsible"
      ? groupBy
      : defaultValues.groupBy
  return filter
}

export const getFilterFromUrl = (): Filter => parseFilter(location.search)

/**
 * The selected teams that exist in the current grouping, and whether that
 * amounts to all of them: an empty, stale or complete selection does.
 */
export function effectiveTeams(
  selected: readonly string[],
  groupKeys: readonly string[],
): { teams: string[]; all: boolean } {
  const teams = selected.filter((key) => groupKeys.includes(key))
  return {
    teams,
    all: teams.length === 0 || teams.length === groupKeys.length,
  }
}

export type RepoFilterKey =
  | "showOnlyWithPrs"
  | "showOnlyWithBotPrs"
  | "showOnlyWithVulns"
  | "showOnlyMissingCoverage"

/** The "show repos with" filters. A repo passes when it has any checked one. */
export const REPO_FILTERS: {
  key: RepoFilterKey
  label: string
  /** The label as it reads mid-sentence: "with open PRs". */
  phrase: string
  test: (repo: Repo) => boolean
}[] = [
  {
    key: "showOnlyWithPrs",
    label: "Open PRs",
    phrase: "open PRs",
    test: (repo) => repo.metrics.github.prs.some((pr) => !isBotPr(pr)),
  },
  {
    key: "showOnlyWithBotPrs",
    label: "Bot PRs",
    phrase: "bot PRs",
    test: (repo) => repo.metrics.github.prs.some(isBotPr),
  },
  {
    key: "showOnlyWithVulns",
    label: "Vulnerabilities",
    phrase: "vulnerabilities",
    test: (repo) => repo.metrics.aikido.issues.length > 0,
  },
  {
    key: "showOnlyMissingCoverage",
    label: "No coverage",
    phrase: "no coverage",
    test: (repo) => repo.metrics.coverage == null,
  },
]

export const passesRepoFilters = (state: Filter, repo: Repo): boolean => {
  const checked = REPO_FILTERS.filter((filter) => state[filter.key])
  return checked.length === 0 || checked.some((filter) => filter.test(repo))
}

/**
 * The team selection after a team is clicked. From all teams, it narrows to
 * the clicked one; otherwise the team is toggled, and removing the last one
 * returns to all, which an empty selection means.
 */
export const toggleTeam = (
  selected: readonly string[],
  team: string,
  allSelected: boolean,
): string[] => {
  if (allSelected) return [team]
  return selected.includes(team)
    ? selected.filter((it) => it !== team)
    : [...selected, team]
}

/**
 * The selection after a section of groups (such as all customer systems) is
 * clicked: from all it narrows to the section; a fully selected section is
 * removed, and a partly selected one is completed.
 */
export const toggleSection = (
  selected: readonly string[],
  section: readonly string[],
  allSelected: boolean,
): string[] => {
  if (allSelected) return [...section]
  if (section.every((key) => selected.includes(key))) {
    return selected.filter((key) => !section.includes(key))
  }
  return [...selected, ...section.filter((key) => !selected.includes(key))]
}

export const toQueryString = (state: Filter): string => {
  return Object.keys(defaultValues)
    .filter((k) => !isEqual(defaultValues[k], state[k]))
    .map((k) => {
      const curParamValue = state[k]
      return `${k}=${encodeURIComponent(curParamValue.toString())}`
    })
    .join("&")
}
