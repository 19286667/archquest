import React, { useEffect, useRef, useState, useMemo } from 'react';
import { createNoise2D } from 'simplex-noise';

interface WorldMapProps {
  playerPos: { x: number; y: number };
  onMove: (newPos: { x: number; y: number }) => void;
  currentLocationId: string;
}

const TILE_SIZE = 32;
const MAP_SIZE = 20; // 20x20 tiles visible
const WORLD_DIM = 80;

// Visual Tile Types (RPG Maker Style)
enum VisualTile {
  DEEP_WATER = 0,
  WATER = 1,
  SAND = 2,
  GRASS = 3,
  FOREST = 4,
  MOUNTAIN = 5,
  SNOW = 6,
  PATH = 7
}

// Logical Territory Types
enum Territory {
  TOWN = 'loc_town_proper',
  HARBOUR = 'loc_harbour',
  GARDEN = 'loc_garden',
  SCHOLAR = 'loc_scholar',
  INDUSTRIAL = 'loc_industrial',
  BOUNDARY = 'loc_boundary',
  INNER_HARBOUR = 'loc_inner_harbour',
  ARCHIPELAGO = 'loc_analytical_archipelago',
  CHANNELS = 'loc_deep_channels',
  FOG = 'loc_fog_banks',
  STORM = 'loc_storm_reaches',
  SQUARE = 'loc_town_square',
  RESIDENTIAL = 'loc_residential_streets',
  EDMUND = 'loc_edmunds_quarter',
  STATION = 'loc_train_station',
  ARCHIVE = 'loc_archive_district',
  FAIRGROUND = 'loc_fairground'
}

// Object Types
enum ObjType {
  NONE = 0, TREE = 1, HOUSE = 2, TOWER = 3, GEAR = 4, CABLE = 5, LAMP = 6, BENCH = 7, TENT = 8, STACK = 9, PEAK = 10,
  BRIDGE_H = 11, BRIDGE_V = 12, PIER = 13, FOUNTAIN = 14, STATUE = 15, BUOY = 16, RUINS = 17, ROD = 18, BOAT = 19
}

interface MapObject {
  type: ObjType;
  x: number;
  y: number;
  interactable?: boolean;
  description?: string;
}

// Generate the world using noise
const generateWorld = () => {
  console.log("Generating world map...");
  const noise2D = createNoise2D();
  const grid: VisualTile[][] = [];
  const territories: Territory[][] = [];
  
  for (let y = 0; y < WORLD_DIM; y++) {
    grid[y] = [];
    territories[y] = [];
    for (let x = 0; x < WORLD_DIM; x++) {
      // Elevation noise
      const nx = x / WORLD_DIM - 0.5;
      const ny = y / WORLD_DIM - 0.5;
      
      // Layered noise for more detail
      let e = (
        1.00 * noise2D(1.2 * nx, 1.2 * ny) +
        0.50 * noise2D(2.4 * nx, 2.4 * ny) +
        0.25 * noise2D(4.8 * nx, 4.8 * ny)
      ) / (1.00 + 0.50 + 0.25);
      
      // Normalize and apply island mask
      e = (e + 1) / 2;
      const d = Math.sqrt(nx * nx + ny * ny) * 2.0;
      const mask = Math.max(0, 1 - Math.pow(d, 1.8));
      e = e * 0.6 + mask * 0.4;
      e = Math.max(0, e);

      let tile: VisualTile;
      if (e < 0.12) tile = VisualTile.DEEP_WATER;
      else if (e < 0.28) tile = VisualTile.WATER;
      else if (e < 0.33) tile = VisualTile.SAND;
      else if (e < 0.52) tile = VisualTile.GRASS;
      else if (e < 0.68) tile = VisualTile.FOREST;
      else if (e < 0.82) tile = VisualTile.MOUNTAIN;
      else tile = VisualTile.SNOW;

      // Special case: Add some paths in the town area
      if (x > 10 && x < 30 && y > 10 && y < 30) {
        if (x >= 18 && x <= 22 && y >= 18 && y <= 22) {
          tile = VisualTile.GRASS;
        }
        if (tile === VisualTile.GRASS && (Math.abs(x - 20) < 3 || Math.abs(y - 20) < 3)) {
          tile = VisualTile.PATH;
        }
      }

      grid[y][x] = tile;

      // Assign Territory based on coordinates and terrain
      if (x < 30 && y < 30) {
        if (tile === VisualTile.WATER || tile === VisualTile.DEEP_WATER) territories[y][x] = Territory.HARBOUR;
        else if (tile === VisualTile.MOUNTAIN) territories[y][x] = Territory.SCHOLAR;
        else if (tile === VisualTile.FOREST) territories[y][x] = Territory.GARDEN;
        else territories[y][x] = Territory.TOWN;
      } else if (x >= 50 && y < 30) {
        if (tile === VisualTile.WATER || tile === VisualTile.DEEP_WATER) territories[y][x] = Territory.ARCHIPELAGO;
        else if (tile === VisualTile.MOUNTAIN) territories[y][x] = Territory.STORM;
        else territories[y][x] = Territory.FOG;
      } else if (x < 30 && y >= 50) {
        if (tile === VisualTile.MOUNTAIN) territories[y][x] = Territory.ARCHIVE;
        else if (tile === VisualTile.FOREST) territories[y][x] = Territory.EDMUND;
        else territories[y][x] = Territory.RESIDENTIAL;
      } else if (x >= 50 && y >= 50) {
        if (tile === VisualTile.GRASS) territories[y][x] = Territory.FAIRGROUND;
        else territories[y][x] = Territory.BOUNDARY;
      } else {
        // Central and transitional areas
        if (x > 35 && x < 45 && y > 35 && y < 45) territories[y][x] = Territory.SQUARE;
        else if (y < 40) territories[y][x] = Territory.INNER_HARBOUR;
        else if (x < 40) territories[y][x] = Territory.STATION;
        else if (tile === VisualTile.WATER || tile === VisualTile.DEEP_WATER) territories[y][x] = Territory.CHANNELS;
        else territories[y][x] = Territory.TOWN;
      }
    }
  }
  console.log("World map generated successfully.");
  return { grid, territories };
};

const { grid: WORLD_GRID, territories: TERRITORY_GRID } = generateWorld();

// Generate objects based on terrain and territory
const generateObjects = () => {
  const objects: MapObject[] = [];
  for (let y = 0; y < WORLD_DIM; y++) {
    for (let x = 0; x < WORLD_DIM; x++) {
      if (x === 20 && y === 20) continue;
      
      const tile = WORLD_GRID[y][x];
      const territory = TERRITORY_GRID[y][x];
      
      // Automatic Bridges
      if (tile === VisualTile.WATER) {
        const left = x > 0 ? WORLD_GRID[y][x-1] : VisualTile.DEEP_WATER;
        const right = x < WORLD_DIM - 1 ? WORLD_GRID[y][x+1] : VisualTile.DEEP_WATER;
        const up = y > 0 ? WORLD_GRID[y-1][x] : VisualTile.DEEP_WATER;
        const down = y < WORLD_DIM - 1 ? WORLD_GRID[y+1][x] : VisualTile.DEEP_WATER;
        
        const isLand = (t: VisualTile) => t !== VisualTile.WATER && t !== VisualTile.DEEP_WATER;
        
        if (isLand(left) && isLand(right)) {
          objects.push({ type: ObjType.BRIDGE_H, x, y });
          continue;
        } else if (isLand(up) && isLand(down)) {
          objects.push({ type: ObjType.BRIDGE_V, x, y });
          continue;
        }
      }

      if (tile === VisualTile.GRASS || tile === VisualTile.FOREST || tile === VisualTile.PATH) {
        if (Math.random() < 0.05) {
          if (territory === Territory.TOWN || territory === Territory.RESIDENTIAL || territory === Territory.EDMUND) {
            const r = Math.random();
            if (r < 0.6) objects.push({ type: ObjType.HOUSE, x, y, interactable: true, description: "A leaning house with a curious door." });
            else if (r < 0.8) objects.push({ type: ObjType.LAMP, x, y });
            else objects.push({ type: ObjType.BENCH, x, y, interactable: true, description: "A bench for contemplating the manifold." });
          } else if (territory === Territory.GARDEN) {
            objects.push({ type: ObjType.TREE, x, y });
          } else if (territory === Territory.SQUARE) {
            if (Math.random() < 0.2) objects.push({ type: ObjType.FOUNTAIN, x, y, interactable: true, description: "A fountain of liquid light." });
            else objects.push({ type: ObjType.STATUE, x, y, interactable: true, description: "A statue of a forgotten architect." });
          }
        }
        if (territory === Territory.FAIRGROUND && tile === VisualTile.GRASS && Math.random() < 0.03) {
          objects.push({ type: ObjType.TENT, x, y, interactable: true, description: "A striped tent smelling of memories." });
        }
        if (territory === Territory.FOG && Math.random() < 0.02) {
          objects.push({ type: ObjType.RUINS, x, y, interactable: true, description: "Crumbling stone that whispers in the mist." });
        }
      } else if (tile === VisualTile.MOUNTAIN) {
        if (Math.random() < 0.1) {
          objects.push({ type: ObjType.PEAK, x, y });
        }
        if (Math.random() < 0.02) {
          if (territory === Territory.SCHOLAR) {
            objects.push({ type: ObjType.TOWER, x, y, interactable: true, description: "A tower of measurement and mystery." });
          } else if (territory === Territory.ARCHIVE) {
            objects.push({ type: ObjType.STACK, x, y, interactable: true, description: "A stack of compressed paper and solidified ink." });
          } else if (territory === Territory.STORM) {
            objects.push({ type: ObjType.ROD, x, y, interactable: true, description: "A humming copper rod reaching for the lightning." });
          }
        }
      } else if (tile === VisualTile.WATER) {
        if (territory === Territory.ARCHIPELAGO && Math.random() < 0.04) {
          if (Math.random() < 0.5) objects.push({ type: ObjType.GEAR, x, y });
          else objects.push({ type: ObjType.CABLE, x, y });
        } else if (territory === Territory.CHANNELS && Math.random() < 0.01) {
          objects.push({ type: ObjType.BUOY, x, y, interactable: true, description: "A bobbing buoy marking the deep currents." });
        } else if ((territory === Territory.HARBOUR || territory === Territory.INNER_HARBOUR) && Math.random() < 0.05) {
          if (Math.random() < 0.3) objects.push({ type: ObjType.BOAT, x, y, interactable: true, description: "A small boat bobbing on the tide." });
          else objects.push({ type: ObjType.PIER, x, y });
        }
      }
    }
  }
  return objects;
};

const OBJECTS = generateObjects();

const TILE_COLORS: Record<VisualTile, string> = {
  [VisualTile.DEEP_WATER]: '#1e3a8a',
  [VisualTile.WATER]: '#3b82f6',
  [VisualTile.SAND]: '#fde047',
  [VisualTile.GRASS]: '#22c55e',
  [VisualTile.FOREST]: '#166534',
  [VisualTile.MOUNTAIN]: '#4b5563',
  [VisualTile.SNOW]: '#f8fafc',
  [VisualTile.PATH]: '#78350f',
};

// Helper to draw pixel-art style sprites
const drawSprite = (ctx: CanvasRenderingContext2D, type: ObjType, x: number, y: number) => {
  ctx.save();
  ctx.translate(x, y);
  
  if (type === ObjType.TREE) {
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(10, 5, 12, 20);
    ctx.fillStyle = '#065f46';
    ctx.fillRect(8, 10, 16, 12);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(14, 25, 4, 5);
  } else if (type === ObjType.HOUSE) {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(4, 15); ctx.lineTo(16, 4); ctx.lineTo(28, 15); ctx.fill();
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(6, 15, 20, 15);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(14, 22, 4, 8); // Door
  } else if (type === ObjType.TOWER) {
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(8, 4, 16, 26);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(12, 8, 8, 4);
    ctx.fillRect(12, 16, 8, 4);
  } else if (type === ObjType.GEAR) {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(16, 16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4b5563';
    ctx.beginPath();
    ctx.arc(16, 16, 4, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.translate(16, 16);
      ctx.rotate((i * Math.PI) / 4);
      ctx.fillRect(8, -2, 4, 4);
      ctx.restore();
    }
  } else if (type === ObjType.CABLE) {
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 16); ctx.lineTo(32, 16);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(14, 14, 4, 4);
  } else if (type === ObjType.TENT) {
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.moveTo(4, 28); ctx.lineTo(16, 4); ctx.lineTo(28, 28); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(14, 15, 4, 13);
  } else if (type === ObjType.LAMP) {
    ctx.fillStyle = '#52525b';
    ctx.fillRect(14, 10, 4, 20);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(12, 6, 8, 6);
  } else if (type === ObjType.BENCH) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(4, 18, 24, 4);
    ctx.fillRect(6, 22, 2, 6);
    ctx.fillRect(24, 22, 2, 6);
  } else if (type === ObjType.STACK) {
    ctx.fillStyle = '#d4d4d8';
    ctx.fillRect(6, 6, 20, 24);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      ctx.strokeRect(6, 6 + i * 5, 20, 5);
    }
  } else if (type === ObjType.PEAK) {
    ctx.fillStyle = '#374151';
    ctx.beginPath();
    ctx.moveTo(4, 28); ctx.lineTo(16, 4); ctx.lineTo(28, 28); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(12, 12); ctx.lineTo(16, 4); ctx.lineTo(20, 12); ctx.fill();
  } else if (type === ObjType.BRIDGE_H) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 8, 32, 16);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 8, 32, 16);
  } else if (type === ObjType.BRIDGE_V) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(8, 0, 16, 32);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 0, 16, 32);
  } else if (type === ObjType.PIER) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(4, 4, 24, 24);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(8, 8, 4, 4);
    ctx.fillRect(20, 8, 4, 4);
    ctx.fillRect(8, 20, 4, 4);
    ctx.fillRect(20, 20, 4, 4);
  } else if (type === ObjType.FOUNTAIN) {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(16, 16, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.arc(16, 16, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === ObjType.STATUE) {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(10, 20, 12, 8);
    ctx.fillRect(12, 8, 8, 12);
    ctx.beginPath();
    ctx.arc(16, 6, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === ObjType.BUOY) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(16, 4); ctx.lineTo(24, 24); ctx.lineTo(8, 24); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(14, 12, 4, 4);
  } else if (type === ObjType.RUINS) {
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(4, 12, 12, 16);
    ctx.fillRect(18, 4, 10, 24);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(6, 16, 4, 4);
  } else if (type === ObjType.ROD) {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(15, 4, 2, 24);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(16, 4, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === ObjType.BOAT) {
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.moveTo(4, 16); ctx.lineTo(28, 16); ctx.lineTo(24, 26); ctx.lineTo(8, 26); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(14, 8, 2, 8);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(16, 8); ctx.lineTo(22, 10); ctx.lineTo(16, 12); ctx.fill();
  }
  
  ctx.restore();
};

export const WorldMap: React.FC<WorldMapProps> = ({ playerPos, onMove, currentLocationId }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [interaction, setInteraction] = useState<string | null>(null);

  const playerPosRef = useRef(playerPos);
  useEffect(() => {
    playerPosRef.current = playerPos;
  }, [playerPos]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 's', 'a', 'd'].includes(e.key)) {
        e.preventDefault();
      }
      
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowUp' || e.key === 'w') dy = -1;
      if (e.key === 'ArrowDown' || e.key === 's') dy = 1;
      if (e.key === 'ArrowLeft' || e.key === 'a') dx = -1;
      if (e.key === 'ArrowRight' || e.key === 'd') dx = 1;

      if (dx !== 0 || dy !== 0) {
        const currentPos = playerPosRef.current;
        const newX = Math.max(0, Math.min(WORLD_DIM - 1, currentPos.x + dx));
        const newY = Math.max(0, Math.min(WORLD_DIM - 1, currentPos.y + dy));
        
        const tileType = WORLD_GRID[newY][newX];
        const isWater = tileType === VisualTile.WATER || tileType === VisualTile.DEEP_WATER;
        const objAtPos = OBJECTS.find(obj => obj.x === newX && obj.y === newY);
        const isBridgeOrPier = objAtPos?.type === ObjType.BRIDGE_H || objAtPos?.type === ObjType.BRIDGE_V || objAtPos?.type === ObjType.PIER;

        // Collision Detection
        const hasCollision = (isWater && !isBridgeOrPier) || OBJECTS.some(obj => 
          obj.x === newX && obj.y === newY && (
            obj.type === ObjType.TREE || 
            obj.type === ObjType.TOWER || 
            obj.type === ObjType.HOUSE || 
            obj.type === ObjType.STACK ||
            obj.type === ObjType.TENT ||
            obj.type === ObjType.PEAK ||
            obj.type === ObjType.FOUNTAIN ||
            obj.type === ObjType.STATUE ||
            obj.type === ObjType.RUINS ||
            obj.type === ObjType.ROD ||
            obj.type === ObjType.BOAT ||
            obj.type === ObjType.LAMP ||
            obj.type === ObjType.BENCH
          )
        );
        
        if (!hasCollision) {
          onMove({ x: newX, y: newY });
          setInteraction(null);
        } else {
          const obj = OBJECTS.find(o => o.x === newX && o.y === newY);
          if (obj?.interactable) {
            setInteraction(obj.description || "You cannot pass.");
          } else if (isWater && !isBridgeOrPier) {
            setInteraction("The water is too deep to cross on foot.");
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onMove]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw visible tiles (centered on player)
    const startX = Math.max(0, Math.min(WORLD_DIM - MAP_SIZE, playerPos.x - Math.floor(MAP_SIZE / 2)));
    const startY = Math.max(0, Math.min(WORLD_DIM - MAP_SIZE, playerPos.y - Math.floor(MAP_SIZE / 2)));

    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        const worldX = startX + x;
        const worldY = startY + y;
        const tileType = WORLD_GRID[worldY][worldX];
        
        ctx.fillStyle = TILE_COLORS[tileType];
        ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        
        // Add some texture/dithering to tiles
        if (tileType === VisualTile.WATER || tileType === VisualTile.DEEP_WATER) {
          ctx.fillStyle = 'rgba(255,255,255,0.1)';
          if ((worldX + worldY) % 3 === 0) {
            ctx.fillRect(x * TILE_SIZE + 4, y * TILE_SIZE + 4, 8, 2);
            ctx.fillRect(x * TILE_SIZE + 12, y * TILE_SIZE + 8, 8, 2);
          }
        } else if (tileType === VisualTile.PATH) {
          ctx.fillStyle = 'rgba(0,0,0,0.1)';
          if ((worldX + worldY) % 2 === 0) {
            ctx.fillRect(x * TILE_SIZE + 8, y * TILE_SIZE + 8, 4, 4);
          }
        } else if (tileType === VisualTile.FOREST) {
          ctx.fillStyle = 'rgba(0,0,0,0.1)';
          if ((worldX + worldY) % 2 === 0) {
            ctx.fillRect(x * TILE_SIZE + 4, y * TILE_SIZE + 4, 4, 4);
            ctx.fillRect(x * TILE_SIZE + 20, y * TILE_SIZE + 20, 4, 4);
          }
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.05)';
          if ((worldX + worldY) % 2 === 0) {
            ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE / 2, TILE_SIZE / 2);
            ctx.fillRect(x * TILE_SIZE + TILE_SIZE / 2, y * TILE_SIZE + TILE_SIZE / 2, TILE_SIZE / 2, TILE_SIZE / 2);
          }
        }

        // Grid lines
        ctx.strokeStyle = 'rgba(255,255,255,0.02)';
        ctx.strokeRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        
        // Draw Objects
        const obj = OBJECTS.find(o => o.x === worldX && o.y === worldY);
        if (obj) {
          drawSprite(ctx, obj.type, x * TILE_SIZE, y * TILE_SIZE);
        }
      }
    }

    // Draw Player
    const playerScreenX = (playerPos.x - startX) * TILE_SIZE;
    const playerScreenY = (playerPos.y - startY) * TILE_SIZE;
    
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(playerScreenX + 16, playerScreenY + 28, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 16-bit style player character
    ctx.fillStyle = '#60A5FA'; // Body
    ctx.fillRect(playerScreenX + 10, playerScreenY + 12, 12, 14);
    ctx.fillStyle = '#FEE2E2'; // Face
    ctx.fillRect(playerScreenX + 12, playerScreenY + 8, 8, 8);
    ctx.fillStyle = '#1E3A8A'; // Hair/Hat
    ctx.fillRect(playerScreenX + 10, playerScreenY + 6, 12, 4);
    ctx.fillStyle = '#000'; // Eyes
    ctx.fillRect(playerScreenX + 13, playerScreenY + 10, 2, 2);
    ctx.fillRect(playerScreenX + 17, playerScreenY + 10, 2, 2);
    
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(playerScreenX + 10, playerScreenY + 6, 12, 20);

  }, [playerPos]);

  return (
    <div 
      className="relative border-4 border-white shadow-[8px_8px_0_0_rgba(255,255,255,0.1)] outline-none focus:ring-2 focus:ring-blue-500"
      tabIndex={0}
      onKeyDown={(e) => {
        // This allows the div to capture keys if focused
      }}
    >
      <canvas 
        ref={canvasRef} 
        width={MAP_SIZE * TILE_SIZE} 
        height={MAP_SIZE * TILE_SIZE}
        className="block image-render-pixel cursor-pointer"
        onClick={(e) => (e.currentTarget.parentElement as HTMLElement)?.focus()}
      />
      
      {interaction && (
        <div className="absolute bottom-4 left-4 right-4 bg-black/90 border-2 border-white p-3 z-50 animate-in fade-in slide-in-from-bottom-2">
          <div className="rpg-text text-[8px] text-white leading-tight flex justify-between items-center">
            <span>{interaction}</span>
            <span className="text-[6px] text-zinc-500 ml-2">MOVE TO DISMISS</span>
          </div>
        </div>
      )}

      <div className="absolute top-2 left-2 bg-black/80 p-1 border border-white rpg-text text-[6px] text-white flex flex-col gap-1">
        <div>X: {playerPos.x} Y: {playerPos.y}</div>
        <div className="text-zinc-400">{TERRITORY_GRID[playerPos.y][playerPos.x]}</div>
        <button 
          onClick={() => onMove({ x: 20, y: 20 })}
          className="mt-1 bg-zinc-800 hover:bg-zinc-700 px-1 border border-zinc-600"
        >
          RESET POS
        </button>
      </div>
    </div>
  );
};

export const getTileLocation = (x: number, y: number): string => {
  return TERRITORY_GRID[y][x] || Territory.TOWN;
};
