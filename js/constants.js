(function (ns) {
  'use strict';

  ns.CONSTANTS = {
    // Logical coordinate space for consistent layout scaling
    DESIGN_WIDTH: 960,
    DESIGN_HEIGHT: 640,

    // Arena & solid icy platform geometry (shared by physics + renderer)
    GROUND_Y: 586,
    PLATFORM: {
      x: 290,
      y: 540,
      w: 380,
      h: 34
    },

    // Player movement & gravity physics
    PLAYER: {
      w: 24,
      h: 38,
      accel: 1650,
      maxSpeed: 280,
      friction: 11.5,
      gravity: 1350,
      jumpVelocity: -520
    },

    // Frame timing
    MAX_DT: 0.05,
    FIXED_STEP: 1 / 60,

    // Manometer pressure range (kPa)
    PRESSURE_MIN: 0,
    PRESSURE_MAX: 100,
    START_PRESSURE: 50,

    // Per-tank safe pressure range & blowout threshold (kPa)
    TANK_SAFE_MIN: 20,
    TANK_SAFE_MAX: 80,
    TANK_WARN_MAX: 90,
    TANK_BLOWOUT_MAX: 98,

    // Valve & physics tuning
    PUMP_ACCEL: 118,          // Upward acceleration when intake valve is open
    VENT_ACCEL: -130,         // Downward acceleration when bleed valve is open
    AMBIENT_GRAVITY: -28,     // Gentle downward drift when valves are closed
    FLUID_DRAG: 2.35,         // Damping factor for viscous glacial brine
    MAX_VELOCITY: 72,
    WALL_BOUNCE: -0.25,

    // Stability / health
    MAX_STABILITY: 100,
    REGEN_IN_BAND: 7.5,
    REGEN_IN_CORE: 13.0,
    DRAIN_OUTSIDE: 19.0,
    DRAIN_CRITICAL: 34.0,

    // Scoring
    BASE_SCORE_RATE: 120,
    CORE_BONUS_MULT: 2.0,
    LEVEL_UP_SECONDS: 18,
    MAX_HISTORY_POINTS: 140,

    // Target zone defaults
    INITIAL_BAND_HEIGHT: 22,
    MIN_BAND_HEIGHT: 10,
    CORE_RATIO: 0.36,

    // Level names for atmospheric depth progression
    LEVELS: [
      { name: 'TUTORIAL ROOM', bandHeight: 24, surgeAmp: 0, targetSpeed: 0, cornices: false, dualTargets: false, timeLimit: 0 },
      { name: 'CREVASSE LANES', bandHeight: 19, surgeAmp: 22, targetSpeed: 0.72, cornices: true, dualTargets: true, timeLimit: 24 },
      { name: 'FIRN VAULT', bandHeight: 16.5, surgeAmp: 24, targetSpeed: 0.78, cornices: true, dualTargets: true, timeLimit: 28 },
      { name: 'BASAL CONDUIT', bandHeight: 14, surgeAmp: 28, targetSpeed: 0.94, cornices: true, dualTargets: true, timeLimit: 32 },
      { name: 'ABYSSAL TRENCH', bandHeight: 12, surgeAmp: 32, targetSpeed: 1.14, cornices: true, dualTargets: true, timeLimit: 36 }
    ],

    // Palette
    COLORS: {
      skyTop: '#071522',
      skyMid: '#0d263b',
      skyBottom: '#153a54',
      glacierFar: '#123149',
      glacierNear: '#0e283d',
      brassDark: '#4f3c22',
      brassMid: '#9c7c48',
      brassLight: '#dfbe7e',
      glassEdge: 'rgba(182, 238, 255, 0.52)',
      glassTint: 'rgba(116, 210, 240, 0.08)',
      fluidLow: '#1174a8',
      fluidMid: '#2cc8f0',
      fluidHigh: '#9ff5ff',
      safe: '#42f5b3',
      warn: '#ffd166',
      danger: '#ff5c72',
      text: '#e9f7ff',
      textMuted: 'rgba(205, 232, 247, 0.68)'
    }
  };
})(window.GlacierManometer = window.GlacierManometer || {});
