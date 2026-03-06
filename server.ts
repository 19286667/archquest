import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("worldsim.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS world_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    player_x INTEGER DEFAULT 20,
    player_y INTEGER DEFAULT 20,
    current_location_id TEXT DEFAULT 'loc_town_proper'
  );

  CREATE TABLE IF NOT EXISTS characters (
    id TEXT PRIMARY KEY,
    name TEXT,
    personality TEXT,
    skandhas TEXT, -- JSON
    archetype_priors TEXT, -- JSON
    relationship_matrix TEXT -- JSON
  );

  CREATE TABLE IF NOT EXISTS memories (
    id TEXT PRIMARY KEY,
    character_id TEXT,
    description TEXT,
    timestamp TEXT,
    attention_protocol TEXT, -- JSON
    feelings TEXT, -- JSON
    needs TEXT, -- JSON
    goals TEXT, -- JSON
    thoughts TEXT, -- JSON
    references_ids TEXT, -- JSON
    embedding TEXT -- JSON
  );

  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    description TEXT,
    active_participants TEXT, -- JSON
    location_id TEXT,
    memories_generated TEXT -- JSON
  );

  CREATE TABLE IF NOT EXISTS locations (
    id TEXT PRIMARY KEY,
    name TEXT,
    description TEXT
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/state", (req, res) => {
    const characters = db.prepare("SELECT * FROM characters").all().map((c: any) => ({
      ...c,
      skandhas: JSON.parse(c.skandhas),
      archetypePriors: JSON.parse(c.archetype_priors),
      relationshipMatrix: JSON.parse(c.relationship_matrix)
    }));
    const events = db.prepare("SELECT * FROM events").all().map((e: any) => ({
      ...e,
      activeParticipants: JSON.parse(e.active_participants),
      memoriesGenerated: JSON.parse(e.memories_generated)
    }));
    const memories = db.prepare("SELECT * FROM memories").all().map((m: any) => ({
      ...m,
      attentionProtocol: JSON.parse(m.attention_protocol),
      feelings: JSON.parse(m.feelings),
      needs: JSON.parse(m.needs),
      goals: JSON.parse(m.goals),
      thoughts: JSON.parse(m.thoughts),
      references: JSON.parse(m.references_ids),
      embedding: m.embedding ? JSON.parse(m.embedding) : null
    }));
    const locations = db.prepare("SELECT * FROM locations").all();
    const worldState = db.prepare("SELECT * FROM world_state WHERE id = 1").get() as any;

    res.json({ 
      characters, 
      events, 
      memories, 
      locations,
      currentLocationId: worldState?.current_location_id || "loc_town_proper",
      playerPos: { x: worldState?.player_x || 20, y: worldState?.player_y || 20 }
    });
  });

  app.post("/api/update", (req, res) => {
    const { characters, events, memories, locations, playerPos, currentLocationId } = req.body;

    const transaction = db.transaction(() => {
      if (characters) {
        for (const c of characters) {
          db.prepare(`
            INSERT OR REPLACE INTO characters (id, name, personality, skandhas, archetype_priors, relationship_matrix)
            VALUES (?, ?, ?, ?, ?, ?)
          `).run(c.id, c.name, c.personality, JSON.stringify(c.skandhas), JSON.stringify(c.archetypePriors), JSON.stringify(c.relationshipMatrix));
        }
      }
      if (events) {
        for (const e of events) {
          db.prepare(`
            INSERT OR REPLACE INTO events (id, description, active_participants, location_id, memories_generated)
            VALUES (?, ?, ?, ?, ?)
          `).run(e.id, e.description, JSON.stringify(e.activeParticipants), e.locationId, JSON.stringify(e.memoriesGenerated));
        }
      }
      if (memories) {
        for (const m of memories) {
          db.prepare(`
            INSERT OR REPLACE INTO memories (id, character_id, description, timestamp, attention_protocol, feelings, needs, goals, thoughts, references_ids, embedding)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            m.id, m.characterId, m.description, m.timestamp, 
            JSON.stringify(m.attentionProtocol), JSON.stringify(m.feelings), 
            JSON.stringify(m.needs), JSON.stringify(m.goals), 
            JSON.stringify(m.thoughts), JSON.stringify(m.references),
            m.embedding ? JSON.stringify(m.embedding) : null
          );
        }
      }
      if (locations) {
        for (const l of locations) {
          db.prepare(`
            INSERT OR REPLACE INTO locations (id, name, description)
            VALUES (?, ?, ?)
          `).run(l.id, l.name, l.description);
        }
      }
      if (playerPos || currentLocationId) {
        db.prepare(`
          INSERT OR REPLACE INTO world_state (id, player_x, player_y, current_location_id)
          VALUES (1, ?, ?, ?)
        `).run(
          playerPos?.x ?? 20, 
          playerPos?.y ?? 20, 
          currentLocationId ?? 'loc_town_proper'
        );
      }
    });

    transaction();
    res.json({ status: "ok" });
  });

  // Seed world state if empty
  const worldCount = (db.prepare("SELECT COUNT(*) as count FROM world_state").get() as any).count;
  if (worldCount === 0) {
    db.prepare("INSERT INTO world_state (id, player_x, player_y, current_location_id) VALUES (1, 20, 20, 'loc_town_proper')").run();
  }

  // Seed initial locations
  const initialLocs = [
    {
      id: "loc_town_proper",
      name: "The Town Proper",
      description: "The town proper sits in a valley that shouldn't geometrically exist, hills rising on three sides while the fourth opens onto harbour and archipelago and eventually the nothing. cobblestones worn smooth by centuries of feet that may or may not have belonged to the same people walking them now. streets curve in ways that feel deliberate but follow no grid, as though the town grew organically around conversations rather than planning committees. morning light arrives amber and hesitant, pooling in doorways before committing to the day."
    },
    {
      id: "loc_harbour",
      name: "The Harbour District",
      description: "The harbour district smells of salt and machine oil and something like burnt caramel that nobody can trace. wooden docks grey with age extend into water that shifts between teal and slate depending on what the clouds are thinking. fishing boats with brass fittings and analytical engine navigation systems bob alongside each other, their hulls painted in faded reds and greens, names like *the patient inference* and *mildred's conjecture* and *probably fine* visible in peeling gold leaf. cranes of wrought iron and copper reach overhead, pulleys squeaking philosophically."
    },
    {
      id: "loc_garden",
      name: "The Garden District",
      description: "The garden district where the wealthy built homes that have since developed opinions about their inhabitants. topiary hedges trimmed into shapes that were meant to be geometric but have grown personalities—one hedge clearly disapproves of visitors, another seems to be attempting to spell something. rose gardens where the roses bloom in colours that include several unnamed shades between purple and brown. gazebos wrapped in wisteria that flowers year-round because it forgot how seasons work. stone paths meandering between fountains that burble in rhythms suggesting complaint."
    },
    {
      id: "loc_scholar",
      name: "The Scholar's Quarter",
      description: "The scholar's quarter surrounding vera kass's institute, buildings leaning toward each other like academics in heated debate. narrow streets where bookshops and instrument makers and purveyors of \"ontological supplies\" crowd together. windows displaying orreries and astrolabes and devices for measuring things that resist measurement. lampposts that flicker not from faulty wiring but from uncertainty about whether light is particles or waves. coffee houses with blackboards covering entire walls, equations and arguments in seventeen hands, some of them not human."
    },
    {
      id: "loc_industrial",
      name: "The Industrial Remnants",
      description: "The industrial remnants at the town's edge where the great factories once operated before the machines started having ideas. cooling towers now colonised by nesting birds and climbing vines and one particularly ambitious oak tree. smokestacks that haven't smoked in decades but occasionally hum. warehouses full of parts for devices nobody remembers designing, catalogued by buildings that have taken up the task of curating their own contents. railway sidings where trains wait for schedules that were discontinued but never formally cancelled."
    },
    {
      id: "loc_boundary",
      name: "The Boundary Approaches",
      description: "The boundary approaches where town gives way to the nothing. here the grass grows paler. buildings become less certain of their own edges. the light takes on a quality that photographers call \"liminal exposure\"—simultaneously too bright and not bright enough, casting shadows that don't quite match their sources. paths continue but their destinations have become negotiable. fences mark property lines that the nothing has started to have opinions about."
    },
    // Archipelago Waters
    {
      id: "loc_inner_harbour",
      name: "The Inner Harbour",
      description: "The inner harbour where the water is relatively sensible, reflecting sky and pier in approximately correct proportions. fishing boats and ferry services and the occasional research vessel from the institute. seabirds that are mostly seabirds. waves that behave according to physics that haven't been updated recently."
    },
    {
      id: "loc_analytical_archipelago",
      name: "The Analytical Archipelago",
      description: "The analytical archipelago begins where the harbour ends, islands made of decommissioned computational machinery rising from waters that have absorbed enough information to have become slightly recursive. difference engines the size of cathedrals, their brass gears green with verdigris, kelp threading through mechanisms that still occasionally click. islands connected by cable bridges sagging with age and barnacles. some islands hum. some islands solve problems in their sleep. one island has been calculating pi for so long it's developed a personality disorder."
    },
    {
      id: "loc_deep_channels",
      name: "The Deep Channels",
      description: "The deep channels between islands where the water turns from teal to indigo to something that isn't quite a colour. here the currents run according to narrative logic rather than tidal tables—they'll take you where the story needs you to go, which isn't always where you wanted. leviathan shapes move in the depths, possibly submarines from the failed future, possibly something that was always here, possibly both."
    },
    {
      id: "loc_fog_banks",
      name: "The Fog Banks",
      description: "The fog banks that roll between islands without weather's permission. visibility drops to arm's length. sounds carry wrong. you might hear a conversation happening on the next island or the same island or an island that doesn't exist yet. the fog tastes like library dust and ozone. shapes move within it that resolve into boats or buildings or nothing at all depending on how confidently you look."
    },
    {
      id: "loc_storm_reaches",
      name: "The Storm Reaches",
      description: "The storm reaches at the archipelago's edge where weather has become experimental. lightning that strikes upward. rain that falls sideways. thunder that arrives before its lightning like an enthusiastic student. the sky takes on colours the human eye processes as \"wrong purple\" and \"suspicious green\" and \"that's not actually a colour is it.\" here the airships fear to fly and only the desperate or the curious venture."
    },
    // Spleen Territories
    {
      id: "loc_town_square",
      name: "The Town Square",
      description: "The town square exists in a state of permanent late afternoon, the light always golden and slanting, shadows always long. cobblestones slightly damp from rain that finished an hour ago or will begin in an hour—the tense is negotiable. a clock tower at the centre that shows different times on each of its four faces, none of them current. pigeons that have forgotten how to be startled. benches where the same people have been sitting for longer than anyone can remember, reading newspapers with dates that shift when you're not looking."
    },
    {
      id: "loc_residential_streets",
      name: "The Residential Streets",
      description: "The residential streets where houses lean together like old friends sharing gossip. front gardens planted with flowers that bloom in muted colours—dusty rose, faded lavender, something that might once have been yellow. window boxes trailing ivy that grows inward as often as outward. front doors in colours that had names once but the names wandered off. chimneys producing smoke that rises reluctantly, as though it's not sure it wants to leave."
    },
    {
      id: "loc_edmunds_quarter",
      name: "Edmund's Quarter",
      description: "Edmund's quarter where the philosophical gardens spread behind terraced houses. paths that loop back on themselves in ways that feel meaningful. sundials that tell time in three tenses simultaneously. benches positioned for maximum melancholic contemplation. a greenhouse where the glass has fogged permanently, inside which plants grow that exist primarily as questions."
    },
    {
      id: "loc_train_station",
      name: "The Train Station",
      description: "The train station sprawls at the town's edge, platforms extending into distances that don't match the building's exterior dimensions. waiting rooms furnished in velvet that was once red and is now the colour of patience. ticket windows staffed by figures in uniforms from eras that may not have occurred. departure boards listing destinations that include times of day, emotional states, and places that exist only conditionally. the tracks extend into mist in both directions."
    },
    {
      id: "loc_archive_district",
      name: "The Archive District",
      description: "The archive district where the buildings are made of compressed paper and solidified ink. streets paved with flattened manuscripts. lampposts wrapped in scrolls nobody has read in centuries. the archive of unfinished things dominates the skyline, a building that is simultaneously a tower and a hole, containing everything that was started and abandoned. the air here smells of old books and regret and possibility."
    },
    {
      id: "loc_fairground",
      name: "The Fairground",
      description: "The fairground appears at the town's edge when conditions are right, which is to say when desire accumulates to critical mass. tents in stripes of colours that don't exist outside the fairground. rides that spin in directions geometry hasn't approved. booths offering games where the prizes are exactly what you want, which is the trap. the calliope plays melodies that feel like memories of songs rather than songs themselves. everything slightly too bright, slightly too loud, slightly too wonderful."
    }
  ];
  for (const l of initialLocs) {
    db.prepare(`
      INSERT OR IGNORE INTO locations (id, name, description)
      VALUES (?, ?, ?)
    `).run(l.id, l.name, l.description);
  }

  // Seed initial characters if empty
  const charCount = (db.prepare("SELECT COUNT(*) as count FROM characters").get() as any).count;
  if (charCount === 0) {
    const initialChars = [
      {
        id: "char_1",
        name: "Sir Elias",
        personality: "A noble knight seeking the Chronos Crystal to restore his fallen kingdom.",
        skandhas: { rupa: 0.8, vedana: 0.5, sanna: 0.4, sankhara: 0.6, vijnana: 0.3 },
        archetypePriors: { hero: 0.4, shadow: 0.05, sage: 0.1, trickster: 0.05, caregiver: 0.1, explorer: 0.1, rebel: 0.05, lover: 0.05, creator: 0.05, ruler: 0.1, magician: 0.0, innocent: 0.0 },
        relationshipMatrix: {}
      },
      {
        id: "char_2",
        name: "Lady Lyra",
        personality: "A mysterious sorceress who weaves shadows into powerful spells.",
        skandhas: { rupa: 0.3, vedana: 0.6, sanna: 0.7, sankhara: 0.4, vijnana: 0.9 },
        archetypePriors: { hero: 0.1, shadow: 0.3, sage: 0.2, trickster: 0.1, caregiver: 0.05, explorer: 0.1, rebel: 0.1, lover: 0.05, creator: 0.2, ruler: 0.0, magician: 0.4, innocent: 0.0 },
        relationshipMatrix: {}
      }
    ];
    for (const c of initialChars) {
      db.prepare(`
        INSERT INTO characters (id, name, personality, skandhas, archetype_priors, relationship_matrix)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(c.id, c.name, c.personality, JSON.stringify(c.skandhas), JSON.stringify(c.archetypePriors), JSON.stringify(c.relationshipMatrix));
    }
  } else {
    // Migration: Rename if they have old names
    db.prepare("UPDATE characters SET name = 'Sir Elias', personality = 'A noble knight seeking the Chronos Crystal to restore his fallen kingdom.' WHERE id = 'char_1' AND name = 'Elias'").run();
    db.prepare("UPDATE characters SET name = 'Lady Lyra', personality = 'A mysterious sorceress who weaves shadows into powerful spells.' WHERE id = 'char_2' AND name = 'Lyra'").run();
  }

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
