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
      this.transitionTimer = null;

      this.input = {
        pumpKey: false,
        ventKey: false,
        pumpPointer: false,
        ventPointer: false,
        leftKey: false,
        rightKey: false,
        jumpPressed: false
      };

      this.state = {
        phase: 'menu', // 'menu' | 'playing' | 'paused' | 'level-complete' | 'gameover' | 'transition'
        activeMenu: 'menu', // 'menu' | 'level-select' | 'controls'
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
        leftTankLevel: 50,
        rightTankLevel: 50,
        leftPressure: 50,
        rightPressure: 50,
        pressureDiff: 0,
        balanceStatus: 'balanced', // 'balanced' | 'unequal' | 'danger'
        shake: 0,
        muted: false,
        history: [C.START_PRESSURE],
        cornices: this.createCornices(),
        playerHitCooldown: 0,
        timeRemaining: 0,
        targets: this.createTargets(),
        player: {
          x: C.PLATFORM.x + 60,
          y: C.PLATFORM.y - C.PLAYER.h,
          vx: 0,
          vy: 0,
          w: C.PLAYER.w,
          h: C.PLAYER.h,
          facing: 1,
          onGround: true,
          walkPhase: 0
        }
      };

      this.ui = {
        menu: document.getElementById('ui-menu'),
        levelSelect: document.getElementById('ui-level-select'),
        controls: document.getElementById('ui-controls'),
        paused: document.getElementById('ui-paused'),
        levelComplete: document.getElementById('ui-level-complete'),
        gameover: document.getElementById('ui-gameover'),
        transition: document.getElementById('ui-transition'),
        levelGrid: document.getElementById('level-grid'),
        lcLevelName: document.getElementById('lc-level-name'),
        lcScore: document.getElementById('lc-score'),
        goLevelName: document.getElementById('go-level-name'),
        goScore: document.getElementById('go-score'),
        goBest: document.getElementById('go-best'),
        btnNextLevel: document.getElementById('btn-next-level')
      };

      this.buildLevelGrid();
      this.bindUIButtons();
      this.bindEvents();
      this.handleResize();
      this.syncOverlays();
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

    buildLevelGrid() {
      if (!this.ui.levelGrid) return;
      this.ui.levelGrid.innerHTML = '';
      C.LEVELS.forEach((lvl, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'level-card';
        btn.innerHTML =
          '<span class="level-card-num">LEVEL ' + (idx + 1) + '</span>' +
          '<span class="level-card-name">' + lvl.name + '</span>';
        btn.addEventListener('click', () => {
          this.sound.ensureContext();
          this.sound.playClick(540);
          this.transitionTo('playing', () => this.resetForLevel(idx));
        });
        this.ui.levelGrid.appendChild(btn);
      });
    }

    bindUIButtons() {
      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('click', () => {
            this.sound.ensureContext();
            fn();
          });
        }
      };

      bind('btn-play', () => {
        this.sound.playClick(520);
        this.transitionTo('playing', () => this.resetForLevel(this.state.levelIndex));
      });
      bind('btn-level-select', () => {
        this.sound.playClick(460);
        this.state.activeMenu = 'level-select';
        this.syncOverlays();
      });
      bind('btn-controls', () => {
        this.sound.playClick(460);
        this.state.activeMenu = 'controls';
        this.syncOverlays();
      });
      bind('btn-levels-back', () => {
        this.sound.playClick(380);
        this.state.activeMenu = 'menu';
        this.syncOverlays();
      });
      bind('btn-controls-back', () => {
        this.sound.playClick(380);
        this.state.activeMenu = 'menu';
        this.syncOverlays();
      });

      bind('btn-resume', () => {
        this.sound.playClick(480);
        this.setPhase('playing');
      });
      bind('btn-pause-restart', () => {
        this.sound.playClick(440);
        this.transitionTo('playing', () => this.resetForLevel(this.state.levelIndex));
      });
      bind('btn-pause-menu', () => {
        this.sound.playClick(380);
        this.transitionTo('menu', () => {
          this.state.activeMenu = 'menu';
        });
      });

      bind('btn-next-level', () => {
        const nextIdx = (this.state.levelIndex + 1) % C.LEVELS.length;
        this.sound.playClick(600);
        this.transitionTo('playing', () => this.resetForLevel(nextIdx));
      });
      bind('btn-lc-replay', () => {
        this.sound.playClick(460);
        this.transitionTo('playing', () => this.resetForLevel(this.state.levelIndex));
      });
      bind('btn-lc-menu', () => {
        this.sound.playClick(380);
        this.transitionTo('menu', () => {
          this.state.activeMenu = 'menu';
        });
      });

      bind('btn-retry', () => {
        this.sound.playClick(500);
        this.transitionTo('playing', () => this.resetForLevel(this.state.levelIndex));
      });
      bind('btn-go-levels', () => {
        this.sound.playClick(440);
        this.transitionTo('menu', () => {
          this.state.activeMenu = 'level-select';
        });
      });
      bind('btn-go-menu', () => {
        this.sound.playClick(380);
        this.transitionTo('menu', () => {
          this.state.activeMenu = 'menu';
        });
      });
    }

    setPhase(phase) {
      this.state.phase = phase;
      this.input.pumpKey = false;
      this.input.ventKey = false;
      this.input.pumpPointer = false;
      this.input.ventPointer = false;
      this.input.leftKey = false;
      this.input.rightKey = false;
      this.syncOverlays();
    }

    transitionTo(nextPhase, setupFn) {
      if (this.state.phase === 'transition') return;
      this.state.phase = 'transition';
      if (this.ui.transition) {
        this.ui.transition.classList.add('is-active');
      }

      if (this.transitionTimer) window.clearTimeout(this.transitionTimer);
      this.transitionTimer = window.setTimeout(() => {
        if (setupFn) setupFn();
        this.setPhase(nextPhase);
        if (this.ui.transition) {
          this.ui.transition.classList.remove('is-active');
        }
      }, 220);
    }

    syncOverlays() {
      const s = this.state;
      const show = (el, visible) => {
        if (el) el.classList.toggle('is-visible', Boolean(visible));
      };

      show(this.ui.menu, s.phase === 'menu' && s.activeMenu === 'menu');
      show(this.ui.levelSelect, s.phase === 'menu' && s.activeMenu === 'level-select');
      show(this.ui.controls, s.phase === 'menu' && s.activeMenu === 'controls');
      show(this.ui.paused, s.phase === 'paused');
      show(this.ui.levelComplete, s.phase === 'level-complete');
      show(this.ui.gameover, s.phase === 'gameover');

      if (s.phase === 'level-complete') {
        if (this.ui.lcLevelName) this.ui.lcLevelName.textContent = s.levelName + ' STABILIZED';
        if (this.ui.lcScore) this.ui.lcScore.textContent = Math.floor(s.score).toLocaleString();
        if (this.ui.btnNextLevel) {
          this.ui.btnNextLevel.textContent =
            s.levelIndex < C.LEVELS.length - 1 ? 'NEXT LEVEL' : 'PLAY FROM LEVEL 1';
        }
      } else if (s.phase === 'gameover') {
        if (this.ui.goLevelName) this.ui.goLevelName.textContent = s.levelName;
        if (this.ui.goScore) this.ui.goScore.textContent = Math.floor(s.score).toLocaleString();
        if (this.ui.goBest) {
          this.ui.goBest.textContent = 'BEST: ' + Math.floor(s.bestScore).toLocaleString();
        }
      }
    }

    resetForLevel(levelIndex) {
      const s = this.state;
      const clampedIdx = Math.max(0, Math.min(C.LEVELS.length - 1, levelIndex));
      s.playTime = 0;
      s.elapsed = 0;
      s.levelIndex = clampedIdx;
      s.levelName = C.LEVELS[clampedIdx].name;
      s.pressure = C.START_PRESSURE;
      s.velocity = 0;
      s.targetCenter = 50;
      s.bandHeight = C.LEVELS[clampedIdx].bandHeight;
      s.stability = C.MAX_STABILITY;
      s.score = 0;
      s.multiplier = 1.0;
      s.inBand = true;
      s.inCore = true;
      s.pumping = false;
      s.venting = false;
      s.leftTankLevel = 50;
      s.rightTankLevel = 50;
      s.leftPressure = 50;
      s.rightPressure = 50;
      s.pressureDiff = 0;
      s.balanceStatus = 'balanced';
      s.shake = 0;
      s.cornices = this.createCornices();
      s.playerHitCooldown = 0;
      s.timeRemaining = C.LEVELS[clampedIdx].timeLimit || 0;
      s.targets = this.createTargets();
      s.history = [C.START_PRESSURE];
      this.accumulator = 0;
      this.particles.bursts.length = 0;
      s.player = {
        x: C.PLATFORM.x + 60,
        y: C.PLATFORM.y - C.PLAYER.h,
        vx: 0,
        vy: 0,
        w: C.PLAYER.w,
        h: C.PLAYER.h,
        facing: 1,
        onGround: true,
        walkPhase: 0
      };
      this.historyTimer = 0;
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

    togglePause() {
      if (this.state.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.state.phase === 'paused') {
        this.setPhase('playing');
      }
    }

    update(dt) {
      const s = this.state;
      s.elapsed += dt;
      s.shake = Math.max(0, s.shake - dt * 3.2);

      // Ambient animated scene behind menu / non-playing states
      if (s.phase === 'menu' || s.phase === 'transition') {
        s.pressure = 50 + Math.sin(s.elapsed * 0.9) * 18;
        s.targetCenter = 50 + Math.sin(s.elapsed * 0.55) * 12;
        this.updateEqualization(dt);
        this.pushHistory(dt, s.pressure);
        this.particles.update(dt, 0);
        return;
      }

      if (s.phase !== 'playing') {
        this.particles.update(dt, 0);
        return;
      }

      s.playTime += dt;

      // Countdown timer (only ticks during active 'playing' state)
      const lvlCfg = C.LEVELS[s.levelIndex];
      if (lvlCfg && lvlCfg.timeLimit > 0) {
        s.timeRemaining = Math.max(0, s.timeRemaining - dt);
        if (s.timeRemaining <= 0) {
          if (s.score > s.bestScore) {
            s.bestScore = s.score;
            this.saveBestScore(s.bestScore);
          }
          this.sound.playGameOver();
          this.setPhase('gameover');
          return;
        }
      }

      // Complete current level: Level 1 by duration, dual-target levels when BOTH targets are equalized
      const lvlDual = lvlCfg && lvlCfg.dualTargets;
      if (lvlDual) {
        this.updateDualTargets(dt);
        if (s.targets[0].completed && s.targets[1].completed) {
          if (s.score > s.bestScore) {
            s.bestScore = s.score;
            this.saveBestScore(s.bestScore);
          }
          this.sound.playLevelUp();
          this.particles.spawnSteam(C.DESIGN_WIDTH * 0.5, 110, 24, 'rgba(66, 245, 179, 0.9)', true);
          this.setPhase('level-complete');
          return;
        }
      } else if (s.playTime >= C.LEVEL_UP_SECONDS) {
        if (s.score > s.bestScore) {
          s.bestScore = s.score;
          this.saveBestScore(s.bestScore);
        }
        this.sound.playLevelUp();
        this.particles.spawnSteam(C.DESIGN_WIDTH * 0.5, 110, 24, 'rgba(66, 245, 179, 0.9)', true);
        this.setPhase('level-complete');
        return;
      }

      const lvl = C.LEVELS[s.levelIndex];
      s.bandHeight = lvl.bandHeight;

      const drift =
        Math.sin(s.playTime * lvl.targetSpeed) * 20 +
        Math.sin(s.playTime * lvl.targetSpeed * 0.43 + 1.4) * 10;
      s.targetCenter = Math.max(18, Math.min(82, 50 + drift));

      const surge =
        Math.sin(s.playTime * (1.2 + s.levelIndex * 0.25)) * lvl.surgeAmp * 0.55 +
        Math.cos(s.playTime * 2.15 + 0.7) * lvl.surgeAmp * 0.35;

      s.pumping = this.input.pumpKey || this.input.pumpPointer;
      s.venting = this.input.ventKey || this.input.ventPointer;

      let accel = C.AMBIENT_GRAVITY + surge;
      if (s.pumping) accel += C.PUMP_ACCEL;
      if (s.venting) accel += C.VENT_ACCEL;

      s.velocity += accel * dt;
      s.velocity *= Math.max(0, 1 - C.FLUID_DRAG * dt);
      s.velocity = Math.max(-C.MAX_VELOCITY, Math.min(C.MAX_VELOCITY, s.velocity));

      s.pressure += s.velocity * dt;

      if (s.pressure <= C.PRESSURE_MIN) {
        s.pressure = C.PRESSURE_MIN;
        s.velocity = Math.abs(s.velocity) * Math.abs(C.WALL_BOUNCE);
        s.shake = Math.min(1, s.shake + 0.35);
        this.particles.spawnSteam(C.DESIGN_WIDTH * 0.5, 532, 6, 'rgba(255, 92, 114, 0.85)', true);
      } else if (s.pressure >= C.PRESSURE_MAX) {
        s.pressure = C.PRESSURE_MAX;
        s.velocity = -Math.abs(s.velocity) * Math.abs(C.WALL_BOUNCE);
        s.shake = Math.min(1, s.shake + 0.35);
        this.particles.spawnSteam(C.DESIGN_WIDTH * 0.5, 112, 8, 'rgba(255, 210, 220, 0.9)', true);
      }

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
        if (s.score > s.bestScore) {
          s.bestScore = s.score;
          this.saveBestScore(s.bestScore);
        }
        this.sound.playGameOver();
        this.particles.spawnSteam(C.DESIGN_WIDTH * 0.5, 320, 32, 'rgba(180, 240, 255, 0.9)', true);
        this.setPhase('gameover');
      }

      this.updateEqualization(dt);
      this.updateCornices(dt);
      this.updatePlayer(dt);
      this.pushHistory(dt, s.pressure);
      this.particles.update(dt, s.levelIndex * 16);
    }

    createTargets() {
      return [
        { name: 'WEST SYS', pressure: 50, balanced: false, completed: false, holdTime: 0 },
        { name: 'EAST SYS', pressure: 50, balanced: false, completed: false, holdTime: 0 }
      ];
    }

    updateDualTargets(dt) {
      const s = this.state;
      const onWest = s.player.x + s.player.w * 0.5 < C.DESIGN_WIDTH * 0.5;
      const activeIdx = onWest ? 0 : 1;
      const holdRequired = 2.0;

      for (let i = 0; i < 2; i++) {
        const t = s.targets[i];
        if (t.completed) {
          t.balanced = true;
          continue;
        }
        if (i === activeIdx) {
          t.pressure = i === 0 ? s.leftPressure : s.rightPressure;
          const safe = t.pressure >= C.TANK_SAFE_MIN && t.pressure <= C.TANK_SAFE_MAX;
          t.balanced = s.balanceStatus === 'balanced' && safe;
          if (t.balanced) {
            t.holdTime += dt;
            if (t.holdTime >= holdRequired) {
              t.completed = true;
              this.sound.playLevelUp();
            }
          } else {
            t.holdTime = Math.max(0, t.holdTime - dt * 0.5);
          }
        }
      }
    }

    createCornices() {
      return [
        { x: 110, y: 66, w: 96, h: 20, baseY: 66, timer: 1.5, phase: 'idle', vy: 0 },
        { x: 754, y: 66, w: 96, h: 20, baseY: 66, timer: 3.4, phase: 'idle', vy: 0 }
      ];
    }

    updateCornices(dt) {
      const s = this.state;
      if (s.playerHitCooldown > 0) {
        s.playerHitCooldown = Math.max(0, s.playerHitCooldown - dt);
      }

      const lvl = C.LEVELS[s.levelIndex];
      if (!lvl || !lvl.cornices) return;

      const p = s.player;
      for (let i = 0; i < s.cornices.length; i++) {
        const c = s.cornices[i];
        c.timer -= dt;

        if (c.phase === 'idle') {
          c.y = c.baseY;
          c.vy = 0;
          if (c.timer <= 0) {
            c.phase = 'warning';
            c.timer = 1.15; // Clear predictable telegraph before shearing
          }
        } else if (c.phase === 'warning') {
          c.y = c.baseY + Math.sin(s.elapsed * 42) * 2;
          if (c.timer <= 0) {
            c.phase = 'falling';
            c.vy = 60;
          }
        } else if (c.phase === 'falling') {
          c.vy += 680 * dt;
          c.y += c.vy * dt;

          // Fair inset AABB collision with player
          if (s.playerHitCooldown <= 0) {
            const pad = 6;
            const hit =
              p.x + p.w - pad > c.x + pad &&
              p.x + pad < c.x + c.w - pad &&
              p.y + p.h - pad > c.y + pad &&
              p.y + pad < c.y + c.h - pad;
            if (hit) {
              s.stability = Math.max(0, s.stability - 25);
              s.playerHitCooldown = 1.2;
              s.shake = Math.min(1, s.shake + 0.65);
              this.sound.playWarning();
              this.particles.spawnSteam(p.x + p.w * 0.5, p.y, 16, 'rgba(220, 246, 255, 0.9)', true);
            }
          }

          if (c.y + c.h >= C.GROUND_Y) {
            this.particles.spawnSteam(c.x + c.w * 0.5, C.GROUND_Y - 6, 12, 'rgba(215, 244, 255, 0.85)', true);
            c.phase = 'idle';
            c.y = c.baseY;
            c.vy = 0;
            c.timer = Math.max(1.8, 3.6 - s.levelIndex * 0.35);
          }
        }
      }
    }

    updateEqualization(dt) {
      const s = this.state;
      // Target liquid levels in linked tanks driven by pressure
      const targetRight = Math.max(0, Math.min(100, s.pressure));
      const targetLeft = Math.max(0, Math.min(100, 100 - s.pressure));

      // Smooth equalization flow rate between the two linked tanks
      const flowRate = 1 - Math.exp(-8.5 * dt);
      s.rightTankLevel += (targetRight - s.rightTankLevel) * flowRate;
      s.leftTankLevel += (targetLeft - s.leftTankLevel) * flowRate;

      s.rightPressure = s.rightTankLevel;
      s.leftPressure = s.leftTankLevel;
      s.pressureDiff = s.rightPressure - s.leftPressure;

      const absDiff = Math.abs(s.pressureDiff);
      if (absDiff <= 14) {
        s.balanceStatus = 'balanced';
      } else if (absDiff <= 50) {
        s.balanceStatus = 'unequal';
      } else {
        s.balanceStatus = 'danger';
      }

      // Escalating per-tank warnings & pressure blowout check during active play
      if (s.phase === 'playing') {
        const maxTank = Math.max(s.leftPressure, s.rightPressure);
        if (maxTank >= C.TANK_BLOWOUT_MAX) {
          const blowX = s.leftPressure >= s.rightPressure ? 351 : 609;
          if (s.score > s.bestScore) {
            s.bestScore = s.score;
            this.saveBestScore(s.bestScore);
          }
          s.shake = 1.0;
          this.sound.playGameOver();
          this.particles.spawnSteam(blowX, 410, 42, 'rgba(255, 110, 128, 0.95)', true);
          this.setPhase('gameover');
        } else if (maxTank >= C.TANK_WARN_MAX) {
          s.shake = Math.min(0.85, s.shake + dt * 2.2);
          this.sound.playWarning();
        }
      }
    }

    updatePlayer(dt) {
      const p = this.state.player;
      const cfg = C.PLAYER;
      const plat = C.PLATFORM;

      // Smooth horizontal acceleration & friction (A/D or Left/Right arrows)
      const moveDir = (this.input.rightKey ? 1 : 0) - (this.input.leftKey ? 1 : 0);
      if (moveDir !== 0) {
        p.vx += moveDir * cfg.accel * dt;
        p.facing = moveDir;
      } else {
        const damp = Math.max(0, 1 - cfg.friction * dt);
        p.vx *= damp;
        if (Math.abs(p.vx) < 2) p.vx = 0;
      }
      p.vx = Math.max(-cfg.maxSpeed, Math.min(cfg.maxSpeed, p.vx));

      // Grounded-only jump on Space
      if (this.input.jumpPressed && p.onGround) {
        p.vy = cfg.jumpVelocity;
        p.onGround = false;
        this.sound.playClick(340);
      }
      this.input.jumpPressed = false;

      // Track previous bounds for swept AABB collision (prevents tunneling)
      const prevX = p.x;
      const prevRight = prevX + p.w;
      const prevY = p.y;
      const prevBottom = prevY + p.h;

      // Horizontal step + arena clamping + solid ice platform side collision
      p.x += p.vx * dt;
      if (p.x < 0) {
        p.x = 0;
        p.vx = 0;
      } else if (p.x + p.w > C.DESIGN_WIDTH) {
        p.x = C.DESIGN_WIDTH - p.w;
        p.vx = 0;
      }

      const overlapsY = prevBottom > plat.y + 1 && prevY < plat.y + plat.h - 1;
      if (overlapsY) {
        if (p.vx > 0 && prevRight <= plat.x && p.x + p.w > plat.x) {
          p.x = plat.x - p.w;
          p.vx = 0;
        } else if (p.vx < 0 && prevX >= plat.x + plat.w && p.x < plat.x + plat.w) {
          p.x = plat.x + plat.w;
          p.vx = 0;
        }
      }

      // Gravity & vertical step + swept platform top/bottom + ground detection
      p.vy += cfg.gravity * dt;
      p.y += p.vy * dt;
      p.onGround = false;

      const overlapsX = p.x + p.w > plat.x + 1 && p.x < plat.x + plat.w - 1;
      if (overlapsX) {
        if (p.vy >= 0 && prevBottom <= plat.y + 2 && p.y + p.h >= plat.y) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.onGround = true;
        } else if (p.vy < 0 && prevY >= plat.y + plat.h - 2 && p.y <= plat.y + plat.h) {
          p.y = plat.y + plat.h;
          p.vy = 0;
        }
      }

      // Solid icefield arena floor ground detection
      if (p.y + p.h >= C.GROUND_Y) {
        p.y = C.GROUND_Y - p.h;
        p.vy = 0;
        p.onGround = true;
      }

      // Subtle walk cycle animation phase
      if (Math.abs(p.vx) > 8 && p.onGround) {
        p.walkPhase += Math.abs(p.vx) * dt * 0.08;
      } else {
        p.walkPhase = 0;
      }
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
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          if (this.state.phase === 'playing') {
            e.preventDefault();
            this.input.leftKey = true;
          }
        } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          if (this.state.phase === 'playing') {
            e.preventDefault();
            this.input.rightKey = true;
          }
        } else if (e.code === 'Space') {
          if (this.state.phase === 'playing') {
            e.preventDefault();
            if (!e.repeat) this.input.jumpPressed = true;
          } else if (this.state.phase === 'paused') {
            e.preventDefault();
            this.togglePause();
          }
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          if (this.state.phase === 'playing') {
            e.preventDefault();
            this.input.pumpKey = true;
          } else if (this.state.phase === 'paused') {
            e.preventDefault();
            this.togglePause();
          }
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          if (this.state.phase === 'playing') {
            e.preventDefault();
            this.input.ventKey = true;
          }
        } else if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
          this.togglePause();
        } else if (e.code === 'KeyM' && !e.repeat) {
          this.state.muted = this.sound.toggleMute();
        } else if (e.code === 'KeyR' && !e.repeat && this.state.phase !== 'menu') {
          this.resetForLevel(this.state.levelIndex);
          this.setPhase('playing');
        }
      });

      window.addEventListener('keyup', (e) => {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          this.input.leftKey = false;
        } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          this.input.rightKey = false;
        } else if (e.code === 'Space') {
          this.input.jumpPressed = false;
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.input.pumpKey = false;
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          this.input.ventKey = false;
        }
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.state.phase !== 'playing') return;
        this.sound.ensureContext();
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
