import type { Repo } from "@liflig/repo-metrics-repo-collector-types"
import { groupBy } from "lodash-es"
import { isBotPr } from "./prUtils"

/** Totals for one team or system, for the sidebar overview. */
export interface GroupStats {
  groupKey: string
  repos: number
  prs: number
  botPrs: number
  vulns: number
  /** Critical and high vulnerabilities, the ones to act on first. */
  severeVulns: number
}

export function groupStats(
  repos: readonly Repo[],
  keyOf: (repo: Repo) => string,
): GroupStats[] {
  return Object.entries(groupBy(repos, keyOf))
    .map(([groupKey, members]) => {
      const prs = members.flatMap((it) => it.metrics.github.prs)
      const issues = members.flatMap((it) => it.metrics.aikido.issues)
      return {
        groupKey,
        repos: members.length,
        prs: prs.filter((pr) => !isBotPr(pr)).length,
        botPrs: prs.filter(isBotPr).length,
        vulns: issues.length,
        severeVulns: issues.filter(
          (it) => it.severity === "critical" || it.severity === "high",
        ).length,
      }
    })
    .sort((a, b) => a.groupKey.localeCompare(b.groupKey))
}
