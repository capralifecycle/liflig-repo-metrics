import { isEqual } from "lodash-es"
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

// Parse URL parameters and turn into a filter object.
// Any parameter not specified in the URL assumes a default value
export const getFilterFromUrl = (): Filter =>
  [...new URLSearchParams(location.search)].reduce(
    (acc, [k, v]) => Object.assign(acc, parseUrlFilterField(k, v)),
    Object.assign({}, defaultValues),
  )

const parseUrlFilterField = (key: string, value: string) => {
  const keyValueFields = ["search", "groupBy"]

  if (key === "searchCategory") {
    return { [key]: parseCategoryFilter(value) }
  }

  if (key === "selectedTeams") {
    return {
      [key]: value.split(",").filter(Boolean),
    }
  }

  // Attributes with only one value
  if (keyValueFields.includes(key)) {
    return {
      [key]: value,
    }
  }

  // Boolean attributes

  return {
    [key]: true,
  }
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
