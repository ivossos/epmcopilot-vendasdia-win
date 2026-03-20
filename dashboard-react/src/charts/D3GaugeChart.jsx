import { useRef, useEffect, useState } from 'react'
import * as d3 from 'd3'

/**
 * Semi-circle gauge chart with color zones:
 * - Red: < 95%
 * - Yellow: 95% - 99.9%
 * - Green: >= 100%
 *
 * Props: { value, target, budget, lastYear, unit, title, isPct }
 * - value: current value
 * - target: target for needle % (pct = value/target * 100)
 * - budget: ORÇ label (display)
 * - lastYear: AA label (display)
 * - unit: 'R$' or '%'
 * - title: e.g. "VENDA LÍQUIDA (R$)"
 * - isPct: if true, value/target are already ratios (0-1)
 * - inverse: if true, lower value is better (e.g. perdas) - needle = target/value * 100
 */
export default function D3GaugeChart({ value = 0, target = 1, budget, lastYear, unit = 'R$', title = 'VENDA LÍQUIDA (R$)', isPct = false, inverse = false }) {
  const svgRef = useRef()
  const [dimensions, setDimensions] = useState({ width: 200, height: 140 })

  useEffect(() => {
    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        const rect = entry.contentRect
        setDimensions({ width: rect.width || 200, height: rect.height || 140 })
      }
    })
    if (svgRef.current?.parentElement) {
      resizeObserver.observe(svgRef.current.parentElement)
    }
    return () => resizeObserver.disconnect()
  }, [])

  let pct = 0
  if (value != null && target > 0) {
    pct = isPct ? (value / target) * 100 : (value / target) * 100
    if (inverse && value > 0) pct = (target / value) * 100
  }
  const pctClamped = Math.min(Math.max(pct, 0), 150) // cap for needle

  useEffect(() => {
    if (!svgRef.current || dimensions.width === 0) return

    const w = dimensions.width
    const h = dimensions.height
    const cx = w / 2
    const cy = h * 0.7
    const radius = Math.min(w, h) * 0.4

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const g = svg.append('g').attr('transform', `translate(${cx},${cy})`)

    // Arc: 180° (semi-circle), from left to right
    const arc = d3.arc()
      .innerRadius(radius * 0.6)
      .outerRadius(radius)
      .startAngle(-Math.PI)
      .endAngle(0)

    // Background arc (grey)
    g.append('path')
      .attr('d', arc())
      .attr('fill', '#f1f5f9')

    // Color zones: Red 0-95%, Yellow 95-100%, Green 100%+
    const zoneArc = (startPct, endPct) => {
      const a0 = -Math.PI + (startPct / 100) * Math.PI
      const a1 = -Math.PI + (endPct / 100) * Math.PI
      return d3.arc()
        .innerRadius(radius * 0.6)
        .outerRadius(radius)
        .startAngle(a0)
        .endAngle(a1)()
    }

    g.append('path').attr('d', zoneArc(0, 95)).attr('fill', '#ef4444')
    g.append('path').attr('d', zoneArc(95, 100)).attr('fill', '#eab308')
    g.append('path').attr('d', zoneArc(100, 150)).attr('fill', '#22c55e')

    // Needle
    const needleAngle = -Math.PI + (Math.min(pctClamped, 100) / 100) * Math.PI
    const needleLen = radius * 0.85
    const needle = d3.line()([
      [0, 0],
      [Math.cos(needleAngle) * needleLen, Math.sin(needleAngle) * needleLen],
    ])
    g.append('path')
      .attr('d', needle)
      .attr('stroke', '#64748b')
      .attr('stroke-width', 2)
      .attr('fill', 'none')
      .attr('stroke-linecap', 'round')

    svg.attr('width', w).attr('height', h)
  }, [dimensions, pctClamped])

  function fmtVal(v, u) {
    if (v == null) return '—'
    if (u === '%') return `${(v < 1 ? v * 100 : v).toFixed(2).replace('.', ',')}%`
    if (u === 'dias') return `${v.toFixed(1).replace('.', ',')} dias`
    if (u === 'R$' || !u) {
      const a = Math.abs(v)
      if (a >= 1e9) return `R$ ${(v / 1e9).toFixed(1).replace('.', ',')}B`
      if (a >= 1e6) return `R$ ${(v / 1e6).toFixed(1).replace('.', ',')}M`
      if (a >= 1e3) return `R$ ${(v / 1e3).toFixed(0)}k`
      return `R$ ${v.toFixed(0)}`
    }
    return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(v)
  }

  const pctVar = lastYear != null && lastYear > 0 ? ((value - lastYear) / lastYear * 100) : null
  const pctStr = pctVar != null ? `${pctVar >= 0 ? '+' : ''}${pctVar.toFixed(1).replace('.', ',')}%` : '—'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 180 }}>
      <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {title}
      </div>
      <div style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center' }}>
        <svg ref={svgRef} style={{ width: '100%', height: 120 }} />
      </div>
      <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b' }}>
        {value != null ? fmtVal(value, unit) : '—'}
      </div>
      <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
        {value != null ? `${fmtVal(value, unit)}${unit === 'R$' ? ' (R$)' : ''}` : '—'}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, fontSize: '0.68rem', color: '#64748b' }}>
        {budget != null && <span>ORÇ: {fmtVal(budget, unit)}</span>}
        {lastYear != null && <span>AA: {fmtVal(lastYear, unit)}</span>}
        <span style={{ color: pctVar != null && pctVar >= 0 ? '#22c55e' : pctVar != null ? '#ef4444' : '#94a3b8', fontWeight: 600 }}>
          {pctVar != null && pctVar >= 0 ? '▲' : pctVar != null ? '▼' : ''} {pctStr}
        </span>
      </div>
    </div>
  )
}
