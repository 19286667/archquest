import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { CharacterState, MemoryObject, EventObject } from '../types';

interface Props {
  character: CharacterState;
  memories: MemoryObject[];
  lastEvent: EventObject | null;
  width?: number;
  height?: number;
}

export const CognitiveManifold: React.FC<Props> = ({ 
  character, 
  memories, 
  lastEvent, 
  width = 300, 
  height = 300 
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const { skandhas } = character;
    const data = [
      { axis: "STR (Rupa)", value: skandhas.rupa },
      { axis: "FEEL (Vedana)", value: skandhas.vedana },
      { axis: "INT (Sanna)", value: skandhas.sanna },
      { axis: "WILL (Sankhara)", value: skandhas.sankhara },
      { axis: "MP (Vijnana)", value: skandhas.vijnana },
    ];

    const radius = Math.min(width, height) / 2 - 60;
    const angleSlice = (Math.PI * 2) / data.length;

    const g = svg.append("g")
      .attr("transform", `translate(${width / 2}, ${height / 2})`);

    // Define Glow Filter
    const defs = svg.append("defs");
    const filter = defs.append("filter")
      .attr("id", "glow");
    filter.append("feGaussianBlur")
      .attr("stdDeviation", "3.5")
      .attr("result", "coloredBlur");
    const feMerge = filter.append("feMerge");
    feMerge.append("feMergeNode")
      .attr("in", "coloredBlur");
    feMerge.append("feMergeNode")
      .attr("in", "SourceGraphic");

    // Draw the background circles
    const levels = 5;
    for (let j = 0; j < levels; j++) {
      const r = (radius / levels) * (j + 1);
      g.append("circle")
        .attr("r", r)
        .attr("fill", "none")
        .attr("stroke", "#333")
        .attr("stroke-dasharray", "2,2")
        .attr("opacity", 0.3);
    }

    // Draw the axes
    const axis = g.selectAll(".axis")
      .data(data)
      .enter()
      .append("g")
      .attr("class", "axis");

    axis.append("line")
      .attr("x1", 0)
      .attr("y1", 0)
      .attr("x2", (d, i) => radius * Math.cos(angleSlice * i - Math.PI / 2))
      .attr("y2", (d, i) => radius * Math.sin(angleSlice * i - Math.PI / 2))
      .attr("stroke", "#666")
      .attr("stroke-width", "1px");

    axis.append("text")
      .attr("x", (d, i) => (radius + 20) * Math.cos(angleSlice * i - Math.PI / 2))
      .attr("y", (d, i) => (radius + 20) * Math.sin(angleSlice * i - Math.PI / 2))
      .attr("text-anchor", "middle")
      .attr("font-size", "8px")
      .attr("fill", "#999")
      .attr("font-family", "'Press Start 2P', cursive")
      .text(d => d.axis);

    // Draw the manifold
    const radarLine = d3.lineRadial<any>()
      .radius(d => d.value * radius)
      .angle((d, i) => i * angleSlice)
      .curve(d3.curveLinearClosed);

    const colorScale = d3.scaleSequential(d3.interpolateRdYlGn).domain([0, 1]);
    const valenceColor = colorScale(skandhas.vedana);
    const charColor = character.id === 'char_1' ? "#60A5FA" : "#A78BFA";
    const fillColor = valenceColor; // Keep valence for fill, but stroke for character identity? 
    // Actually, let's use character color for stroke and valence for fill.

    g.append("path")
      .datum(data)
      .attr("d", radarLine)
      .attr("fill", fillColor)
      .attr("fill-opacity", 0.4)
      .attr("stroke", charColor)
      .attr("stroke-width", 2)
      .style("filter", "url(#glow)");

    // Causal Cascading Visualization
    if (lastEvent) {
      const lastEventMemories = memories.filter(m => 
        lastEvent.memoriesGenerated.includes(m.id) && m.characterId === character.id
      );
      
      const referencedIds = new Set<string>();
      lastEventMemories.forEach(m => m.references.forEach(refId => referencedIds.add(refId)));

      const causalMemories = memories.filter(m => referencedIds.has(m.id));
      
      const causalRadius = radius + 40;
      const memoryNodes = g.selectAll(".memoryNode")
        .data(causalMemories)
        .enter()
        .append("g")
        .attr("class", "memoryNode");

      memoryNodes.append("circle")
        .attr("r", 6)
        .attr("cx", (d, i) => causalRadius * Math.cos((i * (Math.PI * 2) / causalMemories.length) - Math.PI / 2))
        .attr("cy", (d, i) => causalRadius * Math.sin((i * (Math.PI * 2) / causalMemories.length) - Math.PI / 2))
        .attr("fill", "#00FF00")
        .attr("stroke", "#FFF")
        .attr("stroke-width", 1)
        .style("filter", "url(#glow)")
        .style("cursor", "help")
        .append("title")
        .text((d: any) => `Causal Memory: ${d.description}`);

      // Draw connections from manifold to causal nodes
      memoryNodes.append("line")
        .attr("x1", 0)
        .attr("y1", 0)
        .attr("x2", (d, i) => causalRadius * Math.cos((i * (Math.PI * 2) / causalMemories.length) - Math.PI / 2))
        .attr("y2", (d, i) => causalRadius * Math.sin((i * (Math.PI * 2) / causalMemories.length) - Math.PI / 2))
        .attr("stroke", "#00FF00")
        .attr("stroke-width", 0.5)
        .attr("stroke-dasharray", "2,2")
        .attr("opacity", 0.3);
    }

    // Add points
    g.selectAll(".radarCircle")
      .data(data)
      .enter()
      .append("circle")
      .attr("r", 4)
      .attr("cx", (d, i) => d.value * radius * Math.cos(angleSlice * i - Math.PI / 2))
      .attr("cy", (d, i) => d.value * radius * Math.sin(angleSlice * i - Math.PI / 2))
      .attr("fill", charColor);

  }, [character, memories, lastEvent, width, height]);

  return (
    <div className="relative flex flex-col items-center">
      <svg ref={svgRef} width={width} height={height} />
      <div 
        className="absolute bottom-2 text-[8px] uppercase tracking-widest font-retro"
        style={{ color: character.id === 'char_1' ? "#60A5FA" : "#A78BFA" }}
      >
        {character.name}
      </div>
    </div>
  );
};
