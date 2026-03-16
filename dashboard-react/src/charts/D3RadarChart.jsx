import { useRef, useEffect, useState } from 'react'
import * as d3 from 'd3'

export default function D3RadarChart({ labels, datasets }) {
  const svgRef = useRef()
  const [dimensions, setDimensions] = useState({ width: 400, height: 400 })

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
    if (!svgRef.current || !labels || !datasets || dimensions.width === 0) return

    const size = Math.min(dimensions.width, dimensions.height)
    const margin = 40
    const radius = (size - margin * 2) / 2
    const centerX = size / 2
    const centerY = size / 2

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const g = svg.append('g').attr('transform', `translate(${centerX},${centerY})`)

    // Levels for concentric circles
    const levels = 5
    const maxValue = 100

    // Background circles
    for (let i = levels; i > 0; i--) {
      const r = (radius / levels) * i
      g.append('circle')
        .attr('cx', 0)
        .attr('cy', 0)
        .attr('r', r)
        .style('fill', 'none')
        .style('stroke', '#e2e8f0')
        .style('stroke-width', 1)
    }

    // Axes and labels
    const angleSlice = (Math.PI * 2) / labels.length

    labels.forEach((label, i) => {
      const angle = angleSlice * i - Math.PI / 2
      const x = radius * Math.cos(angle)
      const y = radius * Math.sin(angle)

      // Axis line
      g.append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', x)
        .attr('y2', y)
        .style('stroke', '#cbd5e1')
        .style('stroke-width', 1)

      // Label
      const labelDist = radius + 30
      const labelX = labelDist * Math.cos(angle)
      const labelY = labelDist * Math.sin(angle)
      g.append('text')
        .attr('x', labelX)
        .attr('y', labelY)
        .attr('text-anchor', 'middle')
        .attr('dy', '0.35em')
        .style('font-size', '12px')
        .style('fill', '#64748b')
        .text(label)
    })

    // Draw data polygons
    datasets.forEach((dataset, datasetIdx) => {
      const points = dataset.data.map((value, i) => {
        const angle = angleSlice * i - Math.PI / 2
        const r = (value / maxValue) * radius
        return [r * Math.cos(angle), r * Math.sin(angle)]
      })

      // Polygon path
      const pathString = points
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`)
        .join(' ') + 'Z'

      const color = dataset.borderColor || '#c41e3a'
      const bgColor = dataset.backgroundColor || 'rgba(196,30,58,0.2)'

      // Fill
      g.append('path')
        .attr('d', pathString)
        .style('fill', bgColor)
        .style('stroke', color)
        .style('stroke-width', 1.5)
        .style('opacity', 0.7)

      // Points
      g.selectAll(`.point-${datasetIdx}`)
        .data(points)
        .join('circle')
        .attr('class', `point-${datasetIdx}`)
        .attr('cx', p => p[0])
        .attr('cy', p => p[1])
        .attr('r', 3)
        .style('fill', color)
        .style('opacity', 0.8)
    })

    svg.attr('width', size).attr('height', size)
  }, [labels, datasets, dimensions])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <svg ref={svgRef} style={{ width: '100%', height: '100%' }}></svg>
    </div>
  )
}
