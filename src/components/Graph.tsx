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

    // Define arrowheads
    svg.append('defs').selectAll('marker')
      .data(['incoming', 'outgoing'])
      .enter().append('marker')
      .attr('id', d => `arrowhead-${d}`)
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 20)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', d => d === 'incoming' ? '#22c55e' : '#ef4444');

    const g = svg.append('g');

    const simulation = d3.forceSimulation<Node, any>(data.nodes)
      .force('link', d3.forceLink<Node, any>(data.links).id(d => d.id).distance(250))
      .force('charge', d3.forceManyBody().strength(-1200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(80))
      .force('x', d3.forceX().strength(0.15).x((d: any) => {
        if (d.isCentral) return width / 2;
        const centralNode = data.nodes.find(n => n.isCentral);
        // If node is a sender (points to central)
        const isSender = data.links.some(l => (l.target as any).id === centralNode?.id && (l.source as any).id === d.id);
        // If node is a recipient (central points to it)
        const isRecipient = data.links.some(l => (l.source as any).id === centralNode?.id && (l.target as any).id === d.id);
        
        if (isSender && !isRecipient) return width / 4;
        if (isRecipient && !isSender) return (3 * width) / 4;
        return width / 2;
      }))
      .force('y', d3.forceY().strength(0.15).y((d: any) => {
        if (d.isCentral) return height / 2;
        return height / 2 + (Math.random() - 0.5) * 200; // Add some vertical spread
      }));

    const link = g.append('g')
      .selectAll('line')
      .data(data.links)
      .enter().append('line')
      .attr('stroke', (d: any) => {
        const isIncoming = (d.target as Node).id === data.nodes.find(n => n.isCentral)?.id;
        return isIncoming ? '#22c55e' : '#ef4444';
      })
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', (d: any) => Math.sqrt(Number(d.count)) + 2)
      .attr('marker-end', (d: any) => {
        const isIncoming = (d.target as Node).id === data.nodes.find(n => n.isCentral)?.id;
        return `url(#arrowhead-${isIncoming ? 'incoming' : 'outgoing'})`;
      });

    const linkText = g.append('g')
      .selectAll('text')
      .data(data.links)
      .enter().append('text')
      .attr('font-size', '9px')
      .attr('fill', '#64748b')
      .attr('text-anchor', 'middle')
      .attr('dy', -5)
      .text((d: any) => `(${d.count}) ${d.label}`);

    const node = g.append('g')
      .selectAll<SVGGElement, Node>('g')
      .data(data.nodes)
      .enter().append('g')
      .attr('class', 'node-group')
      .call(d3.drag<SVGGElement, Node>()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended) as any)
      .on('click', (event, d: any) => onNodeClick?.(d.id))
      .style('cursor', 'pointer');

    node.append('ellipse')
      .attr('rx', (d: Node) => d.isCentral ? 80 : 30)
      .attr('ry', (d: Node) => d.isCentral ? 40 : 30)
      .attr('fill', (d: Node) => d.isCentral ? '#eff6ff' : '#ffffff')
      .attr('stroke', (d: Node) => d.isCentral ? '#2563eb' : '#cbd5e1')
      .attr('stroke-width', (d: Node) => d.isCentral ? 3 : 1.5)
      .attr('filter', 'drop-shadow(0 4px 6px rgba(0,0,0,0.05))');

    node.append('text')
      .attr('dy', (d: Node) => d.isCentral ? -10 : 0)
      .attr('text-anchor', 'middle')
      .attr('font-size', (d: Node) => d.isCentral ? '12px' : '10px')
      .attr('font-weight', (d: Node) => d.isCentral ? 'bold' : 'normal')
      .attr('fill', (d: Node) => d.isCentral ? '#1e40af' : '#334155')
      .text((d: Node) => d.isCentral ? 'Target User' : d.label.slice(0, 6) + '...' + d.label.slice(-4));

    node.append('text')
      .attr('dy', (d: Node) => d.isCentral ? 15 : 45)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9px')
      .attr('fill', '#64748b')
      .attr('font-family', 'monospace')
      .text((d: Node) => d.isCentral ? d.label.slice(0, 8) + '...' + d.label.slice(-6) : '');

    // Tooltip on hover
    node.append('title')
      .text((d: any) => d.label);

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => (d.source as Node).x!)
        .attr('y1', (d: any) => (d.source as Node).y!)
        .attr('x2', (d: any) => (d.target as Node).x!)
        .attr('y2', (d: any) => (d.target as Node).y!);

      linkText
        .attr('x', (d: any) => ((d.source as Node).x! + (d.target as Node).x!) / 2)
        .attr('y', (d: any) => ((d.source as Node).y! + (d.target as Node).y!) / 2)
        .attr('transform', (d: any) => {
          const x1 = (d.source as Node).x!;
          const y1 = (d.source as Node).y!;
          const x2 = (d.target as Node).x!;
          const y2 = (d.target as Node).y!;
          const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;
          // Keep text upright
          const rotation = (angle > 90 || angle < -90) ? angle + 180 : angle;
          return `rotate(${rotation}, ${midX}, ${midY})`;
        });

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
