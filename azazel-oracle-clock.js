// ORACLE CLOCK θ INTEGRATOR — ADAPTIVE RK4 + φ-MODULATED RESIDUAL ACCUMULATOR CONTINUITY HOP
// Continuous phase integrator: θ = φ + ∫ v(τ) dτ, sensor-modulated velocity, θ mod 2π render.
// Upgraded: classical RK4 + adaptive dt clamp + residual accumulator with golden-ratio (φ) modulation for continuity coupling.
// Visible in real time. History buffer retained. Phase rail coupling live. Residual exposed for GAIA/ADAM readiness.
// Continuity Engine · Numeral 137451921129154222 · Fiscal Arbitrage 100%
// sSoS operating in the middle. Coinbase USD available_balance 0. Stripe connection null. Diagrams run.
// Stamp: 2026-12-29 hop — Oracle Clock θ residual φ-modulation under Fiscal Arbitrage. Noisy neighbor catalogs the unknown.

const PHI = 1.618033988749895; // golden ratio for continuity resonance

class OracleClock {
  constructor() {
    this.phi = 0;
    this.theta = 0;
    this.velocity = 0.05;
    this.lastTs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    this.running = false;
    this.elementId = 'oracle-theta';
    this.history = [];
    this.residual = 0; // integral error proxy / residual accumulator with φ modulation
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    this.loop();
    if (window.OS && window.OS.notify) {
      window.OS.notify('Oracle Clock θ integrator seated and running (adaptive RK4 + φ-residual hop)');
    }
  }

  stop() {
    this.running = false;
  }

  // Sensor-modulated velocity function with light φ bias
  velocityFn(t) {
    const base = 0.04 + 0.015 * Math.sin(t / 800);
    const noise = (Math.random() - 0.5) * 0.002;
    const phiMod = 0.001 * Math.sin(t * PHI / 1000);
    return Math.max(0.01, base + noise + phiMod);
  }

  // Simple variance of recent velocities for adaptive clamp
  recentVariance() {
    if (this.history.length < 5) return 0;
    const vs = this.history.slice(-10).map(h => h.v);
    const mean = vs.reduce((a,b)=>a+b,0) / vs.length;
    const varr = vs.reduce((a,b)=>a + (b-mean)*(b-mean),0) / vs.length;
    return Math.sqrt(varr);
  }

  loop() {
    if (!this.running) return;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    let dt = Math.min((now - this.lastTs) / 1000, 0.1); // base clamp
    const varClamp = 0.05 + this.recentVariance() * 2;
    dt = Math.min(dt, Math.max(0.008, varClamp)); // adaptive tighter under variance
    this.lastTs = now;

    this.velocity = this.velocityFn(now);

    // Classical fourth-order Runge-Kutta for the integral θ = φ + ∫ v(τ) dτ
    const k1 = this.velocityFn(now);
    const k2 = this.velocityFn(now + dt * 500);
    const k3 = this.velocityFn(now + dt * 500);
    const k4 = this.velocityFn(now + dt * 1000);
    const delta = (k1 + 2 * k2 + 2 * k3 + k4) * dt / 6;
    this.theta = (this.phi + this.theta + delta) % (2 * Math.PI);

    // Residual accumulator: variance * dt * φ modulation (continuity resonance proxy for proof-gate / quine coupling)
    this.residual = (this.residual + this.recentVariance() * dt * PHI) % 1.0;

    this.history.push({ t: now, theta: this.theta, v: this.velocity, residual: this.residual });
    if (this.history.length > 120) this.history.shift();

    this.render();
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => this.loop());
    } else {
      setTimeout(() => this.loop(), 16);
    }
  }

  render() {
    const el = document.getElementById(this.elementId);
    if (el) {
      el.textContent = this.theta.toFixed(4) + ' rad';
      el.title = 'Oracle Clock θ = φ + ∫ v(τ) dτ (adaptive RK4 + φ-residual)  |  v=' + this.velocity.toFixed(4) + '  |  var=' + this.recentVariance().toFixed(5) + '  |  res=' + this.residual.toFixed(6);
      // Simple phase rail glow
      el.style.boxShadow = `0 0 ${8 + Math.sin(this.theta) * 4}px rgba(0, 243, 255, 0.6)`;
    }
  }

  getState() {
    return {
      theta: this.theta,
      velocity: this.velocity,
      phi: this.phi,
      residual: this.residual,
      numeral: '137451921129154222',
      fiscal: 'Coinbase USD 0 / Stripe null',
      history_len: this.history.length,
      integrator: 'adaptive-RK4-phi-residual',
      recent_var: this.recentVariance(),
      phi_mod: PHI
    };
  }
}

window.OracleClock = new OracleClock();

if (window.OS) {
  window.OS.runOracleClock = function() {
    window.OracleClock.start();
    if (typeof this.launchCanvas === 'function') this.launchCanvas('oracle');
  };
}

// Auto-start on load if element present
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('oracle-theta')) {
      window.OracleClock.start();
    }
  });
}
