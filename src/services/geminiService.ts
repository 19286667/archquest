import { GoogleGenAI, Type } from "@google/genai";
import { CharacterState, SimulationState, MemoryObject, EventObject } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generateSimulationStep(state: SimulationState): Promise<{
  event: EventObject;
  memories: MemoryObject[];
  updatedCharacters: CharacterState[];
}> {
  const model = "gemini-3.1-pro-preview";
  
  const prompt = `
    You are the Archetype Quest RPG Engine. 
    Perform an old-school RPG narrative step.
    
    Current World Context: ${state.worldDescription}
    Current Time: ${state.currentTime}
    Current Location: ${state.locations.find(l => l.id === state.currentLocationId)?.name}
    Location Description: ${state.locations.find(l => l.id === state.currentLocationId)?.description}
    
    Characters:
    ${state.characters.map(c => `
      - ${c.name} (${c.id}): ${c.personality}
        Skandhas (RPG Stats): ${JSON.stringify(c.skandhas)}
        Archetype Priors: ${JSON.stringify(c.archetypePriors)}
    `).join('\n')}
    
    Recent Memories:
    ${state.memories.slice(-5).map(m => `- ${m.description}`).join('\n')}
    
    STRICT REQUIREMENTS:
    1. Describe an event occurring in exactly 10 seconds in the style of an old-school RPG (Dragon Quest/Final Fantasy).
    2. The description should read like a series of message box entries.
    3. Generate a MemoryObject for EACH active participant.
    4. The "attentionProtocol" must be a sequence of 10 focus points (strings) representing what the character noticed second-by-second.
    5. Update the "skandhas" (0.0 to 1.0) based on the experience.
    6. Update "archetypePriors" (Bayesian update based on actions).
    7. Return the result in the specified JSON format.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          event: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              description: { type: Type.STRING },
              activeParticipants: { type: Type.ARRAY, items: { type: Type.STRING } },
              locationId: { type: Type.STRING },
              memoriesGenerated: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["id", "description", "activeParticipants", "locationId", "memoriesGenerated"]
          },
          memories: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                characterId: { type: Type.STRING },
                description: { type: Type.STRING },
                timestamp: { type: Type.STRING },
                attentionProtocol: { type: Type.ARRAY, items: { type: Type.STRING } },
                feelings: { type: Type.ARRAY, items: { type: Type.STRING } },
                needs: { type: Type.ARRAY, items: { type: Type.STRING } },
                goals: { type: Type.ARRAY, items: { type: Type.STRING } },
                thoughts: { type: Type.ARRAY, items: { type: Type.STRING } },
                references: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["id", "characterId", "description", "timestamp", "attentionProtocol", "feelings", "needs", "goals", "thoughts", "references"]
            }
          },
          updatedCharacters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                skandhas: {
                  type: Type.OBJECT,
                  properties: {
                    rupa: { type: Type.NUMBER },
                    vedana: { type: Type.NUMBER },
                    sanna: { type: Type.NUMBER },
                    sankhara: { type: Type.NUMBER },
                    vijnana: { type: Type.NUMBER }
                  }
                },
                archetypePriors: {
                  type: Type.OBJECT,
                  properties: {
                    hero: { type: Type.NUMBER },
                    shadow: { type: Type.NUMBER },
                    sage: { type: Type.NUMBER },
                    trickster: { type: Type.NUMBER },
                    caregiver: { type: Type.NUMBER },
                    explorer: { type: Type.NUMBER },
                    rebel: { type: Type.NUMBER },
                    lover: { type: Type.NUMBER },
                    creator: { type: Type.NUMBER },
                    ruler: { type: Type.NUMBER },
                    magician: { type: Type.NUMBER },
                    innocent: { type: Type.NUMBER }
                  }
                }
              }
            }
          }
        },
        required: ["event", "memories", "updatedCharacters"]
      }
    }
  });

  return JSON.parse(response.text);
}
