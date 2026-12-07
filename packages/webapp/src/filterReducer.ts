import type { BooleanFilterKey, Filter } from "./filter"
import type { CategoryFilter } from "./search"

export enum FilterActionType {
  TOGGLE_BOOLEAN = "toggle_boolean",
  SET_TEAMS = "set_teams",
  SET_SEARCH = "set_search",
  SET_SEARCH_CATEGORY = "set_search_category",
  SET_GROUP_BY = "set_group_by",
  CLEAR_FILTERS = "clear_filters",
}

export type FilterAction =
  | { type: FilterActionType.TOGGLE_BOOLEAN; prop: BooleanFilterKey }
  | { type: FilterActionType.SET_TEAMS; teams: string[] }
  | { type: FilterActionType.SET_SEARCH; search: string }
  | { type: FilterActionType.SET_SEARCH_CATEGORY; category: CategoryFilter }
  | { type: FilterActionType.SET_GROUP_BY; groupBy: Filter["groupBy"] }
  | { type: FilterActionType.CLEAR_FILTERS }

export function filterReducer(state: Filter, action: FilterAction): Filter {
  switch (action.type) {
    case FilterActionType.TOGGLE_BOOLEAN:
      return { ...state, [action.prop]: !state[action.prop] }

    case FilterActionType.SET_TEAMS:
      return { ...state, selectedTeams: action.teams }

    case FilterActionType.SET_SEARCH:
      return {
        ...state,
        search: action.search,
        // A cleared search starts the next one across all categories.
        searchCategory:
          action.search.trim() === "" ? "all" : state.searchCategory,
      }

    case FilterActionType.SET_SEARCH_CATEGORY:
      return { ...state, searchCategory: action.category }

    case FilterActionType.SET_GROUP_BY:
      return action.groupBy === state.groupBy
        ? state
        : // Selected teams name the other grouping's groups, so they go.
          { ...state, groupBy: action.groupBy, selectedTeams: [] }

    case FilterActionType.CLEAR_FILTERS:
      return {
        ...state,
        search: "",
        searchCategory: "all",
        selectedTeams: [],
        showOnlyWithPrs: false,
        showOnlyWithBotPrs: false,
        showOnlyWithVulns: false,
        showOnlyMissingCoverage: false,
      }
  }
}
