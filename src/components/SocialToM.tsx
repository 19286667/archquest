import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { CharacterState } from '../types';

interface Props {
  characters: CharacterState[];
  width?: number;
  height?: number;
}

export const SocialToM: React.FC<Props> = ({ characters, width = 600, height = 400 }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || characters.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const nodes = characters.map(c => ({ id: c.id, name: c.name, val: c.skandhas.vijnana }));
    const links: any[] = [];

    // Create links based on relationship matrix
    characters.forEach(c => {
      Object.entries(c.relationshipMatrix).forEach(([targetId, affinity]) => {
        links.push({ source: c.id, target: targetId, value: affinity });
      });
    });

    const simulation = d3.forceSimulation(nodes as any)
      .force("link", d3.forceLink(links).id((d: any) => d.id).distance(150))
      .force("charge", d3.forceManyBody().strength(-300))
      .force("center", d3.forceCenter(width / 2, height / 2));

    const g = svg.append("g");

    const link = g.append("g")
      .selectAll("line")
      .data(links)
      .enter().append("line")
      .attr("stroke", "#444")
      .attr("stroke-opacity", 0.6)
      .attr("stroke-width", (d: any) => Math.abs(d.value) * 5 + 1);

    const node = g.append("g")
      .selectAll("g")
      .data(nodes)
      .enter().append("g")
      .call(d3.drag<any, any>()
        .on("start", dragstarted)
        .on("drag", dragged)
        .on("end", dragended));

    node.append("circle")
      .attr("r", 15)
      .attr("fill", "#111")
      .attr("stroke", (d: any) => d.id === 'char_1' ? "#60A5FA" : "#A78BFA")
      .attr("stroke-width", 2)
      .style("filter", (d: any) => `drop-shadow(0 0 5px ${d.id === 'char_1' ? "#60A5FA" : "#A78BFA"})`);

    node.append("text")
      .text((d: any) => d.name)
      .attr("x", 20)
      .attr("y", 5)
      .attr("fill", "#EEE")
      .attr("font-size", "8px")
      .attr("font-family", "'Press Start 2P', cursive");

    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);

      node
        .attr("transform", (d: any) => `translate(${d.x},${d.y})`);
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

  }, [characters, width, height]);

  return (
    <div className="relative border border-zinc-800 bg-black/50 rounded-xl overflow-hidden">
      <div className="absolute top-4 left-4 text-[10px] uppercase tracking-widest text-zinc-500 font-mono z-10">
        Theory of Mind Social Graph
      </div>
      <svg ref={svgRef} width={width} height={height} />
    </div>
  );
};
