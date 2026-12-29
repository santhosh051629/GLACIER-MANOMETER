(function (ns) {
  'use strict';

  const C = ns.CONSTANTS;
  const BEST_KEY = 'glacier_manometer_best_v1';

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new ns.Renderer(canvas);
      this.particles = new ns.ParticleSystem(C.DESIGN_WIDTH, C.DESIGN_HEIGHT);
      this.sound = new ns.SoundEngine();

      this.rafId = null;
      this.lastTime = 0;
      this.accumulator = 0;
      this.historyTimer = 0;

      this.input = {
        pumpKey: false,
        ventKey: false,
        pumpPointer: false,
        ventPointer: false
      };

      this.state = {
        phase: 'title', // 'title' | 'playing' | 'paused' | 'gameover'
        elapsed: 0,
        playTime: 0,
        levelIndex: 0,
        levelName: C.LEVELS[0].name,
        pressure: C.START_PRESSURE,
        velocity: 0,
        targetCenter: 50,
        bandHeight: C.LEVELS[0].bandHeight,
        stability: C.MAX_STABILITY,
        score: 0,
        bestScore: this.loadBestScore(),
        multiplier: 1.0,
        inBand: true,
        inCore: true,
        pumping: false,
        venting: false,
        shake: 0,
        muted: false,
        history: [C.START_PRESSURE]
      };

      this.bindEvents();
      this.handleResize();
    }

    loadBestScore() {
      try {
        const raw = window.localStorage.getItem(BEST_KEY);
        const val = parseFloat(raw);
        return Number.isFinite(val) ? val : 0;
      } catch (e) {
        return 0;
      }
    }

    saveBestScore(score) {
      try {
        window.localStorage.setItem(BEST_KEY, String(Math.floor(score)));
      } catch (e) {
        // Ignore storage errors in private browsing
      }
    }

    startLoop() {
      if (this.rafId !== null) return;
      this.lastTime = performance.now();
      const tick = (now) => {
        const rawDt = (now - this.lastTime) / 1000;
        this.lastTime = now;
        const dt = Math.min(Math.max(rawDt, 0), C.MAX_DT);

        this.accumulator += dt;
        while (this.accumulator >= C.FIXED_STEP) {
          this.update(C.FIXED_STEP);
          this.accumulator -= C.FIXED_STEP;
        }

        this.renderer.render(this.state, this.particles);
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    }

    startGame() {
      const s = this.state;
      s.phase = 'playing';
      s.playTime = 0;
      s.levelIndex = 0;
      s.levelName = C.LEVELS[0].name;
      s.pressure = C.START_PRESSURE;
      s.velocity = 0;
      s.targetCenter = 50;
      s.bandHeight = C.LEVELS[0].bandHeight;
      s.stability = C.MAX_STABILITY;
      s.score = 0;
      s.multiplier = 1.0;
      s.inBand = true;
      s.inCore = true;
      s.shake = 0;
      s.history = [C.START_PRESSURE];
      this.historyTimer = 0;
      this.sound.playClick(520);
    }

    togglePause() {
      if (this.state.phase === 'playing') {
        this.state.phase = 'paused';
      } else if (this.state.phase === 'paused') {
        this.state.phase = 'playing';
      }
    }

    update(dt) {
      const s = this.state;
      s.elapsed += dt;
      s.shake = Math.max(0, s.shake - dt * 3.2);

      // Gentle ambient motion on title screen
      if (s.phase === 'title') {
        s.pressure = 50 + Math.sin(s.elapsed * 0.9) * 18;
        s.targetCenter = 50 + Math.sin(s.elapsed * 0.55) * 12;
        this.pushHistory(dt, s.pressure);
        this.particles.update(dt, 0);
        return;
      }

      if (s.phase !== 'playing') {
        this.particles.update(dt, 0);
        return;
      }

      s.playTime += dt;

      // Advance depth level
      const newLevel = Math.min(
        C.LEVELS.length - 1,
        Math.floor(s.playTime / C.LEVEL_UP_SECONDS)
      );
      if (newLevel !== s.levelIndex) {
        s.levelIndex = newLevel;
        s.levelName = C.LEVELS[newLevel].name;
        this.sound.playLevelUp();
        this.particles.spawnSteam(C.DESIGN_WIDTH * 0.5, 110, 18, 'rgba(66, 245, 179, 0.85)', true);
      }

      const lvl = C.LEVELS[s.levelIndex];
      s.bandHeight = lvl.bandHeight;

      // Drifting target calibration zone
      const drift =
        Math.sin(s.playTime * lvl.targetSpeed) * 20 +
        Math.sin(s.playTime * lvl.targetSpeed * 0.43 + 1.4) * 10;
      s.targetCenter = Math.max(18, Math.min(82, 50 + drift));

      // Geothermal surge force
      const surge =
        Math.sin(s.playTime * (1.2 + s.levelIndex * 0.25)) * lvl.surgeAmp * 0.55 +
        Math.cos(s.playTime * 2.15 + 0.7) * lvl.surgeAmp * 0.35;

      // Player valve control
      s.pumping = this.input.pumpKey || this.input.pumpPointer;
      s.venting = this.input.ventKey || this.input.ventPointer;

      let accel = C.AMBIENT_GRAVITY + surge;
      if (s.pumping) accel += C.PUMP_ACCEL;
      if (s.venting) accel += C.VENT_ACCEL;

      s.velocity += accel * dt;
      s.velocity *= Math.max(0, 1 - C.FLUID_DRAG * dt);
      s.velocity = Math.max(-C.MAX_VELOCITY, Math.min(C.MAX_VELOCITY, s.velocity));

      s.pressure += s.velocity * dt;

      // Boundary clamps & steam bursts
      if (s.pressure <= C.PRESSURE_MIN) {
        s.pressure = C.PRESSURE_MIN;
        s.velocity = Math.abs(s.velocity) * Math.abs(C.WALL_BOUNCE);
        s.shake = Math.min(1, s.shake + 0.35);
        this.particles.spawnSteam(C.DESIGN_WIDTH * 0.5, 540, 6, 'rgba(255, 92, 114, 0.85)', true);
      } else if (s.pressure >= C.PRESSURE_MAX) {
        s.pressure = C.PRESSURE_MAX;
        s.velocity = -Math.abs(s.velocity) * Math.abs(C.WALL_BOUNCE);
        s.shake = Math.min(1, s.shake + 0.35);
        this.particles.spawnSteam(C.DESIGN_WIDTH * 0.5, 112, 8, 'rgba(255, 210, 220, 0.9)', true);
      }

      // Check calibration zone
      const diff = Math.abs(s.pressure - s.targetCenter);
      const halfBand = s.bandHeight * 0.5;
      s.inBand = diff <= halfBand;
      s.inCore = diff <= halfBand * C.CORE_RATIO;

      if (s.inBand) {
        const mult = s.inCore ? C.CORE_BONUS_MULT : 1.0;
        s.multiplier = Math.min(5.0, s.multiplier + dt * (s.inCore ? 0.55 : 0.22));
        s.score += C.BASE_SCORE_RATE * mult * s.multiplier * dt;
        s.stability = Math.min(
          C.MAX_STABILITY,
          s.stability + (s.inCore ? C.REGEN_IN_CORE : C.REGEN_IN_BAND) * dt
        );
      } else {
        const critical = s.pressure < 8 || s.pressure > 92;
        s.multiplier = Math.max(1.0, s.multiplier - dt * 1.4);
        s.stability -= (critical ? C.DRAIN_CRITICAL : C.DRAIN_OUTSIDE) * dt;
        s.shake = Math.min(0.65, s.shake + dt * (critical ? 1.8 : 0.7));
        this.sound.playWarning();
      }

      if (s.stability <= 0) {
        s.stability = 0;
        s.phase = 'gameover';
        if (s.score > s.bestScore) {
          s.bestScore = s.score;
          this.saveBestScore(s.bestScore);
        }
        this.sound.playGameOver();
        this.particles.spawnSteam(C.DESIGN_WIDTH * 0.5, 320, 32, 'rgba(180, 240, 255, 0.9)', true);
      }

      this.pushHistory(dt, s.pressure);
      this.particles.update(dt, s.levelIndex * 16);
    }

    pushHistory(dt, value) {
      this.historyTimer += dt;
      if (this.historyTimer >= 0.04) {
        this.historyTimer = 0;
        this.state.history.push(value);
        if (this.state.history.length > C.MAX_HISTORY_POINTS) {
          this.state.history.shift();
        }
      }
    }

    handleResize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.renderer.resize(rect.width || window.innerWidth, rect.height || window.innerHeight);
    }

    bindEvents() {
      window.addEventListener('resize', () => this.handleResize());

      window.addEventListener('keydown', (e) => {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          if (this.state.phase === 'title' || this.state.phase === 'gameover') {
            this.startGame();
            return;
          }
          if (this.state.phase === 'paused') {
            this.togglePause();
            return;
          }
          this.input.pumpKey = true;
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          this.input.ventKey = true;
        } else if (e.code === 'KeyP') {
          this.togglePause();
        } else if (e.code === 'KeyM') {
          this.state.muted = this.sound.toggleMute();
        } else if (e.code === 'KeyR') {
          this.startGame();
        }
      });

      window.addEventListener('keyup', (e) => {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.input.pumpKey = false;
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          this.input.ventKey = false;
        }
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        this.sound.ensureContext();
        if (this.state.phase === 'title' || this.state.phase === 'gameover') {
          this.startGame();
          return;
        }
        if (e.button === 2) {
          this.input.ventPointer = true;
        } else {
          this.input.pumpPointer = true;
        }
      });

      const releasePointer = () => {
        this.input.pumpPointer = false;
        this.input.ventPointer = false;
      };
      window.addEventListener('pointerup', releasePointer);
      window.addEventListener('pointercancel', releasePointer);
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  ns.Game = Game;
})(window.GlacierManometer = window.GlacierManometer || {});
