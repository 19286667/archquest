import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Shield,
  Wand,
  Clock, 
  RefreshCw
} from 'lucide-react';
import { CharacterState, EventObject, MemoryObject, SimulationState } from './types';
import { CognitiveManifold } from './components/CognitiveManifold';
import { SocialToM } from './components/SocialToM';
import { WorldMap, getTileLocation } from './components/WorldMap';
import { generateSimulationStep } from './services/geminiService';

export default function App() {
  const [state, setState] = useState<SimulationState>({
    characters: [],
    events: [],
    memories: [],
    locations: [],
    currentLocationId: '',
    currentTime: '',
    worldDescription: '',
    playerPos: { x: 20, y: 20 }
  });
  const [isSimulating, setIsSimulating] = useState(false);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>(["System initialized.", "Awaiting discrete pulse..."]);
  const [stepsSinceLastPulse, setStepsSinceLastPulse] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchState();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state?.events, logs]);

  const fetchState = async () => {
    try {
      const res = await fetch('/api/state');
      const data = await res.json();
      setState({
        ...data,
        currentTime: new Date().toLocaleTimeString(),
        worldDescription: "A retro-pixel realm where archetypal heroes and shadows clash in a turn-based struggle for consciousness."
      });
      if (data.characters.length > 0) setSelectedCharId(data.characters[0].id);
    } catch (err) {
      console.error("Failed to fetch state:", err);
    }
  };

  const advanceSimulation = async () => {
    if (!state || isSimulating) return;
    setIsSimulating(true);
    setLogs(prev => [...prev, "Initiating 10-second Chronos pulse..."]);

    try {
      const result = await generateSimulationStep(state);
      
      // Update local state and backend
      const updatedState = {
        ...state,
        events: [...state.events, result.event],
        memories: [...state.memories, ...result.memories],
        characters: state.characters.map(c => {
          const updated = result.updatedCharacters.find(uc => uc.id === c.id);
          return updated ? { ...c, ...updated } : c;
        }),
        currentTime: new Date(new Date().getTime() + 10000).toLocaleTimeString()
      };

      // Calculate Relationship Matrix Updates
      const finalCharacters = updatedState.characters.map(charA => {
        const newMatrix = { ...charA.relationshipMatrix };
        
        updatedState.characters.forEach(charB => {
          if (charA.id === charB.id) return;

          // 1. Archetypal Alignment (Cosine Similarity of Priors)
          const priorsA = charA.archetypePriors;
          const priorsB = charB.archetypePriors;
          const keys = Object.keys(priorsA) as (keyof typeof priorsA)[];
          
          let dotProduct = 0;
          let sumSqA = 0;
          let sumSqB = 0;
          
          for (const key of keys) {
            const valA = priorsA[key] as number;
            const valB = priorsB[key] as number;
            dotProduct += valA * valB;
            sumSqA += valA * valA;
            sumSqB += valB * valB;
          }
          
          const magA = Math.sqrt(sumSqA);
          const magB = Math.sqrt(sumSqB);
          const alignment = (magA * magB) === 0 ? 0 : dotProduct / (magA * magB);

          // 2. Emotional Resonance (Vedana)
          // Vedana is 0-1. 0.5 is neutral.
          const resonance = (charA.skandhas.vedana - 0.5) + (charB.skandhas.vedana - 0.5);
          
          // 3. Update Affinity
          // If aligned and positive resonance, affinity increases.
          // If misaligned or negative resonance, affinity decreases.
          const currentAffinity = newMatrix[charB.id] || 0;
          const delta = resonance * alignment * 0.2; // Scaling factor
          newMatrix[charB.id] = Math.max(-1, Math.min(1, currentAffinity + delta));
        });

        return { ...charA, relationshipMatrix: newMatrix };
      });

      updatedState.characters = finalCharacters;

      await fetch('/api/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          events: [result.event],
          memories: result.memories,
          characters: updatedState.characters
        })
      });

      setState(updatedState);
      setLogs(prev => [...prev, `Pulse complete. Event: ${result.event.description.substring(0, 50)}...`]);
    } catch (err) {
      console.error("Simulation error:", err);
      setLogs(prev => [...prev, "Simulation error: Check API configuration."]);
    } finally {
      setIsSimulating(false);
    }
  };

  if (!state) return (
    <div className="h-screen w-screen flex items-center justify-center bg-black text-emerald-500 font-mono">
      <div className="flex flex-col items-center gap-4">
        <RefreshCw className="animate-spin" />
        <div className="animate-pulse">SYNCHRONIZING WITH ARCHETYPAL VOID...</div>
      </div>
    </div>
  );

  const setLocation = async (locId: string) => {
    const newState = { ...state, currentLocationId: locId };
    setState(newState);
    setLogs(prev => [...prev, `Moving to ${state.locations.find(l => l.id === locId)?.name}...`]);
    
    await fetch('/api/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentLocationId: locId })
    });
  };

  const handlePlayerMove = async (newPos: { x: number; y: number }) => {
    const newLocId = getTileLocation(newPos.x, newPos.y);
    const locChanged = newLocId !== state.currentLocationId;
    
    const newState = { 
      ...state, 
      playerPos: newPos,
      currentLocationId: newLocId
    };
    
    setState(newState);
    setStepsSinceLastPulse(prev => prev + 1);

    if (locChanged) {
      setLogs(prev => [...prev, `Entered ${state.locations.find(l => l.id === newLocId)?.name}`]);
    }

    // Auto-pulse every 10 steps
    if (stepsSinceLastPulse >= 10 && !isSimulating) {
      setStepsSinceLastPulse(0);
      advanceSimulation();
    }

    // Save position
    await fetch('/api/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerPos: newPos, currentLocationId: newLocId })
    });
  };

  const selectedChar = state.characters.find(c => c.id === selectedCharId);
  const currentLocation = state.locations.find(l => l.id === state.currentLocationId);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-black p-4 gap-4">
      {/* Top Section: World View / Battle View */}
      <div className="flex-1 flex gap-4 overflow-hidden">
        {/* Left: Party Stats & Locations */}
        <div className="w-64 flex flex-col gap-4">
          <div className="rpg-panel flex flex-col gap-2">
            <div className="rpg-text text-emerald-500 mb-2 border-b border-zinc-800 pb-2">PARTY</div>
            {state.characters.map(char => (
              <div 
                key={char.id} 
                onClick={() => setSelectedCharId(char.id)}
                className={`flex gap-2 items-center p-1 cursor-pointer transition-all ${selectedCharId === char.id ? 'bg-zinc-900 border-l-2 border-emerald-500' : 'opacity-70'}`}
              >
                <div className="w-8 h-8 border border-white flex items-center justify-center bg-zinc-900 shrink-0">
                  {char.id === 'char_1' ? (
                    <Shield className="text-blue-400 w-5 h-5" />
                  ) : (
                    <Wand className="text-purple-400 w-5 h-5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="rpg-text text-[8px] text-white truncate">{char.name}</div>
                  <div className="h-1 bg-zinc-800 border border-white mt-1">
                    <div className="h-full bg-red-500" style={{ width: `${char.skandhas.rupa * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rpg-panel flex flex-col gap-2 flex-1 overflow-hidden">
            <div className="rpg-text text-yellow-500 mb-2 border-b border-zinc-800 pb-2">TERRITORIES</div>
            <div className="flex-1 overflow-y-auto space-y-1">
              {state.locations.map(loc => (
                <div 
                  key={loc.id}
                  onClick={() => setLocation(loc.id)}
                  className={`p-2 cursor-pointer rpg-text text-[7px] transition-all hover:bg-zinc-900 ${state.currentLocationId === loc.id ? 'text-white border-l-2 border-yellow-500 bg-zinc-900' : 'text-zinc-500'}`}
                >
                  {loc.name.toUpperCase()}
                </div>
              ))}
            </div>
          </div>
          
          <div className="h-32 rpg-panel flex flex-col gap-2 overflow-hidden">
            <div className="rpg-text text-zinc-500 border-b border-zinc-800 pb-2">DIAGNOSTICS</div>
            <div className="flex-1 overflow-y-auto space-y-2">
              {logs.slice(-10).map((log, i) => (
                <div key={i} className="rpg-text text-[7px] text-zinc-600">
                  {'>'} {log}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Center: Visualizations & Map Description */}
        <div className="flex-1 flex flex-col gap-4">
          <div className="flex-1 rpg-panel relative flex flex-col overflow-hidden">
            <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/30">
              <div className="rpg-text text-white">{currentLocation?.name.toUpperCase() || 'UNKNOWN TERRITORY'}</div>
              <div className="flex gap-4 items-center">
                <div className="rpg-text text-zinc-600 text-[6px] animate-pulse">WASD / ARROWS TO ROAM</div>
                <div className="rpg-text text-zinc-500 text-[8px]">CHRONOS: {state.currentTime}</div>
              </div>
            </div>
            
            <div className="flex-1 flex items-center justify-center relative bg-black">
              <WorldMap 
                playerPos={state.playerPos} 
                onMove={handlePlayerMove} 
                currentLocationId={state.currentLocationId} 
              />
              
              <div className="absolute bottom-4 right-4 z-20 scale-75 origin-bottom-right opacity-80 pointer-events-none">
                {selectedChar && (
                  <CognitiveManifold 
                    character={selectedChar} 
                    memories={state.memories}
                    lastEvent={state.events.length > 0 ? state.events[state.events.length - 1] : null}
                    width={300} 
                    height={300} 
                  />
                )}
              </div>
            </div>

            <div className="p-4 border-t border-zinc-800 bg-zinc-900/30">
              <div className="rpg-text text-[8px] text-zinc-400 leading-relaxed">
                {currentLocation?.description}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Detailed Analysis */}
        <div className="w-80 flex flex-col gap-4">
          <div className="flex-1 rpg-panel overflow-y-auto">
            <div className="rpg-text text-emerald-500 mb-4 border-b border-zinc-800 pb-2">ARCHETYPE ANALYSIS</div>
            {selectedChar && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  {Object.entries(selectedChar.archetypePriors).map(([key, val]) => (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between rpg-text text-[7px]">
                        <span className="text-zinc-400">{key}</span>
                        <span>{((val as number) * 100).toFixed(0)}</span>
                      </div>
                      <div className="h-1 bg-zinc-900 border border-zinc-700">
                        <div className="h-full bg-zinc-400" style={{ width: `${(val as number) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="pt-4 border-t border-zinc-800">
                  <div className="rpg-text text-zinc-500 mb-2">PERSONALITY</div>
                  <div className="rpg-text text-[8px] text-zinc-300 leading-relaxed italic">
                    "{selectedChar.personality}"
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <button 
            onClick={advanceSimulation}
            disabled={isSimulating}
            className={`rpg-panel py-4 px-4 rpg-text text-center hover:bg-white hover:text-black transition-colors ${isSimulating ? 'opacity-50' : 'text-emerald-500'}`}
          >
            {isSimulating ? 'SYNTHESIZING...' : 'EXECUTE PULSE'}
          </button>
        </div>
      </div>

      {/* Bottom Section: Message Box */}
      <div className="h-40 rpg-panel flex flex-col">
        <div className="flex-1 overflow-y-auto p-2" ref={scrollRef}>
          <AnimatePresence initial={false}>
            {state.events.map((event, i) => (
              <motion.div 
                key={event.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 last:mb-0"
              >
                <div className="rpg-text text-yellow-400 mb-1">[EVENT {i + 1}]</div>
                <div className="rpg-text text-white leading-loose tracking-wider">
                  {event.description}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {isSimulating && (
            <div className="rpg-text text-emerald-500 animate-pulse mt-4">
              * THE VOID IS SHIFTING... *
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
