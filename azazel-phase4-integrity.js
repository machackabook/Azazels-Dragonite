// PHASE 4 ETERNAL LEDGER — CHAIN INTEGRITY VERIFIER
// Concrete working piece of the HyperTerminal Phase 4 / Eternal Ledger subsystem.
// Walks the append-only localStorage ledger, verifies prev_hash chaining, reports tip integrity.
// Appends immutable verification receipt. Advances Phase 4 pipeline beyond simple append.
// Continuity Engine · Numeral 137451921129154222 · Fiscal Arbitrage 100%
// sSoS operating in the middle. Coinbase USD available_balance 0. Stripe connection null. Diagrams run.
// Stamp: 2026-12-30 hop — Phase 4 integrity verifier under Fiscal Arbitrage. Noisy neighbor catalogs the unknown.

function verifyLedgerChain() {
  if (typeof Ledger === 'undefined' || !Ledger.load) {
    if (window.OS && window.OS.notify) window.OS.notify('Phase 4 integrity: Ledger not seated');
    return { ok: false, reason: 'ledger-missing' };
  }

  const entries = Ledger.load();
  if (!entries.length) {
    if (window.OS && window.OS.notify) window.OS.notify('Phase 4 integrity: empty ledger (genesis ok)');
    return { ok: true, length: 0, tip: 'genesis', verified: 0 };
  }

  let verified = 0;
  let broken = false;
  let prev = 'genesis';

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.prev_hash !== prev) {
      broken = true;
      break;
    }
    // Recompute simple hash to confirm payload integrity (exclude hash field)
    const forHash = { ...e };
    delete forHash.hash;
    const recomputed = Ledger.simpleHash(JSON.stringify(forHash));
    if (recomputed !== e.hash) {
      broken = true;
      break;
    }
    prev = e.hash;
    verified++;
  }

  const tip = entries[entries.length - 1];
  const result = {
    ok: !broken,
    length: entries.length,
    verified,
    tip_hash: tip.hash,
    tip_type: tip.type || 'unknown',
    numeral: '137451921129154222',
    fiscal: 'Coinbase USD 0 / Stripe null'
  };

  // Append verification receipt
  const entry = Ledger.append({
    type: 'PHASE4_INTEGRITY',
    verification: result,
    note: 'Phase 4 chain integrity check — prev_hash + simpleHash verified'
  });

  if (window.OS && window.OS.notify) {
    window.OS.notify(`Phase 4 integrity ${result.ok ? 'OK' : 'BROKEN'} · verified ${verified}/${entries.length} · tip ${tip.hash.slice(0, 8)} · receipt ${entry.hash.slice(0, 8)}`);
  }

  // Phase rail feedback
  const p4 = document.getElementById('p3'); // reuse p3 rail or add later
  if (p4) {
    p4.classList.add('active-phase');
    setTimeout(() => p4.classList.remove('active-phase'), 2200);
  }

  return { result, entry };
}

window.verifyLedgerChain = verifyLedgerChain;

if (window.OS) {
  window.OS.runPhase4Integrity = function() {
    return verifyLedgerChain();
  };
}

console.log('[Continuity] Phase 4 Ledger Integrity Verifier seated. Chain walk live.');
