import type { Metrics, Repo } from "@liflig/repo-metrics-repo-collector-types"
import { isBotPr } from "./prUtils"

/** A matched span of text, as `[start, end)` character offsets. */
export type MatchRange = readonly [start: number, end: number]

type Pr = Metrics["github"]["prs"][number]
type Vulnerability = Metrics["aikido"]["issues"][number]

/** One update from a repo's Renovate dependency dashboard. */
export interface Dependency {
  name: string
  toVersion: string
  categoryName: string
  isActionable: boolean
}

export interface Match<T> {
  item: T
  ranges: MatchRange[]
}

/** Everything in one repo that matches a query, by category. */
export interface RepoMatches {
  /** The repo's team or system, whichever the table groups by, if it matches. */
  group: { name: string; ranges: MatchRange[] } | null
  /** The matching spans of the repo's name. */
  repos: MatchRange[] | null
  prs: Match<Pr>[]
  botPrs: Match<Pr>[]
  vulns: Match<Vulnerability>[]
  dependencies: Match<Dependency>[]
}

export type SearchCategory = keyof RepoMatches

export const SEARCH_CATEGORIES: readonly SearchCategory[] = [
  "group",
  "repos",
  "prs",
  "botPrs",
  "vulns",
  "dependencies",
]

/** Categories whose matches are listed under a repo's row, not highlighted in place. */
export const LISTED_CATEGORIES = [
  "prs",
  "botPrs",
  "vulns",
  "dependencies",
] as const

/** Which categories of matches to show: one, or `"all"`. */
export type CategoryFilter = SearchCategory | "all"

export function parseCategoryFilter(value: string): CategoryFilter {
  return (SEARCH_CATEGORIES as readonly string[]).includes(value)
    ? (value as SearchCategory)
    : "all"
}

/**
 * Splits search input into lower-cased terms, or returns null when it holds
 * none. A text matches only when every term does.
 */
export function parseQuery(input: string): string[] | null {
  const terms = lowerCase(input).split(/\s+/).filter(Boolean)
  return terms.length > 0 ? terms : null
}

/**
 * Lower-cases each UTF-16 unit on its own, so the result is as long as the
 * input and match offsets in it hold for the original ("İ" lower-cases to two
 * units as a whole).
 */
function lowerCase(text: string): string {
  let lower = ""
  for (let i = 0; i < text.length; i++) lower += text[i].toLowerCase()[0]
  return lower
}

/**
 * Fuzzy-matches terms against `text`, returning the spans to highlight, or
 * null when any term fails to match.
 *
 * A term matches as a case-insensitive substring. A term of at least five
 * letters may also match as pieces that each start a word, in order, ignoring
 * the term's punctuation: `httpcore` matches `http4k-core`. Every piece but the
 * last must be at least two characters, which keeps a term from matching
 * scattered initials in long titles.
 */
export function matchText(
  terms: readonly string[],
  text: string,
): MatchRange[] | null {
  const lower = lowerCase(text)
  const ranges: MatchRange[] = []
  for (const term of terms) {
    const found = matchTerm(term, text, lower)
    if (found == null) return null
    ranges.push(...found)
  }
  return mergeRanges(ranges)
}

const MIN_PIECE = 2
const MIN_TERM_FOR_PIECES = 5

function matchTerm(
  term: string,
  text: string,
  lower: string,
): MatchRange[] | null {
  const at = lower.indexOf(term)
  if (at !== -1) return [[at, at + term.length]]
  const letters = term.replace(/[^\p{L}\p{N}]/gu, "")
  if (letters.length < MIN_TERM_FOR_PIECES) return null
  return matchPieces(letters, lower, wordStarts(text))
}

/**
 * Finds the term as pieces at word starts, in order. Memoised on where it is
 * in the term and the text, which keeps a term that almost matches many word
 * starts from backtracking exponentially.
 */
function matchPieces(
  term: string,
  lower: string,
  starts: readonly boolean[],
): MatchRange[] | null {
  const memo = new Map<number, MatchRange[] | null>()
  const solve = (termAt: number, from: number): MatchRange[] | null => {
    if (termAt === term.length) return []
    const key = termAt * (lower.length + 1) + from
    const known = memo.get(key)
    if (known !== undefined) return known
    let found: MatchRange[] | null = null
    for (let i = from; i < lower.length && found == null; i++) {
      if (!starts[i] || lower[i] !== term[termAt]) continue
      let longest = 0
      while (
        termAt + longest < term.length &&
        lower[i + longest] === term[termAt + longest]
      ) {
        longest++
      }
      for (let len = longest; len >= 1 && found == null; len--) {
        const isLast = termAt + len === term.length
        if (len < MIN_PIECE && !isLast) break
        const rest = solve(termAt + len, i + len)
        if (rest != null) found = [[i, i + len], ...rest]
      }
    }
    memo.set(key, found)
    return found
  }
  return solve(0, 0)
}

const isAlphanumeric = (c: string) => /[\p{L}\p{N}]/u.test(c)
const isDigit = (c: string) => c >= "0" && c <= "9"
const isUpper = (c: string) => c !== c.toLowerCase()

/**
 * Marks where words start: after punctuation or whitespace, at a camelCase
 * hump, and where letters meet digits (`http4k` is `http`, `4`, `k`).
 */
function wordStarts(text: string): boolean[] {
  const starts: boolean[] = []
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    const prev = text[i - 1]
    starts.push(
      isAlphanumeric(c) &&
        (i === 0 ||
          !isAlphanumeric(prev) ||
          (!isUpper(prev) && isUpper(c)) ||
          isDigit(prev) !== isDigit(c)),
    )
  }
  return starts
}

function mergeRanges(ranges: MatchRange[]): MatchRange[] {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0])
  const merged: [number, number][] = []
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1]
    if (last != null && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

function dependenciesOf(repo: Repo): Dependency[] {
  return (repo.metrics.github.availableUpdates ?? []).flatMap((category) =>
    category.updates.map((update) => ({
      name: update.name,
      toVersion: update.toVersion,
      categoryName: category.categoryName,
      isActionable: category.isActionable,
    })),
  )
}

/**
 * Searches one repo; `groupName` is its team or system, as grouped in the
 * table. Each name or title is matched on its own, so every term has to match
 * within the same one.
 */
export function searchRepo(
  terms: readonly string[],
  repo: Repo,
  groupName: string,
): RepoMatches {
  const matchAll = <T>(items: T[], textOf: (item: T) => string): Match<T>[] =>
    items.flatMap((item) => {
      const ranges = matchText(terms, textOf(item))
      return ranges == null ? [] : [{ item, ranges }]
    })
  const prs = repo.metrics.github.prs
  const groupRanges = matchText(terms, groupName)
  return {
    group:
      groupRanges == null ? null : { name: groupName, ranges: groupRanges },
    repos: matchText(terms, repo.name),
    prs: matchAll(
      prs.filter((pr) => !isBotPr(pr)),
      (pr) => pr.title,
    ),
    botPrs: matchAll(prs.filter(isBotPr), (pr) => pr.title),
    vulns: matchAll(repo.metrics.aikido.issues, (issue) => issue.title),
    dependencies: matchAll(dependenciesOf(repo), (dep) => dep.name),
  }
}

export function countMatches(
  matches: RepoMatches,
  category: SearchCategory,
): number {
  switch (category) {
    case "group":
      return Number(matches.group != null)
    case "repos":
      return Number(matches.repos != null)
    default:
      return matches[category].length
  }
}

/**
 * Total matches per category across the given repos. A matching team or
 * system counts once, however many of its repos are given.
 */
export function countByCategory(
  matches: readonly RepoMatches[],
): Record<SearchCategory, number> {
  const counts = {} as Record<SearchCategory, number>
  for (const category of SEARCH_CATEGORIES) {
    counts[category] = matches.reduce(
      (sum, m) => sum + countMatches(m, category),
      0,
    )
  }
  counts.group = new Set(matches.flatMap((m) => m.group?.name ?? [])).size
  return counts
}

export function hasMatches(
  matches: RepoMatches,
  filter: CategoryFilter,
): boolean {
  const categories = filter === "all" ? SEARCH_CATEGORIES : [filter]
  return categories.some((category) => countMatches(matches, category) > 0)
}

/** Whether the repo has matches to list under its row under the given filter. */
export function hasListedMatches(
  matches: RepoMatches,
  filter: CategoryFilter,
): boolean {
  return LISTED_CATEGORIES.some(
    (category) => shows(filter, category) && matches[category].length > 0,
  )
}

/** Whether the matches in `category` are shown under the given filter. */
export function shows(filter: CategoryFilter, category: SearchCategory) {
  return filter === "all" || filter === category
}
