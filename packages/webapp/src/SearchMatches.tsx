import type { Repo } from "@liflig/repo-metrics-repo-collector-types"
import { formatDistance } from "date-fns"
import * as React from "react"
import { Highlight } from "./Highlight"
import { aikidoIssueUrl, repoBaseUrl } from "./Repo"
import {
  type CategoryFilter,
  LISTED_CATEGORIES,
  type RepoMatches,
  shows,
} from "./search"
import { AIKIDO_SEVERITY_ORDER } from "./severity"

const LABELS: Record<(typeof LISTED_CATEGORIES)[number], string> = {
  prs: "PRs",
  botPrs: "Bot PRs",
  vulns: "Vulnerabilities",
  dependencies: "Dependencies",
}

interface Props {
  repo: Repo
  matches: RepoMatches
  filter: CategoryFilter
}

/**
 * A repo's PR, vulnerability and dependency matches, listed by category in a
 * full-width row under the repo. Name and team matches are highlighted in
 * place instead.
 */
export const SearchMatches: React.FC<Props> = ({ repo, matches, filter }) => {
  const now = new Date()
  const base = repoBaseUrl(repo)

  const prItems = (prs: RepoMatches["prs"]) =>
    prs.map(({ item: pr, ranges }) => (
      <li key={pr.number}>
        <a href={`${base}/pull/${pr.number}`} target="_blank" rel="noreferrer">
          #{pr.number}
        </a>
        <Highlight text={pr.title} ranges={ranges} />
        <span className="search-match-meta">
          {pr.author} · {formatDistance(pr.createdAt, now, { addSuffix: true })}
        </span>
      </li>
    ))

  const items: Record<(typeof LISTED_CATEGORIES)[number], React.ReactNode[]> = {
    prs: prItems(matches.prs),
    botPrs: prItems(matches.botPrs),
    vulns: [...matches.vulns]
      .sort(
        (a, b) =>
          AIKIDO_SEVERITY_ORDER.indexOf(a.item.severity) -
            AIKIDO_SEVERITY_ORDER.indexOf(b.item.severity) ||
          a.item.title.localeCompare(b.item.title),
      )
      .map(({ item: issue, ranges }) => (
        <li key={issue.groupId}>
          <span className={`search-match-severity severity-${issue.severity}`}>
            {issue.severity}
          </span>
          <a
            href={aikidoIssueUrl(repo.metrics.aikido.repoId, issue.groupId)}
            target="_blank"
            rel="noreferrer"
          >
            <Highlight text={issue.title} ranges={ranges} />
          </a>
        </li>
      )),
    dependencies: matches.dependencies.map(({ item: dep, ranges }, idx) => (
      <li
        key={idx}
        className={dep.isActionable ? undefined : "search-match-muted"}
      >
        <Highlight text={dep.name} ranges={ranges} />
        <span className="search-match-meta">
          → {dep.toVersion} · {dep.categoryName}
        </span>
      </li>
    )),
  }

  return (
    <dl className="search-matches">
      {LISTED_CATEGORIES.filter(
        (category) => shows(filter, category) && items[category].length > 0,
      ).map((category) => (
        <React.Fragment key={category}>
          <dt>{LABELS[category]}</dt>
          <dd>
            <ul>{items[category]}</ul>
          </dd>
        </React.Fragment>
      ))}
    </dl>
  )
}
