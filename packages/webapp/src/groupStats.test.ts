import { describe, expect, test } from "bun:test"
import type { Repo } from "@liflig/repo-metrics-repo-collector-types"
import { groupStats } from "./groupStats"

const repo = (team: string, authors: string[], severities: string[]) =>
  ({
    responsible: team,
    metrics: {
      github: { prs: authors.map((author) => ({ author })) },
      aikido: { issues: severities.map((severity) => ({ severity })) },
    },
  }) as unknown as Repo

describe("groupStats", () => {
  test("totals PRs, bot PRs and vulnerabilities per group, sorted by name", () => {
    const stats = groupStats(
      [
        repo("team-b", ["alice", "renovate"], ["critical", "low"]),
        repo(
          "team-a",
          ["renovate", "dependabot"],
          ["high", "medium", "medium"],
        ),
        repo("team-b", [], ["high"]),
      ],
      (it) => it.responsible ?? "Unknown",
    )
    expect(stats).toEqual([
      {
        groupKey: "team-a",
        repos: 1,
        prs: 0,
        botPrs: 2,
        vulns: 3,
        severeVulns: 1,
      },
      {
        groupKey: "team-b",
        repos: 2,
        prs: 1,
        botPrs: 1,
        vulns: 3,
        severeVulns: 2,
      },
    ])
  })
})
