import { createClient } from '@supabase/supabase-js';
import Graph from 'graphology';
import forceAtlas2 from 'graphology-layout-forceatlas2';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function runLayoutEngine() {
  console.log('🔄 Fetching social graph from Supabase...');

  // 1. Fetch profiles and connections
  const { data: profiles, error: profileError } = await supabase.from('profiles').select('id, username');
  const { data: connections, error: connError } = await supabase.from('connections').select('user_a, user_b');

  if (profileError || connError) {
    console.error('❌ Error fetching data:', profileError || connError);
    return;
  }

  // 2. Initialize Graphology graph
  const graph = new Graph();

  // Add nodes (users)
  profiles.forEach((profile) => {
    graph.addNode(profile.id, { label: profile.username });
  });

  // Add edges (friendships)
  connections.forEach((conn) => {
    if (graph.hasNode(conn.user_a) && graph.hasNode(conn.user_b)) {
      // Avoid duplicate edges if undirected
      if (!graph.hasEdge(conn.user_b, conn.user_a)) {
        graph.addEdge(conn.user_a, conn.user_b);
      }
    }
  });

  console.log(`📊 Loaded graph with ${graph.order} nodes and ${graph.size} edges.`);

  // 3. Run ForceAtlas2 layout synchronously
  console.log('⚙️ Computing spatial coordinates...');
  const settings = forceAtlas2.inferSettings(graph);
  
  // Custom tweaks to pull clusters tighter
  settings.scalingRatio = 10.0;
  settings.gravity = 1.0;
  settings.edgeWeightInfluence = 1.0;

  forceAtlas2.assign(graph, { iterations: 100, settings: settings });

  // 4. Extract and batch update coordinates back to Supabase
  console.log('💾 Saving coordinates to database...');
  const updates = [];

  graph.forEachNode((nodeKey, attributes) => {
    updates.push({
      id: nodeKey,
      x: attributes.x,
      y: attributes.y,
      updated_at: new Date().toISOString(),
    });
  });

  // Upsert coordinates in batches
  const { error: updateError } = await supabase.from('profiles').upsert(updates);

  if (updateError) {
    console.error('❌ Error updating coordinates:', updateError);
  } else {
    console.log('✅ Layout computation complete! Coordinates successfully updated.');
  }
}

runLayoutEngine();