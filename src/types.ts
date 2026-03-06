/**
 * Buddhist Skandhas (Five Aggregates)
 */
export interface Skandhas {
  rupa: number;      // Form/Physicality
  vedana: number;    // Feeling/Sensation (Valence)
  sanna: number;     // Perception/Recognition
  sankhara: number;  // Mental Formations/Volition
  vijnana: number;   // Consciousness/Awareness
}

/**
 * Jungian Archetype Priors
 */
export interface ArchetypePriors {
  hero: number;
  shadow: number;
  sage: number;
  trickster: number;
  caregiver: number;
  explorer: number;
  rebel: number;
  lover: number;
  creator: number;
  ruler: number;
  magician: number;
  innocent: number;
}

export interface MemoryObject {
  id: string;
  characterId: string;
  description: string;
  timestamp: string;
  attentionProtocol: string[]; // 1x10 sequence of focus points
  feelings: string[];
  needs: string[];
  goals: string[];
  thoughts: string[];
  references: string[]; // IDs of other MemoryObjects
  embedding?: number[]; // 384-element vector
}

export interface EventObject {
  id: string;
  description: string;
  activeParticipants: string[];
  locationId: string;
  memoriesGenerated: string[]; // IDs of MemoryObjects
}

export interface CharacterState {
  id: string;
  name: string;
  personality: string;
  skandhas: Skandhas;
  archetypePriors: ArchetypePriors;
  relationshipMatrix: Record<string, number>; // characterId -> affinity
}

export interface LocationObject {
  id: string;
  name: string;
  description: string;
}

export interface SimulationState {
  characters: CharacterState[];
  events: EventObject[];
  memories: MemoryObject[];
  locations: LocationObject[];
  currentLocationId: string;
  currentTime: string;
  worldDescription: string;
  playerPos: { x: number; y: number };
}
