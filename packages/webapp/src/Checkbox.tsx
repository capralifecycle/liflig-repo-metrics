import type * as React from "react"

interface Props {
  children: React.ReactNode
  checked: boolean
  onCheck(checked: boolean): void
  icon?: React.ReactNode
  /** How many repos the option would show, given the other filters. */
  count?: number
}

export const Checkbox: React.FC<Props> = (props) => (
  <label
    className={`sidebar-checkbox${props.checked ? " sidebar-checkbox--checked" : ""}`}
  >
    <input
      type="checkbox"
      checked={props.checked}
      onChange={(e) => props.onCheck(e.target.checked)}
    />
    {props.icon}
    <span className="sidebar-checkbox-label">{props.children}</span>
    {props.count != null && (
      <span className="sidebar-checkbox-count">{props.count}</span>
    )}
  </label>
)
