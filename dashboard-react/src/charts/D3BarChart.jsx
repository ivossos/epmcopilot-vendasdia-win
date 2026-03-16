import { useRef, useEffect, useState } from 'react'
import * as d3 from 'd3'

export default function D3BarChart({ labels, datasets }) {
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

    // Prepare data (not currently used but kept for future filtering logic)

    // Scales
    const xScale = d3
      .scaleBand()
      .domain(labels)
      .range([0, width])
      .padding(0.3)

    const yScale = d3
      .scaleLinear()
      .domain([0, Math.max(...datasets.flatMap(d => d.data))])
      .range([height, 0])

    // Color map
    const colorMap = {}
    datasets.forEach((dataset) => {
      colorMap[dataset.label] = dataset.backgroundColor || dataset.borderColor || '#c41e3a'
    })

    // Bars
    g.selectAll('.bar-group')
      .data(labels)
      .join('g')
      .attr('class', 'bar-group')
      .attr('transform', d => `translate(${xScale(d)},0)`)
      .selectAll('.bar')
      .data((label, labelIdx) =>
        datasets.map((dataset) => ({
          label,
          value: dataset.data[labelIdx] ?? 0,
          datasetLabel: dataset.label,
          color: colorMap[dataset.label],
        }))
      )
      .join('rect')
      .attr('class', 'bar')
      .attr('x', (_d, i) => (i * xScale.bandwidth()) / datasets.length)
      .attr('y', d => yScale(d.value))
      .attr('width', xScale.bandwidth() / datasets.length)
      .attr('height', d => height - yScale(d.value))
      .attr('fill', d => d.color)
      .attr('opacity', 0.8)
      .on('mouseover', (event, d) => {
        d3.select(event.currentTarget).attr('opacity', 1)
        const tooltip = d3.select(tooltipRef.current)
        tooltip
          .style('opacity', 1)
          .style('left', event.pageX + 10 + 'px')
          .style('top', event.pageY - 10 + 'px')
          .html(`<strong>${d.label}</strong><br/>${d.datasetLabel}: ${d.value.toFixed(2)}`)
      })
      .on('mouseout', () => {
        d3.select(tooltipRef.current).style('opacity', 0)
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

    svg.attr('width', dimensions.width).attr('height', dimensions.height)
  }, [labels, datasets, dimensions])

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
