import * as React from "react"
import { createRoot } from "react-dom/client"

import "./styles/variables.css"
import "./styles/main.css"

import App from "./App"
import { selectedRepoNameFromUrl } from "./DataList"
import { ThemeProvider } from "./ThemeContext"
import { ThemeToggle } from "./ThemeToggle"

const GitHubLink = () => (
  <a
    href="https://github.com/capralifecycle/liflig-repo-metrics"
    className="toolbar-link"
    target="_blank"
    rel="noopener"
    aria-label="GitHub"
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
    </svg>
  </a>
)

const ChevronsLeftIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="11 17 6 12 11 7" />
    <polyline points="18 17 13 12 18 7" />
  </svg>
)

const Root = () => {
  // A deep-linked repo opens the detail panel, which collapses the sidebar.
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(
    () => selectedRepoNameFromUrl() != null,
  )
  const toggleLabel = sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"

  return (
    <ThemeProvider>
      <header className="topbar">
        <a href="/" className="topbar-title">Repo Metrics</a>
        <div className="topbar-actions">
          <span id="topbar-status" className="topbar-status" />
          <GitHubLink />
          <ThemeToggle />
        </div>
      </header>
      <div className="app-layout">
        <aside
          className={`sidebar${sidebarCollapsed ? " sidebar--collapsed" : ""}`}
          aria-label="Filters"
        >
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-expanded={!sidebarCollapsed}
            aria-controls="sidebar-body"
          >
            <ChevronsLeftIcon />
          </button>
          <div id="sidebar-body" className="sidebar-body" inert={sidebarCollapsed}>
            <div className="sidebar-content" id="sidebar-filters" />
            <div id="sidebar-footer" className="sidebar-footer" />
          </div>
        </aside>
        <main className="main-content">
          <App
            sidebarCollapsed={sidebarCollapsed}
            onSidebarCollapsedChange={setSidebarCollapsed}
          />
        </main>
        <div id="detail-panel" className="detail-panel-slot" />
      </div>
    </ThemeProvider>
  )
}

const container = document.getElementById("root") as Element
const root = createRoot(container)
root.render(<Root />)
