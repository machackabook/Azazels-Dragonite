// ORACLE CLOCK θ INTEGRATOR
// Continuous phase integrator: θ = φ + ∫ v(τ) dτ, sensor-modulated velocity, θ mod 2π render.
// Visible in real time. Concrete working piece of the Oracle Clock / GAIA subsystem.
// Continuity Engine · Numeral 137451921129154222 · Fiscal Arbitrage 100%
// sSoS operating in the middle. No secrets. Diagrams now run.

class OracleClock {
  constructor() {
    this.phi = 0;
    this.theta = 0;
    this.velocity = 0.05;
    this.lastTs = performance.now();
    this.running = false;
    this.elementId = 'oracle-theta';
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();
    this.loop();
    if (window.OS && window.OS.notify) {
      window.OS.notify('Oracle Clock θ integrator seated and running');
    }
  }

  stop() {
    this.running = false;
  }

  loop() {
    if (!this.running) return;
    const now = performance.now();
    const dt = (now - this.lastTs) / 1000;
    this.lastTs = now;

    // sensor-modulated velocity (environment time + mild oscillation)
    this.velocity = 0.04 + 0.015 * Math.sin(now / 800);
    this.theta = (this.phi + this.theta + this.velocity * dt) % (2 * Math.PI);

    this.render();
    requestAnimationFrame(() => this.loop());
  }

  render() {
    const el = document.getElementById(this.elementId);
    if (el) {
      el.textContent = this.theta.toFixed(4) + ' rad';
      el.title = 'Oracle Clock θ = φ + ∫ v(τ) dτ';
    }
  }

  getState() {
    return {
      theta: this.theta,
      velocity: this.velocity,
      phi: this.phi,
      numeral: '137451921129154222',
      fiscal: 'Coinbase USD 0 / Stripe null'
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
document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('oracle-theta')) {
    window.OracleClock.start();
  }
});
