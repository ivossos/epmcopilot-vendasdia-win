import { useRef, useEffect, useState } from 'react'
import * as d3 from 'd3'

export default function D3LineChart({ labels, datasets, options = {} }) {
  const svgRef = useRef()
  const [dimensions, setDimensions] = useState({ width: 800, height: 400 })
  const tooltipRef = useRef()

  // Responsive observer
  useEffect(() => {
    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        const rect = entry.contentRect
        setDimensions({ width: rect.width || 800, height: rect.height || 400 })
      }
    })
    if (svgRef.current?.parentElement) {
      resizeObserver.observe(svgRef.current.parentElement)
    }
    return () => resizeObserver.disconnect()
  }, [])

  useEffect(() => {
    if (!svgRef.current || !labels || !datasets || dimensions.width === 0) return

    const margin = { top: 20, right: 20, bottom: 60, left: 60 }
    const width = dimensions.width - margin.left - margin.right
    const height = dimensions.height - margin.top - margin.bottom

    if (width <= 0 || height <= 0) return

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

    // Scales
    const xScale = d3
      .scalePoint()
      .domain(labels)
      .range([0, width])

    const nums = datasets
      .flatMap(d => d.data || [])
      .filter(v => v != null && Number.isFinite(v))
    const minV = nums.length ? Math.min(...nums) : 0
    const maxV = nums.length ? Math.max(...nums) : 1
    const low = Math.min(0, minV)
    const high = Math.max(1, maxV)
    const yScale = d3.scaleLinear().domain([low, high]).nice().range([height, 0])
    const rawZ = yScale(0)
    const yZero = Number.isFinite(rawZ) ? Math.min(Math.max(rawZ, 0), height) : height

    // Line generator
    const line = d3.line()
      .x((d, i) => xScale(labels[i]))
      .y(d => yScale(d))
      .defined(d => d !== null && d !== undefined)

    // Gradient defs
    const defs = svg.append('defs')

    // Draw areas and lines
    datasets.forEach((dataset, idx) => {
      const gradId = `grad-${idx}`
      const gradient = defs.append('linearGradient')
        .attr('id', gradId)
        .attr('x1', '0%')
        .attr('x2', '0%')
        .attr('y1', '0%')
        .attr('y2', '100%')
      // Chart.js-style callback backgrounds are not supported — use string or default
      const baseFill =
        typeof dataset.backgroundColor === 'string'
          ? dataset.backgroundColor
          : 'rgba(196,30,58,0.15)'
      const stopTop =
        typeof baseFill === 'string' && baseFill.includes('rgba')
          ? baseFill.replace(/[\d.]+\)\s*$/, '0.35)')
          : 'rgba(196,30,58,0.3)'
      const stopBot =
        typeof baseFill === 'string' && baseFill.includes('rgba')
          ? baseFill.replace(/[\d.]+\)\s*$/, '0.06)')
          : 'rgba(196,30,58,0.05)'
      gradient.append('stop').attr('offset', '0%').attr('stop-color', stopTop)
      gradient.append('stop').attr('offset', '100%').attr('stop-color', stopBot)

      // Area (baseline at y=0 when visible, else bottom of plot)
      if (dataset.fill) {
        const area = d3.area()
          .x((d, i) => xScale(labels[i]))
          .y0(yZero)
          .y1(d => yScale(d))
          .defined(d => d !== null && d !== undefined)

        g.append('path')
          .datum(dataset.data)
          .attr('class', 'area')
          .attr('d', area)
          .attr('fill', `url(#${gradId})`)
          .attr('opacity', 0.5)
      }

      // Line
      g.append('path')
        .datum(dataset.data)
        .attr('class', 'line')
        .attr('d', line)
        .attr('fill', 'none')
        .attr('stroke', dataset.borderColor || '#c41e3a')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', dataset.borderDash ? `${dataset.borderDash[0]} ${dataset.borderDash[1]}` : 'none')

      // Dots
      g.selectAll(`.dot-${idx}`)
        .data(dataset.data.map((v, i) => ({ v, i, idx })))
        .join('circle')
        .attr('class', `dot-${idx}`)
        .attr('cx', d => xScale(labels[d.i]))
        .attr('cy', d => yScale(d.v))
        .attr('r', d => (d.v !== null && d.v !== undefined) ? 3 : 0)
        .attr('fill', dataset.borderColor || '#c41e3a')
        .attr('opacity', 0)
        .on('mouseover', (event, d) => {
          if (d.v === null || d.v === undefined) return
          d3.select(event.currentTarget).attr('opacity', 1).attr('r', 5)
          const tooltip = d3.select(tooltipRef.current)
          tooltip
            .style('opacity', 1)
            .style('left', event.pageX + 10 + 'px')
            .style('top', event.pageY - 10 + 'px')
            .html(`<strong>${labels[d.i]}</strong><br/>${dataset.label}: ${d.v.toFixed(2)}`)
        })
        .on('mouseout', () => {
          d3.select(tooltipRef.current).style('opacity', 0)
        })
    })

    // X axis
    g.append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale))
      .style('font-size', '12px')
      .style('color', '#64748b')
      .selectAll('text')
      .attr('transform', 'rotate(-45)')
      .style('text-anchor', 'end')

    // Y axis
    g.append('g')
      .call(d3.axisLeft(yScale))
      .style('font-size', '12px')
      .style('color', '#64748b')

    // Legend
    if (datasets.length > 1 && options.legend !== false) {
      const legendY = -margin.top + 10
      datasets.forEach((dataset, i) => {
        const legendGroup = g.append('g')
          .attr('transform', `translate(${i * 150}, ${legendY})`)
        legendGroup.append('line')
          .attr('x1', 0)
          .attr('x2', 15)
          .attr('y1', 0)
          .attr('y2', 0)
          .attr('stroke', dataset.borderColor || '#c41e3a')
          .attr('stroke-width', 2)
        legendGroup.append('text')
          .attr('x', 20)
          .attr('y', 5)
          .style('font-size', '12px')
          .style('fill', '#64748b')
          .text(dataset.label)
      })
    }

    svg.attr('width', dimensions.width).attr('height', dimensions.height)
  }, [labels, datasets, dimensions, options])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <svg ref={svgRef} style={{ width: '100%', height: '100%' }}></svg>
      <div
        ref={tooltipRef}
        style={{
          position: 'fixed',
          backgroundColor: 'rgba(0,0,0,0.8)',
          color: '#fff',
          padding: '8px 12px',
          borderRadius: '4px',
          fontSize: '12px',
          pointerEvents: 'none',
          opacity: 0,
          zIndex: 1000,
        }}
      ></div>
    </div>
  )
}
