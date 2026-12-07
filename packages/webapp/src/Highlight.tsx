import * as React from "react"
import type { MatchRange } from "./search"

interface Props {
  text: string
  ranges?: readonly MatchRange[] | null
}

/** Renders `text` with the given spans marked. */
export const Highlight: React.FC<Props> = ({ text, ranges }) => {
  if (ranges == null || ranges.length === 0) return <>{text}</>

  const parts: React.ReactNode[] = []
  let at = 0
  for (const [start, end] of ranges) {
    if (start > at) parts.push(text.slice(at, start))
    parts.push(<mark key={start}>{text.slice(start, end)}</mark>)
    at = end
  }
  if (at < text.length) parts.push(text.slice(at))
  return <span>{parts}</span>
}
