import type {
  AikidoSeverity,
  Metrics,
} from "@liflig/repo-metrics-repo-collector-types"

type AikidoIssue = Metrics["aikido"]["issues"][number]

export const AIKIDO_SEVERITY_ORDER: AikidoSeverity[] = [
  "critical",
  "high",
  "medium",
  "low",
]

export function severityCounts(
  issues: readonly AikidoIssue[],
): Record<AikidoSeverity, number> {
  const counts: Record<AikidoSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  }
  for (const issue of issues) counts[issue.severity]++
  return counts
}

/**
 * A sort key ranking by critical count, then high, medium and low; exact while
 * every count stays below 1000.
 */
export function severitySortKey(issues: readonly AikidoIssue[]): number {
  const c = severityCounts(issues)
  return ((c.critical * 1000 + c.high) * 1000 + c.medium) * 1000 + c.low
}
