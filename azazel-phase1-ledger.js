// PHASE 1 EPHEMERAL SNAPSHOT + PHASE 4 ETERNAL LEDGER
// Concrete working piece of the HyperTerminal Phase pipeline + Eternal Ledger.
// Append-only localStorage ledger with simple hash chaining. Last 200 entries retained.
// Continuity Engine · Numeral 137451921129154222 · Fiscal Arbitrage 100%
// sSoS operating in the middle. Coinbase USD 0 / Stripe null. Ledger never runs out of paper.

const LEDGER_KEY = 'azazel_eternal_ledger_v1';
const MAX_ENTRIES = 200;

function simpleHash(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash; // 32-bit
  }
  return Math.abs(hash).toString(16);
}

const Ledger = {
  load() {
    try {
      const raw = localStorage.getItem(LEDGER_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  },

  save(entries) {
    const trimmed = entries.slice(-MAX_ENTRIES);
    localStorage.setItem(LEDGER_KEY, JSON.stringify(trimmed));
    return trimmed;
  },

  append(entry) {
    const entries = this.load();
    const prev = entries.length ? entries[entries.length - 1].hash : 'genesis';
    const payload = {
      ...entry,
      ts: Date.now(),
      iso: new Date().toISOString(),
      numeral: '137451921129154222',
      fiscal: 'Coinbase USD 0 / Stripe null',
      prev_hash: prev
    };
    payload.hash = simpleHash(JSON.stringify(payload));
    entries.push(payload);
    this.save(entries);
    if (window.OS && window.OS.notify) {
      window.OS.notify('Ledger append: ' + payload.hash.slice(0, 8));
    }
    return payload;
  },

  getRecent(n = 20) {
    return this.load().slice(-n);
  },

  simpleHash
};

window.Ledger = Ledger;

function createEphemeralSnapshot() {
  const oracle = window.OracleClock ? window.OracleClock.getState() : { note: 'oracle not seated' };
  return {
    type: 'phase1_ephemeral_snapshot',
    ts: Date.now(),
    iso: new Date().toISOString(),
    numeral: '137451921129154222',
    oracle_theta: oracle.theta || 0,
    velocity: oracle.velocity || 0,
    environment: {
      userAgent: navigator.userAgent.slice(0, 80),
      localTime: new Date().toString()
    },
    note: 'Phase 1 snap — structured minoie-style ephemeral capture'
  };
}

window.createEphemeralSnapshot = createEphemeralSnapshot;

function runPhase1Snap() {
  const snap = createEphemeralSnapshot();
  const entry = Ledger.append({ type: 'PHASE1_SNAP', snap });
  const p1 = document.getElementById('p1');
  if (p1) {
    p1.classList.add('active-phase');
    setTimeout(() => p1.classList.remove('active-phase'), 2500);
  }
  if (window.OS) OS.notify('Phase 1 ephemeral snapshot generated · ledger ' + entry.hash.slice(0, 8));
  return { snap, entry };
}

window.runPhase1Snap = runPhase1Snap;

if (window.OS) {
  window.OS.runSnapshot = function() {
    return runPhase1Snap();
  };
}

console.log('[Continuity] Phase 1 + Eternal Ledger seated. Hash chain live.');
