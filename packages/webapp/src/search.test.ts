import { describe, expect, test } from "bun:test"
import type { Repo } from "@liflig/repo-metrics-repo-collector-types"
import {
  countByCategory,
  countMatches,
  hasListedMatches,
  hasMatches,
  matchText,
  parseCategoryFilter,
  parseQuery,
  searchRepo,
} from "./search"

describe("parseQuery", () => {
  test("returns null for blank input", () => {
    expect(parseQuery("")).toBeNull()
    expect(parseQuery("   ")).toBeNull()
  })

  test("splits on whitespace and lower-cases each term", () => {
    expect(parseQuery("  HTTP4k   Core ")).toEqual(["http4k", "core"])
  })
})

describe("parseCategoryFilter", () => {
  test("keeps a known category and falls back to all otherwise", () => {
    expect(parseCategoryFilter("vulns")).toBe("vulns")
    expect(parseCategoryFilter("bogus")).toBe("all")
    expect(parseCategoryFilter("")).toBe("all")
  })
})

describe("matchText", () => {
  const match = (query: string, text: string) =>
    matchText(parseQuery(query) ?? [], text)

  // biome-ignore format: one case per line keeps the table readable
  test.each([
    ["a substring, ignoring case", "HTTP4K", "org.http4k:http4k-core", [[4, 10]]],
    ["pieces that each start a word", "httpcore", "org.http4k:http4k-core", [[4, 8], [18, 22]]],
    ["pieces regardless of the term's punctuation", "http-core", "http4k-core", [[0, 4], [7, 11]]],
    ["pieces split at a letter-digit boundary", "http4kcore", "http4k-core", [[0, 6], [7, 11]]],
    ["pieces split at a camelCase hump", "fooqux", "fooBarQux", [[0, 3], [6, 9]]],
    ["a one-letter final piece", "httpc", "http4k-core", [[0, 4], [7, 8]]],
    ["every term, merging overlapping spans", "http http4k core", "http4k-core", [[0, 6], [7, 11]]],
  ])("matches %s", (_, query, text, expected) => {
    expect(match(query, text)).toEqual(expected as [number, number][])
  })

  // biome-ignore format: one case per line keeps the table readable
  test("keeps highlight offsets when lower-casing changes a letter's length", () => {
    expect(match("core", "İstanbul core")).toEqual([[9, 13]])
    expect(match("İstanbul", "İstanbul core")).toEqual([[0, 8]])
  })

  test("gives up quickly on a long term that almost matches many word starts", () => {
    const text = Array.from({ length: 80 }, () => "aa").join(" ")
    expect(match("aaaaaaaaaaaaaaaaaab", text)).toBeNull()
  })

  test.each([
    ["pieces that start mid-word", "ttpore", "http4k-core"],
    ["scattered one-letter pieces", "kotlin", "Keep old tooling in line"],
    ["pieces out of order", "corehttp", "http4k-core"],
    ["when any term fails", "http4k spring", "org.http4k:http4k-core"],
    ["pieces for a term shorter than five letters", "albe", "alpha-beta"],
  ])("rejects %s", (_, query, text) => {
    expect(match(query, text)).toBeNull()
  })
})

describe("searchRepo", () => {
  const repo = {
    id: "acme/billing-service",
    org: "acme",
    name: "billing-service",
    metrics: {
      github: {
        prs: [
          {
            number: 1,
            author: "alice",
            title: "Add kotlin coroutines",
            createdAt: "2026-01-01",
          },
          {
            number: 2,
            author: "renovate",
            title: "Update kotlin to v2",
            createdAt: "2026-01-02",
          },
        ],
        availableUpdates: [
          {
            categoryName: "Pending",
            isActionable: true,
            updates: [
              {
                name: "org.jetbrains.kotlin:kotlin-stdlib",
                toVersion: "2.1.0",
              },
            ],
          },
        ],
      },
      aikido: {
        enabled: true,
        repoId: 1,
        ignoredCount: 0,
        issues: [
          {
            groupId: 7,
            severity: "high",
            type: "open_source",
            title: "kotlin-stdlib",
          },
        ],
      },
    },
  } as unknown as Repo

  test("sorts matches into categories, separating bot PRs", () => {
    const matches = searchRepo(["kotlin"], repo, "team-payments")
    expect(matches.group).toBeNull()
    expect(matches.repos).toBeNull()
    expect(matches.prs.map((m) => m.item.number)).toEqual([1])
    expect(matches.botPrs.map((m) => m.item.number)).toEqual([2])
    expect(matches.vulns.map((m) => m.item.groupId)).toEqual([7])
    expect(matches.dependencies.map((m) => m.item.toVersion)).toEqual(["2.1.0"])
  })

  test("matches the name of the repo's team or system", () => {
    const matches = searchRepo(["payments"], repo, "team-payments")
    expect(matches.group).toEqual({ name: "team-payments", ranges: [[5, 13]] })
    expect(hasMatches(matches, "group")).toBe(true)
    expect(hasMatches(matches, "repos")).toBe(false)
  })

  test("counts and filters by category", () => {
    const matches = searchRepo(["billing"], repo, "team-payments")
    expect(countMatches(matches, "repos")).toBe(1)
    expect(countMatches(matches, "prs")).toBe(0)
    expect(hasMatches(matches, "all")).toBe(true)
    expect(hasMatches(matches, "repos")).toBe(true)
    expect(hasMatches(matches, "vulns")).toBe(false)
  })

  test("lists PR, vulnerability and dependency matches, not name or team matches", () => {
    expect(
      hasListedMatches(searchRepo(["kotlin"], repo, "team-x"), "all"),
    ).toBe(true)
    expect(
      hasListedMatches(searchRepo(["kotlin"], repo, "team-x"), "repos"),
    ).toBe(false)
    expect(
      hasListedMatches(searchRepo(["kotlin"], repo, "team-x"), "botPrs"),
    ).toBe(true)
    expect(
      hasListedMatches(searchRepo(["stdlib"], repo, "team-x"), "dependencies"),
    ).toBe(true)
    expect(
      hasListedMatches(searchRepo(["coroutines"], repo, "team-x"), "botPrs"),
    ).toBe(false)
    expect(
      hasListedMatches(searchRepo(["billing"], repo, "team-x"), "all"),
    ).toBe(false)
    expect(hasListedMatches(searchRepo(["team"], repo, "team-x"), "all")).toBe(
      false,
    )
  })

  test("totals matches per category across repos, counting each team once", () => {
    const counts = countByCategory([
      searchRepo(["kotlin"], repo, "team-payments"),
      searchRepo(["billing"], repo, "team-payments"),
      searchRepo(["team"], repo, "team-payments"),
      searchRepo(["team"], repo, "team-payments"),
      searchRepo(["team"], repo, "team-ledger"),
    ])
    expect(counts).toEqual({
      group: 2,
      repos: 1,
      prs: 1,
      botPrs: 1,
      vulns: 1,
      dependencies: 1,
    })
  })
})
