import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { Node, Link, GraphData } from '../types';

interface GraphProps {
  data: GraphData;
  width: number;
  height: number;
  onNodeClick?: (nodeId: string) => void;
}

const Graph: React.FC<GraphProps> = ({ data, width, height, onNodeClick }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || !data.nodes.length) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const g = svg.append('g');

    const simulation = d3.forceSimulation<Node, any>(data.nodes)
      .force('link', d3.forceLink<Node, any>(data.links).id(d => d.id).distance(150))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(50));

    const link = g.append('g')
      .selectAll('line')
      .data(data.links)
      .enter().append('line')
      .attr('stroke', '#999')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', (d: any) => Math.sqrt(Number(d.count)) + 1);

    const linkText = g.append('g')
      .selectAll('text')
      .data(data.links)
      .enter().append('text')
      .attr('font-size', '10px')
      .attr('fill', '#666')
      .attr('text-anchor', 'middle')
      .text((d: any) => `(${d.count}) ${d.label}`);

    const node = g.append('g')
      .selectAll('g')
      .data(data.nodes)
      .enter().append('g')
      .call(d3.drag<SVGGElement, Node>()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended) as any)
      .on('click', (event, d: any) => onNodeClick?.(d.id));

    node.append('path')
      .attr('d', (d: any) => {
        if (d.isCentral) {
          return d3.symbol().type(d3.symbolStar).size(400)();
        }
        return d3.symbol().type(d3.symbolCircle).size(300)();
      })
      .attr('fill', (d: any) => d.isCentral ? '#22c55e' : '#cbd5e1')
      .attr('stroke', '#fff')
      .attr('stroke-width', 1.5);

    node.append('text')
      .attr('dy', 25)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('fill', '#334155')
      .text((d: any) => d.label);

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => (d.source as Node).x!)
        .attr('y1', (d: any) => (d.source as Node).y!)
        .attr('x2', (d: any) => (d.target as Node).x!)
        .attr('y2', (d: any) => (d.target as Node).y!);

      linkText
        .attr('x', (d: any) => ((d.source as Node).x! + (d.target as Node).x!) / 2)
        .attr('y', (d: any) => ((d.source as Node).y! + (d.target as Node).y!) / 2);

      node.attr('transform', (d: any) => `translate(${d.x!},${d.y!})`);
    });

    function dragstarted(event: any) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      event.subject.fx = event.subject.x;
      event.subject.fy = event.subject.y;
    }

    function dragged(event: any) {
      event.subject.fx = event.x;
      event.subject.fy = event.y;
    }

    function dragended(event: any) {
      if (!event.active) simulation.alphaTarget(0);
      event.subject.fx = null;
      event.subject.fy = null;
    }

    // Zoom and Pan
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

  }, [data, width, height]);

  return (
    <svg
      ref={svgRef}
      width={width}
      height={height}
      className="bg-slate-50 border border-slate-200 rounded-lg cursor-grab active:cursor-grabbing"
    />
  );
};

export default Graph;
