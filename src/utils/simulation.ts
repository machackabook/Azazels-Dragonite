import { ArmyNode, NodeType, NodeState, JammingZone, HardeningMode, OSImage, OSMetadata } from '../types';

export const NODE_TYPES: NodeType[] = ['sentinel', 'relay', 'scout', 'heavy'];

export const NODE_METADATA: Record<NodeType, { label: string; speed: number; range: number; shield: number }> = {
  sentinel: { label: 'Vanguard Sentinel', speed: 0.15, range: 22, shield: 100 },
  relay: { label: 'Quantum Relay', speed: 0.1, range: 30, shield: 60 },
  scout: { label: 'Aero Scout', speed: 0.3, range: 18, shield: 40 },
  heavy: { label: 'Fortified Heavy', speed: 0.08, range: 16, shield: 150 },
};

export const OS_METADATA: Record<OSImage, OSMetadata> = {
  aegis: {
    id: 'aegis',
    name: 'AegisOS v4.2',
    kernel: 'RT-Linux Core',
    shieldBonus: 1.2,
    recoverySpeed: 1.2,
    speedBonus: 1.0,
    rangeBonus: 1.0,
    desc: 'Standard tactical real-time kernel. Balanced defensive boost (+20% shield, +20% recovery).'
  },
  chronos: {
    id: 'chronos',
    name: 'ChronoKern-v9',
    kernel: 'Temporal Microkernel',
    shieldBonus: 1.0,
    recoverySpeed: 2.2,
    speedBonus: 1.25,
    rangeBonus: 1.1,
    desc: 'Ultra-high frequency synchronization. Greatly accelerates shield self-repair rate (+120% recovery, +25% speed).'
  },
  titan: {
    id: 'titan',
    name: 'TitanV-RTOS',
    kernel: 'Fortified Core',
    shieldBonus: 1.5,
    recoverySpeed: 0.8,
    speedBonus: 0.75,
    rangeBonus: 1.0,
    desc: 'Heavy industrial military core. Maximizes shield armor buffer (+50% shield) but restricts unit locomotion.'
  },
  spectre: {
    id: 'spectre',
    name: 'Spectre-Shadow OS',
    kernel: 'Stealth Firmware',
    shieldBonus: 0.75,
    recoverySpeed: 1.0,
    speedBonus: 1.5,
    rangeBonus: 1.35,
    desc: 'High-agility transmission image. Boosts link range (+35% range) and speed but compromises shield buffer.'
  }
};

const NODE_NAMES = [
  'Aegis Alpha', 'Vanguard-07', 'Sentinel Prime', 'Solaris Echo', 
  'Gilded Ranger', 'Hyperion Shield', 'Orion Core', 'Apex Sentry', 
  'Gideon-09', 'Aether Relay', 'Chronos Wing', 'Titan Gold', 
  'Dawn Patrol', 'Pinnacle-3', 'Nebula Guard', 'Zephyr-X',
  'Covenant Delta', 'Helios Vanguard', 'Spectre Gold', 'Nova Ranger'
];

export function generateInitialNodes(count: number): ArmyNode[] {
  const nodes: ArmyNode[] = [];
  
  for (let i = 0; i < count; i++) {
    const type = NODE_TYPES[i % NODE_TYPES.length];
    const name = NODE_NAMES[i % NODE_NAMES.length];
    
    // Position them in a nice circle around the center (50, 50)
    const angle = (i / count) * Math.PI * 2;
    const r = 20 + Math.random() * 15; // random radius
    const x = 50 + Math.cos(angle) * r;
    const y = 50 + Math.sin(angle) * r;
    
    // Orbital velocity direction (perpendicular to radial)
    const speed = NODE_METADATA[type].speed;
    const vx = -Math.sin(angle) * speed;
    const vy = Math.cos(angle) * speed;

    const baseShield = NODE_METADATA[type].shield;

    nodes.push({
      id: `node-${i + 1}-${Math.random().toString(36).substr(2, 4)}`,
      name,
      x,
      y,
      vx,
      vy,
      state: 'active',
      battery: 80 + Math.floor(Math.random() * 20),
      shield: baseShield,
      maxShield: baseShield,
      type,
      connections: [],
      lastPing: Date.now(),
      signalQuality: {}
    });
  }
  
  return nodes;
}

// Check if a point is within a jamming zone
export function isNodeJammed(x: number, y: number, jammingZones: JammingZone[]): boolean {
  for (const zone of jammingZones) {
    const dx = x - zone.x;
    const dy = y - zone.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance <= zone.radius) {
      return true;
    }
  }
  return false;
}

// Update physics of nodes
export function updateNodePhysics(
  nodes: ArmyNode[],
  jammingZones: JammingZone[],
  hardening: HardeningMode,
  formation: 'orbit' | 'shield_wall' | 'scatter' | 'arrowhead',
  singularityMass: number,
  timeStep: number = 0.5,
  autoRebalanceEnabled: boolean = false,
  autonomousGovernance: boolean = false
): ArmyNode[] {
  // Precalculate rebalancing centroids if enabled or under autonomous governance
  let underConnected: ArmyNode[] = [];
  let wellConnected: ArmyNode[] = [];
  let centroidX = 50;
  let centroidY = 50;
  let hasWellConnected = false;

  const effectiveAutoRebalance = autoRebalanceEnabled || autonomousGovernance;

  if (effectiveAutoRebalance) {
    const activeNodes = nodes.filter(n => n.state !== 'disabled');
    underConnected = activeNodes.filter(n => n.connections.length < 2);
    wellConnected = activeNodes.filter(n => n.connections.length >= 2);
    
    if (wellConnected.length > 0) {
      const sumX = wellConnected.reduce((sum, n) => sum + n.x, 0);
      const sumY = wellConnected.reduce((sum, n) => sum + n.y, 0);
      centroidX = sumX / wellConnected.length;
      centroidY = sumY / wellConnected.length;
      hasWellConnected = true;
    } else if (activeNodes.length > 0) {
      const sumX = activeNodes.reduce((sum, n) => sum + n.x, 0);
      const sumY = activeNodes.reduce((sum, n) => sum + n.y, 0);
      centroidX = sumX / activeNodes.length;
      centroidY = sumY / activeNodes.length;
    }
  }

  return nodes.map(node => {
    // If disabled, no movement
    if (node.state === 'disabled') {
      return node;
    }

    let x = node.x;
    let y = node.y;
    let vx = node.vx;
    let vy = node.vy;

    const dx = 50 - x;
    const dy = 50 - y;
    const distanceToCenter = Math.sqrt(dx * dx + dy * dy);

    // Dynamic state updates: check jamming
    let maxJammingIntensity = 0;
    for (const zone of jammingZones) {
      const zdx = x - zone.x;
      const zdy = y - zone.y;
      const distance = Math.sqrt(zdx * zdx + zdy * zdy);
      if (distance <= zone.radius) {
        maxJammingIntensity = Math.max(maxJammingIntensity, zone.intensity);
      }
    }

    const isCurrentlyJammed = maxJammingIntensity > 0;
    let state: NodeState = node.state;
    
    if (isCurrentlyJammed) {
      if (hardening === 'plasma_shield' && node.type === 'heavy') {
        // Heavy units resist jamming in plasma shield mode
        state = 'active';
      } else {
        state = 'jammed';
      }
    } else if (state === 'jammed') {
      state = 'reconfiguring';
    } else if (state === 'reconfiguring' && !node.osFlashing && Math.random() < 0.05) {
      state = 'active';
    }

    // A. OS Flashing state progress
    let osFlashing = node.osFlashing;
    let osFlashProgress = node.osFlashProgress;
    let osImage = node.osImage;
    let maxShield = node.maxShield || NODE_METADATA[node.type].shield;
    let shield = node.shield;

    if (osFlashing) {
      state = 'reconfiguring';
      osFlashProgress = (osFlashProgress || 0) + 3.0 * timeStep;
      if (osFlashProgress >= 100) {
        osFlashing = false;
        osFlashProgress = undefined;
        state = 'active';
        
        // Once OS is fully flashed, recalculate maxShield capacity and fully restore it
        const shieldBonus = osImage ? OS_METADATA[osImage].shieldBonus : 1.0;
        maxShield = NODE_METADATA[node.type].shield * shieldBonus;
        shield = maxShield;
      }
    }

    // B. Shield damage and Self-Repair recovery logic
    if (isCurrentlyJammed && !osFlashing) {
      // Jammed nodes take shield damage from EM bombardment
      const isHeavyResisting = hardening === 'plasma_shield' && node.type === 'heavy';
      const damageFactor = isHeavyResisting ? 0.1 : 0.5;
      const damageAmount = maxJammingIntensity * damageFactor * timeStep;
      shield = Math.max(0, shield - damageAmount);
    } else if (!isCurrentlyJammed && !osFlashing) {
      // Self-repair logic: recover shield over time when not inside a jamming zone
      if (shield < maxShield) {
        const recoverySpeedMultiplier = osImage ? OS_METADATA[osImage].recoverySpeed : 1.0;
        const healingBoost = hardening === 'cryptographic_healing' ? 1.6 : 1.0;
        const baseRecoveryRate = 0.22 * timeStep;
        
        shield = Math.min(maxShield, shield + baseRecoveryRate * recoverySpeedMultiplier * healingBoost);
      }
    }

    // Fetch OS speed multiplier
    const speedMultiplier = osImage ? OS_METADATA[osImage].speedBonus : 1.0;

    // Apply specific formation steering forces
    if (formation === 'orbit') {
      // Rotate around center (50, 50)
      const targetRadius = 25 + (node.type === 'scout' ? 12 : node.type === 'heavy' ? -8 : 0);
      const orbitSpeed = NODE_METADATA[node.type].speed * 0.4 * speedMultiplier;
      
      // Gravitational force pulling in
      const gravForce = (singularityMass * 0.01) * (1 / Math.max(5, distanceToCenter));
      
      // Tangential velocity force
      const angle = Math.atan2(y - 50, x - 50);
      const targetAngle = angle + orbitSpeed * (node.type === 'scout' ? 1.5 : 1.0);
      
      // Calculate target positions
      const tx = 50 + Math.cos(targetAngle) * targetRadius;
      const ty = 50 + Math.sin(targetAngle) * targetRadius;
      
      // Steering
      vx += (tx - x) * 0.05;
      vy += (ty - y) * 0.05;

    } else if (formation === 'shield_wall') {
      // Outer perimeter ring shield
      const targetRadius = 38;
      const angle = Math.atan2(y - 50, x - 50);
      const tx = 50 + Math.cos(angle) * targetRadius;
      const ty = 50 + Math.sin(angle) * targetRadius;
      
      vx += (tx - x) * 0.08 - vx * 0.1;
      vy += (ty - y) * 0.08 - vy * 0.1;

    } else if (formation === 'arrowhead') {
      // Arrowhead/wedge formation pointing up or right
      // Map nodes to a wedge based on index/id
      const idNum = parseInt(node.id.split('-')[1]) || 1;
      const index = idNum % 12;
      const row = Math.floor(index / 3);
      const col = index % 3;
      
      // Base arrowhead shape offset
      const tx = 50 + (col - 1) * 8 - row * 4;
      const ty = 30 + row * 10;
      
      vx += (tx - x) * 0.08 - vx * 0.1;
      vy += (ty - y) * 0.08 - vy * 0.1;

    } else {
      // Scatter/Wander: random walk + gravity
      const wanderX = (Math.random() - 0.5) * 0.2 * speedMultiplier;
      const wanderY = (Math.random() - 0.5) * 0.2 * speedMultiplier;
      
      // Gravity force from singularity
      const gravMagnitude = (singularityMass * 0.005);
      const gravityX = (dx / Math.max(1, distanceToCenter)) * gravMagnitude;
      const gravityY = (dy / Math.max(1, distanceToCenter)) * gravMagnitude;
      
      vx += wanderX + gravityX;
      vy += wanderY + gravityY;
      
      // Push back if too close to singularity
      if (distanceToCenter < 10) {
        vx -= gravityX * 4;
        vy -= gravityY * 4;
      }
    }

    // Apply Auto-Rebalance steering forces if enabled or under autonomous governance
    if (effectiveAutoRebalance) {
      const isUnderConnected = node.connections.length < 2;
      if (isUnderConnected) {
        // Pull under-connected node strongly towards the center of well-connected nodes/swarm centroid
        // to help it rejoin the mesh
        const targetX = hasWellConnected ? centroidX : 50;
        const targetY = hasWellConnected ? centroidY : 50;
        const pullFactor = autonomousGovernance ? 0.11 : 0.08;
        vx += (targetX - x) * pullFactor * speedMultiplier;
        vy += (targetY - y) * pullFactor * speedMultiplier;
      } else {
        // Well-connected node: actively move towards the nearest under-connected node
        // to establish a bridge!
        if (underConnected.length > 0) {
          let closestUnder: ArmyNode | null = null;
          let minDist = Infinity;
          for (const un of underConnected) {
            const dist = Math.sqrt((un.x - x) ** 2 + (un.y - y) ** 2);
            if (dist < minDist) {
              minDist = dist;
              closestUnder = un;
            }
          }
          if (closestUnder) {
            // Relays and scouts steer faster to bridge connections; sentinels/heavies act as local anchors
            const bridgeStrength = node.type === 'relay' ? 0.08 : node.type === 'scout' ? 0.10 : 0.04;
            vx += (closestUnder.x - x) * bridgeStrength * speedMultiplier;
            vy += (closestUnder.y - y) * bridgeStrength * speedMultiplier;
          }
        }
      }
    }

    // Apply Autonomous Governance Trajectory Control (EMP Evasion, Heavy Perimeter Anchoring & Spacing)
    if (autonomousGovernance) {
      for (const zone of jammingZones) {
        const zdx = x - zone.x;
        const zdy = y - zone.y;
        const distToZone = Math.sqrt(zdx * zdx + zdy * zdy) || 0.1;
        const safeMargin = zone.radius + 9;

        const isShieldedHeavy = hardening === 'plasma_shield' && node.type === 'heavy';
        if (isShieldedHeavy) {
          // Shielded Heavy units autonomously hold perimeter outside jamming radius to relay across hazards
          const anchorRadius = zone.radius + 2.5;
          if (distToZone > anchorRadius && distToZone < anchorRadius + 18) {
            vx -= (zdx / distToZone) * 0.05 * speedMultiplier;
            vy -= (zdy / distToZone) * 0.05 * speedMultiplier;
          }
        } else if (distToZone < safeMargin) {
          // Non-heavy units actively evade EMP fields with combined radial repulsion + tangential slipstream
          const urgency = (safeMargin - distToZone) / safeMargin;
          const nx = zdx / distToZone;
          const ny = zdy / distToZone;
          vx += (nx * 0.28 - ny * 0.12) * urgency * speedMultiplier;
          vy += (ny * 0.28 + nx * 0.12) * urgency * speedMultiplier;
        }
      }

      // Autonomous pairwise separation to prevent node clustering and maximize mesh coverage
      for (const other of nodes) {
        if (other.id === node.id || other.state === 'disabled') continue;
        const odx = x - other.x;
        const ody = y - other.y;
        const odist = Math.sqrt(odx * odx + ody * ody);
        if (odist > 0.1 && odist < 8) {
          const push = ((8 - odist) / 8) * 0.08;
          vx += (odx / odist) * push;
          vy += (ody / odist) * push;
        }
      }
    }

    // Apply speed limits
    const maxSpeed = NODE_METADATA[node.type].speed * 2.5 * speedMultiplier;
    const currentSpeed = Math.sqrt(vx * vx + vy * vy);
    if (currentSpeed > maxSpeed) {
      vx = (vx / currentSpeed) * maxSpeed;
      vy = (vy / currentSpeed) * maxSpeed;
    }

    // Integrate position
    x += vx * timeStep;
    y += vy * timeStep;

    // Check canvas boundaries (keep in 2% to 98% range)
    const padding = 4;
    if (x < padding) { x = padding; vx *= -0.5; }
    if (x > 100 - padding) { x = 100 - padding; vx *= -0.5; }
    if (y < padding) { y = padding; vy *= -0.5; }
    if (y > 100 - padding) { y = 100 - padding; vy *= -0.5; }

    // Battery drain (scouts drain faster, active drains slowly, jammed drains faster due to jamming noise)
    let batteryDrain = 0.01;
    if (state === 'jammed') batteryDrain = 0.03;
    if (node.type === 'scout') batteryDrain *= 1.5;
    
    // Operating Systems can reduce battery drain! (e.g. AegisOS has balanced efficiency)
    if (osImage === 'aegis') batteryDrain *= 0.8;
    
    const battery = Math.max(0, node.battery - batteryDrain * timeStep);

    return {
      ...node,
      x,
      y,
      vx,
      vy,
      state: battery <= 0 ? 'disabled' : state,
      battery,
      shield,
      maxShield,
      osFlashing,
      osFlashProgress,
      osImage,
      lastPing: state === 'active' ? Date.now() : node.lastPing
    };
  });
}

// Calculate network connections and signal strengths
export function recalculateMeshConnections(
  nodes: ArmyNode[],
  hardening: HardeningMode
): ArmyNode[] {
  // Clear connections first and rebuild
  const nodesWithClearedConns = nodes.map(n => ({
    ...n,
    connections: [] as string[],
    signalQuality: {} as Record<string, number>
  }));

  // Build range based on hardening mode
  const rangeMultiplier = hardening === 'frequency_hopping' ? 1.35 : 1.0;

  for (let i = 0; i < nodesWithClearedConns.length; i++) {
    const nodeA = nodesWithClearedConns[i];
    if (nodeA.state === 'disabled') continue;

    const rangeBonusA = nodeA.osImage ? OS_METADATA[nodeA.osImage].rangeBonus : 1.0;
    const baseRangeA = NODE_METADATA[nodeA.type].range * rangeMultiplier * rangeBonusA;

    for (let j = i + 1; j < nodesWithClearedConns.length; j++) {
      const nodeB = nodesWithClearedConns[j];
      if (nodeB.state === 'disabled') continue;

      const rangeBonusB = nodeB.osImage ? OS_METADATA[nodeB.osImage].rangeBonus : 1.0;
      const baseRangeB = NODE_METADATA[nodeB.type].range * rangeMultiplier * rangeBonusB;
      
      // Use the average transmission range of both nodes
      const maxRange = (baseRangeA + baseRangeB) / 2;

      const dx = nodeA.x - nodeB.x;
      const dy = nodeA.y - nodeB.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance <= maxRange) {
        // Calculate signal strength (1 at 0 distance, 0 at maxRange)
        let signalQuality = 1 - (distance / maxRange);

        // Jamming degrades signal quality
        if (nodeA.state === 'jammed' || nodeB.state === 'jammed') {
          signalQuality *= 0.15; // highly degraded links
        }

        // Apply cryptographic healing bonus to reliability
        if (hardening === 'cryptographic_healing') {
          signalQuality = Math.min(1.0, signalQuality * 1.2);
        }

        // Connect if signal quality is above 0.05
        if (signalQuality > 0.05) {
          nodeA.connections.push(nodeB.id);
          nodeB.connections.push(nodeA.id);
          
          nodeA.signalQuality[nodeB.id] = signalQuality;
          nodeB.signalQuality[nodeA.id] = signalQuality;
        }
      }
    }
  }

  return nodesWithClearedConns;
}

// Custom function to find the shortest path in the mesh (BFS)
export function findShortestPath(
  startId: string,
  endId: string,
  nodes: ArmyNode[]
): string[] | null {
  const queue: string[][] = [[startId]];
  const visited = new Set<string>([startId]);

  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  while (queue.length > 0) {
    const path = queue.shift()!;
    const lastNodeId = path[path.length - 1];

    if (lastNodeId === endId) {
      return path;
    }

    const lastNode = nodeMap.get(lastNodeId);
    if (!lastNode) continue;

    for (const neighborId of lastNode.connections) {
      const neighbor = nodeMap.get(neighborId);
      // Skip disabled nodes
      if (!neighbor || neighbor.state === 'disabled') continue;

      if (!visited.has(neighborId)) {
        visited.add(neighborId);
        queue.push([...path, neighborId]);
      }
    }
  }

  return null;
}
