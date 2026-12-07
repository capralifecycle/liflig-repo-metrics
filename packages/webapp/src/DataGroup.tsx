import type { Repo } from "@liflig/repo-metrics-repo-collector-types"
import type * as React from "react"
import { type RepoSearch, repoColumns } from "./Repo"
import { SearchMatches } from "./SearchMatches"
import { hasListedMatches } from "./search"
import Table from "./Table"

interface Props {
  /** Id of the section heading that names this group's table. */
  labelledBy: string
  repos: Repo[]
  sortByRenovateDays: boolean
  search: RepoSearch | null
  selectedRepoId?: string
  onSelectRepo: (repo: Repo) => void
}

export const DataGroup: React.FC<Props> = ({
  labelledBy,
  repos,
  sortByRenovateDays,
  search,
  selectedRepoId,
  onSelectRepo,
}) => {
  return (
    <>
      <div className="repo-metrics-table-wrap">
        <Table
          data={[...repos].sort((a, b) => {
            function compareByName() {
              return a.id.localeCompare(b.id)
            }
            if (sortByRenovateDays) {
              const aDays =
                a.metrics.github.renovateDependencyDashboard
                  ?.daysSinceLastUpdate
              const bDays =
                b.metrics.github.renovateDependencyDashboard
                  ?.daysSinceLastUpdate

              if (aDays != null && bDays != null) {
                if (aDays === bDays) return compareByName()
                if (aDays > bDays) return -1
                return 1
              }

              if (aDays != null || bDays != null) {
                if (aDays == null) return 1
                return -1
              }
            }
            return compareByName()
          })}
          rowKey={(repo) => repo.id}
          onRowClick={onSelectRepo}
          selectedKey={selectedRepoId}
          labelledBy={labelledBy}
          columns={repoColumns(search)}
          renderSubRow={(repo) => {
            const matches = search?.matches.get(repo.id)
            return search != null &&
              matches != null &&
              hasListedMatches(matches, search.filter) ? (
              <SearchMatches
                repo={repo}
                matches={matches}
                filter={search.filter}
              />
            ) : null
          }}
        />
      </div>
    </>
  )
}
