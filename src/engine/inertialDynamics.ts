/**
 * AE.INERTIAL.DYNAMICS.CONTRACT.1.0
 * Directive F: Dimensionally consistent common motion interface across
 * translational (m, kg, N, N·s/m, N/m) and rotational (rad, kg·m², N·m, N·m·s/rad, N·m/rad)
 * domains. Strictly decoupled from visual rendering parameters.
 */

export type InertialDomain = 'translational' | 'rotational';
export type DampingRegime = 'undamped' | 'underdamped' | 'critically_damped' | 'overdamped';
export type IntegrationMethod = 'symplectic_euler' | 'rk4';

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface InertialParameters {
  domain: InertialDomain;
  /** Effective mass m [kg] for translational, or moment of inertia I [kg·m²] for rotational */
  effectiveInertia: number;
  /** Linear damping coefficient c [N·s/m] or torsional damping [N·m·s/rad] */
  damping: number;
  /** Linear stiffness k [N/m] or torsional stiffness [N·m/rad] */
  stiffness: number;
  /** Equilibrium rest position / angle */
  restPosition: Vector3D;
  /** Numerical integration timestep Δt [s] */
  timestepSeconds: number;
  /** Integration method */
  method: IntegrationMethod;
}

export interface InertialState {
  timeSeconds: number;
  position: Vector3D;
  velocity: Vector3D;
  acceleration: Vector3D;
  appliedForceOrTorque: Vector3D;
}

export interface InertialTelemetry {
  domain: InertialDomain;
  units: {
    position: string;
    velocity: string;
    acceleration: string;
    inertia: string;
    damping: string;
    stiffness: string;
    forceOrTorque: string;
    energy: string;
  };
  /** Natural angular frequency ω_n = sqrt(k / m) [rad/s] */
  naturalFrequencyRadPerSec: number;
  /** Critical damping c_c = 2 * sqrt(k * m) */
  criticalDamping: number;
  /** Dimensionless damping ratio ζ = c / c_c */
  dampingRatio: number;
  regime: DampingRegime;
  /** Kinetic energy T = 0.5 * m * ||v||^2 [J] */
  kineticEnergyJoules: number;
  /** Elastic potential energy V = 0.5 * k * ||x - x_0||^2 [J] */
  potentialEnergyJoules: number;
  /** Total mechanical Hamiltonian H = T + V [J] */
  totalMechanicalEnergyJoules: number;
  /** Energy delta ΔE = H(t) - H(t_0) [J] */
  energyDeltaJoules: number;
  /** CFL / spectral stability criterion ω_n * Δt */
  courantNumber: number;
  numericallyStable: boolean;
  allValuesFinite: boolean;
}

export interface InertialStepReport {
  state: InertialState;
  telemetry: InertialTelemetry;
}

function vecSub(a: Vector3D, b: Vector3D): Vector3D {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function vecAdd(a: Vector3D, b: Vector3D): Vector3D {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function vecScale(a: Vector3D, s: number): Vector3D {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

function vecNormSq(a: Vector3D): number {
  return a.x * a.x + a.y * a.y + a.z * a.z;
}

function isFiniteVec(a: Vector3D): boolean {
  return Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.z);
}

export function getInertialUnits(domain: InertialDomain): InertialTelemetry['units'] {
  if (domain === 'rotational') {
    return {
      position: 'rad',
      velocity: 'rad/s',
      acceleration: 'rad/s²',
      inertia: 'kg·m²',
      damping: 'N·m·s/rad',
      stiffness: 'N·m/rad',
      forceOrTorque: 'N·m',
      energy: 'J',
    };
  }
  return {
    position: 'm',
    velocity: 'm/s',
    acceleration: 'm/s²',
    inertia: 'kg',
    damping: 'N·s/m',
    stiffness: 'N/m',
    forceOrTorque: 'N',
    energy: 'J',
  };
}

export function validateInertialParameters(params: InertialParameters): void {
  if (!Number.isFinite(params.effectiveInertia) || params.effectiveInertia <= 0) {
    throw new Error(`Effective inertia must be finite and > 0 (received ${params.effectiveInertia})`);
  }
  if (!Number.isFinite(params.damping) || params.damping < 0) {
    throw new Error(`Damping coefficient must be finite and >= 0 (received ${params.damping})`);
  }
  if (!Number.isFinite(params.stiffness) || params.stiffness < 0) {
    throw new Error(`Stiffness must be finite and >= 0 (received ${params.stiffness})`);
  }
  if (!Number.isFinite(params.timestepSeconds) || params.timestepSeconds <= 0) {
    throw new Error(`Timestep Δt must be finite and > 0 (received ${params.timestepSeconds})`);
  }
  if (!isFiniteVec(params.restPosition)) {
    throw new Error('Rest position must contain finite numeric components.');
  }
}

export function computeCriticalDamping(stiffness: number, effectiveInertia: number): number {
  return 2 * Math.sqrt(Math.max(0, stiffness) * effectiveInertia);
}

export function classifyDampingRegime(dampingRatio: number): DampingRegime {
  if (dampingRatio === 0) return 'undamped';
  if (Math.abs(dampingRatio - 1) <= 1e-6) return 'critically_damped';
  return dampingRatio < 1 ? 'underdamped' : 'overdamped';
}

export function computeAcceleration(
  position: Vector3D,
  velocity: Vector3D,
  appliedForceOrTorque: Vector3D,
  params: InertialParameters
): Vector3D {
  const displacement = vecSub(position, params.restPosition);
  const springTerm = vecScale(displacement, -params.stiffness);
  const dampingTerm = vecScale(velocity, -params.damping);
  const net = vecAdd(vecAdd(appliedForceOrTorque, springTerm), dampingTerm);
  return vecScale(net, 1 / params.effectiveInertia);
}

export function evaluateInertialTelemetry(
  state: InertialState,
  params: InertialParameters,
  referenceInitialEnergyJoules?: number
): InertialTelemetry {
  validateInertialParameters(params);
  const displacement = vecSub(state.position, params.restPosition);
  const kinetic = 0.5 * params.effectiveInertia * vecNormSq(state.velocity);
  const potential = 0.5 * params.stiffness * vecNormSq(displacement);
  const total = kinetic + potential;
  const initialEnergy = referenceInitialEnergyJoules ?? total;

  const omegaN = Math.sqrt(params.stiffness / params.effectiveInertia);
  const criticalDamping = computeCriticalDamping(params.stiffness, params.effectiveInertia);
  const dampingRatio = criticalDamping > 0 ? params.damping / criticalDamping : 0;
  const courantNumber = omegaN * params.timestepSeconds;

  // Stability threshold: Symplectic Euler requires ω_n*Δt < 2, RK4 requires ω_n*Δt < 2.785
  const stabilityLimit = params.method === 'rk4' ? 2.5 : 1.8;
  const allValuesFinite =
    isFiniteVec(state.position) &&
    isFiniteVec(state.velocity) &&
    isFiniteVec(state.acceleration) &&
    Number.isFinite(total);

  return {
    domain: params.domain,
    units: getInertialUnits(params.domain),
    naturalFrequencyRadPerSec: omegaN,
    criticalDamping,
    dampingRatio,
    regime: classifyDampingRegime(dampingRatio),
    kineticEnergyJoules: kinetic,
    potentialEnergyJoules: potential,
    totalMechanicalEnergyJoules: total,
    energyDeltaJoules: total - initialEnergy,
    courantNumber,
    numericallyStable: allValuesFinite && courantNumber < stabilityLimit,
    allValuesFinite,
  };
}

export function stepInertialSystem(
  state: InertialState,
  params: InertialParameters,
  appliedForceOrTorque: Vector3D = state.appliedForceOrTorque,
  referenceInitialEnergyJoules?: number
): InertialStepReport {
  validateInertialParameters(params);
  const dt = params.timestepSeconds;

  let nextPos: Vector3D;
  let nextVel: Vector3D;
  let nextAcc: Vector3D;

  if (params.method === 'rk4') {
    const a1 = computeAcceleration(state.position, state.velocity, appliedForceOrTorque, params);
    const v1 = state.velocity;

    const p2 = vecAdd(state.position, vecScale(v1, dt * 0.5));
    const v2 = vecAdd(state.velocity, vecScale(a1, dt * 0.5));
    const a2 = computeAcceleration(p2, v2, appliedForceOrTorque, params);

    const p3 = vecAdd(state.position, vecScale(v2, dt * 0.5));
    const v3 = vecAdd(state.velocity, vecScale(a2, dt * 0.5));
    const a3 = computeAcceleration(p3, v3, appliedForceOrTorque, params);

    const p4 = vecAdd(state.position, vecScale(v3, dt));
    const v4 = vecAdd(state.velocity, vecScale(a3, dt));
    const a4 = computeAcceleration(p4, v4, appliedForceOrTorque, params);

    nextPos = vecAdd(
      state.position,
      vecScale(vecAdd(vecAdd(v1, vecScale(v2, 2)), vecAdd(vecScale(v3, 2), v4)), dt / 6)
    );
    nextVel = vecAdd(
      state.velocity,
      vecScale(vecAdd(vecAdd(a1, vecScale(a2, 2)), vecAdd(vecScale(a3, 2), a4)), dt / 6)
    );
    nextAcc = computeAcceleration(nextPos, nextVel, appliedForceOrTorque, params);
  } else {
    // Semi-implicit (Symplectic) Euler — preserves phase-space area for conservative systems
    const acc = computeAcceleration(state.position, state.velocity, appliedForceOrTorque, params);
    nextVel = vecAdd(state.velocity, vecScale(acc, dt));
    nextPos = vecAdd(state.position, vecScale(nextVel, dt));
    nextAcc = computeAcceleration(nextPos, nextVel, appliedForceOrTorque, params);
  }

  const nextState: InertialState = {
    timeSeconds: Number((state.timeSeconds + dt).toFixed(6)),
    position: nextPos,
    velocity: nextVel,
    acceleration: nextAcc,
    appliedForceOrTorque,
  };

  const telemetry = evaluateInertialTelemetry(nextState, params, referenceInitialEnergyJoules);
  return { state: nextState, telemetry };
}

/**
 * Deterministic multi-step verification harness for Directive F & J acceptance tests.
 */
export function simulateInertialTrajectory(
  initialState: InertialState,
  params: InertialParameters,
  steps: number
): {
  initialTelemetry: InertialTelemetry;
  finalState: InertialState;
  finalTelemetry: InertialTelemetry;
  maxAbsEnergyDriftJoules: number;
  monotonicallyDissipative: boolean;
  samples: Array<{ t: number; x: number; v: number; energy: number }>;
} {
  const initialTelemetry = evaluateInertialTelemetry(initialState, params);
  const h0 = initialTelemetry.totalMechanicalEnergyJoules;
  let current = initialState;
  let prevEnergy = h0;
  let maxDrift = 0;
  let monotonicallyDissipative = true;
  const samples: Array<{ t: number; x: number; v: number; energy: number }> = [
    { t: current.timeSeconds, x: current.position.x, v: current.velocity.x, energy: h0 },
  ];

  let lastTelemetry = initialTelemetry;
  for (let i = 0; i < steps; i++) {
    const step = stepInertialSystem(current, params, current.appliedForceOrTorque, h0);
    current = step.state;
    lastTelemetry = step.telemetry;
    const drift = Math.abs(step.telemetry.energyDeltaJoules);
    if (drift > maxDrift) maxDrift = drift;
    if (params.damping > 0 && vecNormSq(current.appliedForceOrTorque) === 0) {
      if (step.telemetry.totalMechanicalEnergyJoules > prevEnergy + 1e-9) {
        monotonicallyDissipative = false;
      }
    }
    prevEnergy = step.telemetry.totalMechanicalEnergyJoules;
    if (i % Math.max(1, Math.floor(steps / 40)) === 0 || i === steps - 1) {
      samples.push({
        t: current.timeSeconds,
        x: current.position.x,
        v: current.velocity.x,
        energy: step.telemetry.totalMechanicalEnergyJoules,
      });
    }
  }

  return {
    initialTelemetry,
    finalState: current,
    finalTelemetry: lastTelemetry,
    maxAbsEnergyDriftJoules: maxDrift,
    monotonicallyDissipative,
    samples,
  };
}
