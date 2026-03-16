import { useRef, useEffect, useState } from 'react'
import * as d3 from 'd3'

export default function D3DonutChart({ labels, datasets, options = {} }) {
  const svgRef = useRef()
  const [dimensions, setDimensions] = useState({ width: 400, height: 400 })
  const tooltipRef = useRef()

  // Responsive observer
  useEffect(() => {
    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        const rect = entry.contentRect
        setDimensions({ width: rect.width || 400, height: rect.height || 400 })
      }
    })
    if (svgRef.current?.parentElement) {
      resizeObserver.observe(svgRef.current.parentElement)
    }
    return () => resizeObserver.disconnect()
  }, [])

  useEffect(() => {
    if (!svgRef.current || !labels || !datasets || !datasets[0]) return

    const size = Math.min(dimensions.width, dimensions.height)
    const radius = (size - 40) / 2
    const centerX = size / 2
    const centerY = size / 2

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    // Use first dataset (donut should have one dataset)
    const dataset = datasets[0]
    const colors = labels.map((_, i) => {
      const colors_palette = ['#c41e3a', '#0ea5e9', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899']
      return colors_palette[i % colors_palette.length]
    })

    // Pie generator
    const pie = d3.pie().value(d => d)

    const arc = d3.arc()
      .innerRadius(radius * 0.4)
      .outerRadius(radius)

    const arcHover = d3.arc()
      .innerRadius(radius * 0.4)
      .outerRadius(radius + 10)

    const g = svg.append('g').attr('transform', `translate(${centerX},${centerY})`)

    // Slices
    const slices = g.selectAll('.slice')
      .data(pie(dataset.data))
      .join('g')
      .attr('class', 'slice')

    slices.append('path')
      .attr('d', arc)
      .attr('fill', (_d, i) => colors[i])
      .attr('opacity', 0.85)
      .on('mouseover', function(event, d) {
        d3.select(this)
          .transition()
          .duration(100)
          .attr('d', arcHover)
          .attr('opacity', 1)
        const tooltip = d3.select(tooltipRef.current)
        const total = dataset.data.reduce((a, b) => a + b, 0)
        const pct = ((d.value / total) * 100).toFixed(1)
        tooltip
          .style('opacity', 1)
          .style('left', event.pageX + 10 + 'px')
          .style('top', event.pageY - 10 + 'px')
          .html(`<strong>${labels[d.index]}</strong><br/>${d.value.toFixed(0)}<br/>${pct}%`)
      })
      .on('mouseout', function() {
        d3.select(this)
          .transition()
          .duration(100)
          .attr('d', arc)
          .attr('opacity', 0.85)
        d3.select(tooltipRef.current).style('opacity', 0)
      })

    // Labels
    slices.append('text')
      .attr('transform', d => `translate(${arc.centroid(d)})`)
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .style('font-size', '11px')
      .style('fill', '#fff')
      .style('font-weight', 'bold')
      .style('pointer-events', 'none')
      .text((d) => {
        const total = dataset.data.reduce((a, b) => a + b, 0)
        const pct = ((d.value / total) * 100).toFixed(0)
        return pct > 5 ? pct + '%' : ''
      })

    // Center label
    if (options.centerLabel) {
      g.append('text')
        .attr('x', 0)
        .attr('y', 0)
        .attr('text-anchor', 'middle')
        .attr('dy', '0.35em')
        .style('font-size', '14px')
        .style('font-weight', 'bold')
        .style('fill', '#64748b')
        .text(options.centerLabel)
    }

    // Legend
    if (options.legend !== false) {
      const legendX = -size / 2 + 10
      const legendY = size / 2 - 100
      labels.forEach((label, i) => {
        const legendGroup = g.append('g')
          .attr('transform', `translate(${legendX}, ${legendY + i * 20})`)
        legendGroup.append('rect')
          .attr('width', 12)
          .attr('height', 12)
          .attr('fill', colors[i])
        legendGroup.append('text')
          .attr('x', 18)
          .attr('y', 10)
          .style('font-size', '11px')
          .style('fill', '#64748b')
          .text(label)
      })
    }

    svg.attr('width', size).attr('height', size)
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
