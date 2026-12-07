import { describe, expect, test } from "bun:test"
import { defaultValues } from "./filter"
import { FilterActionType, filterReducer } from "./filterReducer"

describe("filterReducer", () => {
  const busy = {
    ...defaultValues,
    search: "jackson",
    searchCategory: "vulns" as const,
    selectedTeams: ["team-a"],
    showOnlyWithPrs: true,
    showOnlyMissingCoverage: true,
    groupBy: "system" as const,
  }

  test("clearing filters resets search, teams and repo filters but keeps the grouping", () => {
    expect(
      filterReducer(busy, { type: FilterActionType.CLEAR_FILTERS }),
    ).toEqual({ ...defaultValues, groupBy: "system" })
  })

  test("emptying the search also resets its category", () => {
    const next = filterReducer(busy, {
      type: FilterActionType.SET_SEARCH,
      search: "  ",
    })
    expect(next.searchCategory).toBe("all")
  })

  test("switching the grouping clears the team selection, which names the other grouping's groups", () => {
    const next = filterReducer(busy, {
      type: FilterActionType.SET_GROUP_BY,
      groupBy: "responsible",
    })
    expect(next.groupBy).toBe("responsible")
    expect(next.selectedTeams).toEqual([])
  })

  test("keeps the team selection when the grouping does not change", () => {
    const next = filterReducer(busy, {
      type: FilterActionType.SET_GROUP_BY,
      groupBy: "system",
    })
    expect(next.selectedTeams).toEqual(["team-a"])
  })
})
