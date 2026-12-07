import { describe, expect, test } from "bun:test"
import type { Repo } from "@liflig/repo-metrics-repo-collector-types"
import {
  defaultValues,
  effectiveTeams,
  parseFilter,
  passesRepoFilters,
  toggleSection,
  toggleTeam,
  toQueryString,
} from "./filter"

describe("parseFilter", () => {
  test("reads the known keys and keeps defaults for the rest", () => {
    expect(
      parseFilter(
        "?search=aws%20cdk&searchCategory=vulns&selectedTeams=team-a,team-b&showOnlyWithPrs=true&groupBy=system",
      ),
    ).toEqual({
      ...defaultValues,
      search: "aws cdk",
      searchCategory: "vulns",
      selectedTeams: ["team-a", "team-b"],
      showOnlyWithPrs: true,
      groupBy: "system",
    })
  })

  test("ignores unknown keys and invalid values", () => {
    expect(
      parseFilter(
        "?selectedRepo=x&utm_source=y&groupBy=bogus&searchCategory=bogus&showOnlyWithPrs=false",
      ),
    ).toEqual(defaultValues)
  })

  test("round-trips a filter through toQueryString", () => {
    const filter = {
      ...defaultValues,
      search: "a&b c",
      searchCategory: "prs" as const,
      selectedTeams: ["team-a", "team-b"],
      showOnlyWithVulns: true,
      groupBy: "system" as const,
    }
    expect(parseFilter(`?${toQueryString(filter)}`)).toEqual(filter)
  })
})

describe("effectiveTeams", () => {
  const keys = ["team-a", "team-b", "team-c"]

  test("drops teams that the current grouping does not have", () => {
    expect(effectiveTeams(["team-a", "sys-x"], keys)).toEqual({
      teams: ["team-a"],
      all: false,
    })
  })

  test("treats an empty, stale or complete selection as all", () => {
    expect(effectiveTeams([], keys).all).toBe(true)
    expect(effectiveTeams(["sys-x"], keys).all).toBe(true)
    expect(effectiveTeams(["team-c", "team-a", "team-b"], keys).all).toBe(true)
  })
})

describe("toggleTeam", () => {
  test("narrows from all teams to the clicked one", () => {
    expect(toggleTeam([], "team-a", true)).toEqual(["team-a"])
    expect(toggleTeam(["team-a", "team-b"], "team-a", true)).toEqual(["team-a"])
  })

  test("adds a team that is not selected", () => {
    expect(toggleTeam(["team-a"], "team-b", false)).toEqual([
      "team-a",
      "team-b",
    ])
  })

  test("removes a selected team, returning to all when none is left", () => {
    expect(toggleTeam(["team-a", "team-b"], "team-a", false)).toEqual([
      "team-b",
    ])
    expect(toggleTeam(["team-a"], "team-a", false)).toEqual([])
  })
})

describe("toggleSection", () => {
  const section = ["sys-a", "sys-b"]

  test("narrows from all to the section", () => {
    expect(toggleSection([], section, true)).toEqual(["sys-a", "sys-b"])
  })

  test("adds the section's missing members", () => {
    expect(toggleSection(["sys-a", "other"], section, false)).toEqual([
      "sys-a",
      "other",
      "sys-b",
    ])
  })

  test("removes a fully selected section, returning to all when nothing is left", () => {
    expect(toggleSection(["sys-a", "sys-b", "other"], section, false)).toEqual([
      "other",
    ])
    expect(toggleSection(["sys-a", "sys-b"], section, false)).toEqual([])
  })
})

describe("passesRepoFilters", () => {
  const repo = (opts: { prs?: string[]; vulns?: number; coverage?: boolean }) =>
    ({
      metrics: {
        github: {
          prs: (opts.prs ?? []).map((author) => ({
            author,
            title: "",
            number: 1,
            createdAt: "",
          })),
        },
        aikido: { issues: Array.from({ length: opts.vulns ?? 0 }, () => ({})) },
        coverage: opts.coverage ? { percentage: 80 } : undefined,
      },
    }) as unknown as Repo

  test("passes every repo when no filter is on", () => {
    expect(passesRepoFilters(defaultValues, repo({}))).toBe(true)
  })

  test("passes a repo that has any of the checked properties", () => {
    const state = {
      ...defaultValues,
      showOnlyWithPrs: true,
      showOnlyWithVulns: true,
    }
    expect(passesRepoFilters(state, repo({ prs: ["alice"] }))).toBe(true)
    expect(passesRepoFilters(state, repo({ vulns: 2 }))).toBe(true)
    expect(
      passesRepoFilters(state, repo({ prs: ["renovate"], coverage: true })),
    ).toBe(false)
  })

  test("tells bot PRs from human ones", () => {
    const botOnly = { ...defaultValues, showOnlyWithBotPrs: true }
    expect(passesRepoFilters(botOnly, repo({ prs: ["renovate"] }))).toBe(true)
    expect(passesRepoFilters(botOnly, repo({ prs: ["alice"] }))).toBe(false)
  })

  test("finds repos without coverage", () => {
    const noCoverage = { ...defaultValues, showOnlyMissingCoverage: true }
    expect(passesRepoFilters(noCoverage, repo({}))).toBe(true)
    expect(passesRepoFilters(noCoverage, repo({ coverage: true }))).toBe(false)
  })
})
