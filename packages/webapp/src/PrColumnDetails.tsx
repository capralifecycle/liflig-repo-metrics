import type { Metrics } from "@liflig/repo-metrics-repo-collector-types"
import { formatDistance } from "date-fns"
import type * as React from "react"
import { Highlight } from "./Highlight"
import type { Match } from "./search"

type Pr = Metrics["github"]["prs"][number]

interface Props {
  prs: Pr[]
  repoBaseUrl: string
  /** PRs matching the search, listed in place of the count when non-empty. */
  matches: Match<Pr>[]
}

export const PrColumnDetails: React.FC<Props> = ({
  prs,
  repoBaseUrl,
  matches,
}) => {
  if (prs.length === 0) {
    return null
  }

  const now = new Date()

  if (matches.length > 0) {
    return (
      <ul className="detail-list">
        {matches.map(({ item: pr, ranges }, idx) => (
          <li key={pr.number} className="detail-item">
            <span className="detail-index">{idx + 1}</span>
            <a href={`${repoBaseUrl}/pull/${pr.number}`}>#{pr.number}</a>{" "}
            <Highlight text={pr.title} ranges={ranges} />
            <span className="detail-meta">
              {" "}· {pr.author} · {formatDistance(pr.createdAt, now, { addSuffix: true })}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  return <b>{prs.length}</b>
}
