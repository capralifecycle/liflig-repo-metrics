import { describe, expect, test } from "bun:test"
import type { AikidoSeverity } from "@liflig/repo-metrics-repo-collector-types"
import { severitySortKey } from "./severity"

const issues = (counts: Partial<Record<AikidoSeverity, number>>) =>
  Object.entries(counts).flatMap(([severity, n]) =>
    Array.from({ length: n }, (_, idx) => ({
      groupId: idx,
      severity: severity as AikidoSeverity,
      type: "open_source",
      title: "",
    })),
  )

describe("severitySortKey", () => {
  test("ranks by the most severe level first, however many lower ones there are", () => {
    expect(severitySortKey(issues({ high: 1 }))).toBeGreaterThan(
      severitySortKey(issues({ medium: 12, low: 40 })),
    )
    expect(severitySortKey(issues({ critical: 1 }))).toBeGreaterThan(
      severitySortKey(issues({ high: 999 })),
    )
  })

  test("breaks ties with the next level down", () => {
    expect(severitySortKey(issues({ high: 2, low: 1 }))).toBeGreaterThan(
      severitySortKey(issues({ high: 2 })),
    )
    expect(severitySortKey(issues({}))).toBe(0)
  })
})
