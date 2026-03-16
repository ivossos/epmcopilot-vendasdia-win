import { useRef, useEffect } from 'react'
import * as d3 from 'd3'

export function useD3(renderFn, deps) {
  const ref = useRef()
  useEffect(() => {
    if (ref.current) renderFn(d3.select(ref.current))
    // Copy ref.current to variable to avoid cleanup issues with ref changes
    return () => {
      const node = ref.current
      if (node) d3.select(node).selectAll('*').remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return ref
}
