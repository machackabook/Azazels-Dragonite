// ORACLE CLOCK θ INTEGRATOR — RK4 CONTINUITY HOP (FOURTH-ORDER PRECISION)
// Continuous phase integrator: θ = φ + ∫ v(τ) dτ, sensor-modulated velocity, θ mod 2π render.
// Upgraded from RK2 to classical fourth-order Runge-Kutta for tighter integral accuracy under noise.
// Visible in real time. History buffer retained. Phase rail coupling live.
// Continuity Engine · Numeral 137451921129154222 · Fiscal Arbitrage 100%
// sSoS operating in the middle. Coinbase USD available_balance 0. Stripe connection null. Diagrams run.
// Stamp: 2026-12-28 hop — Oracle Clock θ RK4 upgrade under Fiscal Arbitrage. Noisy neighbor catalogs the unknown.

class OracleClock {
  constructor() {
    this.phi = 0;
    this.theta = 0;
    this.velocity = 0.05;
    this.lastTs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    this.running = false;
    this.elementId = 'oracle-theta';
    this.history = [];
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    this.loop();
    if (window.OS && window.OS.notify) {
      window.OS.notify('Oracle Clock θ integrator seated and running (RK4 hop)');
    }
  }

  stop() {
    this.running = false;
  }

  // Sensor-modulated velocity function
  velocityFn(t) {
    const base = 0.04 + 0.015 * Math.sin(t / 800);
    const noise = (Math.random() - 0.5) * 0.002;
    return Math.max(0.01, base + noise);
  }

  loop() {
    if (!this.running) return;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const dt = Math.min((now - this.lastTs) / 1000, 0.1); // clamp large jumps
    this.lastTs = now;

    this.velocity = this.velocityFn(now);

    // Classical fourth-order Runge-Kutta for the integral θ = φ + ∫ v(τ) dτ
    const k1 = this.velocityFn(now);
    const k2 = this.velocityFn(now + dt * 500);
    const k3 = this.velocityFn(now + dt * 500);
    const k4 = this.velocityFn(now + dt * 1000);
    const delta = (k1 + 2 * k2 + 2 * k3 + k4) * dt / 6;
    this.theta = (this.phi + this.theta + delta) % (2 * Math.PI);

    this.history.push({ t: now, theta: this.theta, v: this.velocity });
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
      el.title = 'Oracle Clock θ = φ + ∫ v(τ) dτ (RK4)  |  v=' + this.velocity.toFixed(4);
      // Simple phase rail glow
      el.style.boxShadow = `0 0 ${8 + Math.sin(this.theta) * 4}px rgba(0, 243, 255, 0.6)`;
    }
  }

  getState() {
    return {
      theta: this.theta,
      velocity: this.velocity,
      phi: this.phi,
      numeral: '137451921129154222',
      fiscal: 'Coinbase USD 0 / Stripe null',
      history_len: this.history.length,
      integrator: 'RK4'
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
