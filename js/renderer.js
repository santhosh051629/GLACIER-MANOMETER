(function (ns) {
  'use strict';

  const C = ns.CONSTANTS;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = C.DESIGN_WIDTH;
      this.height = C.DESIGN_HEIGHT;
      this.dpr = 1;
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;

      // Offscreen mask canvas for smooth spotlight visibility cutout
      this.maskCanvas = document.createElement('canvas');
      this.maskCanvas.width = C.DESIGN_WIDTH;
      this.maskCanvas.height = C.DESIGN_HEIGHT;
      this.maskCtx = this.maskCanvas.getContext('2d');
    }

    resize(viewportWidth, viewportHeight) {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(viewportWidth * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(viewportHeight * this.dpr));

      const scaleX = viewportWidth / C.DESIGN_WIDTH;
      const scaleY = viewportHeight / C.DESIGN_HEIGHT;
      this.scale = Math.min(scaleX, scaleY);
      this.offsetX = (viewportWidth - C.DESIGN_WIDTH * this.scale) * 0.5;
      this.offsetY = (viewportHeight - C.DESIGN_HEIGHT * this.scale) * 0.5;
    }

    render(state, particles) {
      const ctx = this.ctx;
      const vw = this.canvas.width / this.dpr;
      const vh = this.canvas.height / this.dpr;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Full-bleed crisp alpine twilight sky
      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      bg.addColorStop(0, '#0a2238');
      bg.addColorStop(0.5, '#133b5c');
      bg.addColorStop(1, '#1c5377');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, vw, vh);

      // Transform into logical design space
      ctx.translate(this.offsetX, this.offsetY);
      ctx.scale(this.scale, this.scale);

      // Camera micro-shake on warning/impact
      if (state.shake > 0.01) {
        const mag = state.shake * 7;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      this.drawAlpineSkyAndPeaks(ctx, state.elapsed);
      this.drawRotatingSpotlight(ctx, state.elapsed);
      this.drawIcefieldAndCrevasses(ctx, state.elapsed);
      particles.drawSnow(ctx);
      this.drawIcyPlatform(ctx);
      if (C.LEVELS[state.levelIndex] && C.LEVELS[state.levelIndex].dualTargets) {
        this.drawSplitAlpineLanes(ctx);
      }
      this.drawLinkedTanksAndPipes(ctx, state);
      this.drawUTubeManometer(ctx, state, particles);
      this.drawPlayer(ctx, state.player);
      this.drawSpotlightVisibilityMask(ctx, state.elapsed);
      this.drawLeftInstrumentPanel(ctx, state);
      this.drawRightOscilloscope(ctx, state);
      particles.drawBursts(ctx);
      if (state.phase === 'playing' && C.LEVELS[state.levelIndex] && C.LEVELS[state.levelIndex].cornices) {
        this.drawSnowCornices(ctx, state.cornices, state.elapsed);
      }
      this.drawTopBar(ctx, state);
      if (state.phase === 'playing' && state.levelIndex === 0) {
        this.drawLevel1Tutorial(ctx, state);
      }

      ctx.restore();
    }

    drawAlpineSkyAndPeaks(ctx, t) {
      // Soft polar aurora ribbon
      ctx.save();
      const grad = ctx.createLinearGradient(0, 30, C.DESIGN_WIDTH, 200);
      grad.addColorStop(0, 'rgba(98, 240, 220, 0.03)');
      grad.addColorStop(0.5, 'rgba(130, 235, 255, ' + (0.09 + Math.sin(t * 0.65) * 0.025).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(98, 240, 220, 0.03)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 125);
      for (let x = 0; x <= C.DESIGN_WIDTH; x += 60) {
        ctx.lineTo(x, 108 + Math.sin(x * 0.008 + t * 0.45) * 22);
      }
      ctx.lineTo(C.DESIGN_WIDTH, 220);
      ctx.lineTo(0, 220);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Far sunlit alpine mountain range
      ctx.fillStyle = '#1f4f73';
      ctx.beginPath();
      ctx.moveTo(0, 420);
      ctx.lineTo(95, 275);
      ctx.lineTo(190, 345);
      ctx.lineTo(310, 225);
      ctx.lineTo(430, 320);
      ctx.lineTo(545, 245);
      ctx.lineTo(665, 330);
      ctx.lineTo(790, 215);
      ctx.lineTo(910, 310);
      ctx.lineTo(C.DESIGN_WIDTH, 285);
      ctx.lineTo(C.DESIGN_WIDTH, 470);
      ctx.lineTo(0, 470);
      ctx.closePath();
      ctx.fill();

      // Icy lit ridge faces (left-side moonlight)
      ctx.fillStyle = 'rgba(182, 232, 255, 0.24)';
      const ridges = [
        [[95, 275], [140, 335], [55, 360]],
        [[310, 225], [355, 315], [250, 340]],
        [[545, 245], [595, 320], [495, 330]],
        [[790, 215], [840, 310], [735, 325]]
      ];
      ridges.forEach(function (poly) {
        ctx.beginPath();
        ctx.moveTo(poly[0][0], poly[0][1]);
        ctx.lineTo(poly[1][0], poly[1][1]);
        ctx.lineTo(poly[2][0], poly[2][1]);
        ctx.closePath();
        ctx.fill();
      });
    }

    drawRotatingSpotlight(ctx, t) {
      // Observation tower on left ridge
      const tx = 148;
      const ty = 382;

      // Sweeping volumetric spotlight cone
      const angle = -0.35 + Math.sin(t * 0.55) * 0.42;
      const len = 760;
      const spread = 0.14;

      ctx.save();
      ctx.translate(tx, ty);
      const coneGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, len);
      coneGrad.addColorStop(0, 'rgba(210, 248, 255, 0.34)');
      coneGrad.addColorStop(0.45, 'rgba(128, 225, 255, 0.12)');
      coneGrad.addColorStop(1, 'rgba(128, 225, 255, 0)');

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle - spread) * len, Math.sin(angle - spread) * len);
      ctx.lineTo(Math.cos(angle + spread) * len, Math.sin(angle + spread) * len);
      ctx.closePath();
      ctx.fill();

      // Tower mast & glowing lamp head
      ctx.fillStyle = '#2c4860';
      ctx.fillRect(-5, 0, 10, 68);
      ctx.fillStyle = '#e8fbff';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawSpotlightVisibilityMask(ctx, t) {
      // Smooth atmospheric darkness with a rotating spotlight cutout
      // Drawn beneath HUD panels so critical info stays 100% readable
      const mctx = this.maskCtx;
      const w = C.DESIGN_WIDTH;
      const h = C.DESIGN_HEIGHT;
      const tx = 148;
      const ty = 382;
      const angle = -0.35 + Math.sin(t * 0.55) * 0.42;
      const len = 820;
      const spread = 0.22;

      mctx.save();
      mctx.globalCompositeOperation = 'source-over';
      mctx.clearRect(0, 0, w, h);
      mctx.fillStyle = 'rgba(4, 14, 26, 0.34)';
      mctx.fillRect(0, 0, w, h);

      // Softly carve out the rotating spotlight beam
      mctx.globalCompositeOperation = 'destination-out';
      const cutGrad = mctx.createRadialGradient(tx, ty, 20, tx, ty, len);
      cutGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      cutGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.85)');
      cutGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      mctx.fillStyle = cutGrad;
      mctx.beginPath();
      mctx.moveTo(tx, ty);
      mctx.lineTo(tx + Math.cos(angle - spread) * len, ty + Math.sin(angle - spread) * len);
      mctx.lineTo(tx + Math.cos(angle + spread) * len, ty + Math.sin(angle + spread) * len);
      mctx.closePath();
      mctx.fill();

      // Keep a gentle ambient halo around the central U-tube manometer
      const halo = mctx.createRadialGradient(w * 0.5, 320, 40, w * 0.5, 320, 260);
      halo.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      mctx.fillStyle = halo;
      mctx.beginPath();
      mctx.arc(w * 0.5, 320, 260, 0, Math.PI * 2);
      mctx.fill();
      mctx.restore();

      ctx.drawImage(this.maskCanvas, 0, 0);
    }

    drawIcefieldAndCrevasses(ctx, t) {
      // Main glacial icefield ground plane
      const iceGrad = ctx.createLinearGradient(0, 420, 0, C.DESIGN_HEIGHT);
      iceGrad.addColorStop(0, '#72c5e6');
      iceGrad.addColorStop(0.32, '#4192ba');
      iceGrad.addColorStop(1, '#123956');
      ctx.fillStyle = iceGrad;
      ctx.beginPath();
      ctx.moveTo(0, 455);
      ctx.lineTo(220, 432);
      ctx.lineTo(480, 444);
      ctx.lineTo(740, 430);
      ctx.lineTo(C.DESIGN_WIDTH, 452);
      ctx.lineTo(C.DESIGN_WIDTH, C.DESIGN_HEIGHT);
      ctx.lineTo(0, C.DESIGN_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // Snow crest highlight along horizon
      ctx.strokeStyle = 'rgba(225, 248, 255, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 455);
      ctx.lineTo(220, 432);
      ctx.lineTo(480, 444);
      ctx.lineTo(740, 430);
      ctx.lineTo(C.DESIGN_WIDTH, 452);
      ctx.stroke();

      // Jagged glowing crevasses
      const crevasses = [
        [[40, 520], [115, 505], [175, 555], [210, 585], [140, 565], [75, 540]],
        [[255, 590], [320, 560], [385, 610], [350, 625], [295, 595]],
        [[610, 580], [690, 550], [770, 595], [820, 635], [725, 610], [645, 595]],
        [[815, 515], [895, 500], [955, 545], [910, 560], [855, 535]]
      ];
      crevasses.forEach(function (poly, idx) {
        ctx.save();
        const glow = 0.72 + Math.sin(t * 1.4 + idx) * 0.1;
        ctx.fillStyle = 'rgba(6, 26, 46, ' + glow.toFixed(2) + ')';
        ctx.beginPath();
        poly.forEach(function (pt, i) {
          if (i === 0) ctx.moveTo(pt[0], pt[1]);
          else ctx.lineTo(pt[0], pt[1]);
        });
        ctx.closePath();
        ctx.fill();

        // Inner cyan fissure rim
        ctx.strokeStyle = 'rgba(130, 238, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      });
    }

    drawIcyPlatform(ctx) {
      const px = C.PLATFORM.x;
      const py = C.PLATFORM.y;
      const pw = C.PLATFORM.w;
      const ph = C.PLATFORM.h;

      ctx.save();
      // Support steel struts down into icefield
      ctx.strokeStyle = '#244760';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(px + 28, py + ph);
      ctx.lineTo(px + 54, py + ph + 44);
      ctx.moveTo(px + pw - 28, py + ph);
      ctx.lineTo(px + pw - 54, py + ph + 44);
      ctx.moveTo(px + 120, py + ph);
      ctx.lineTo(px + 105, py + ph + 44);
      ctx.moveTo(px + pw - 120, py + ph);
      ctx.lineTo(px + pw - 105, py + ph + 44);
      ctx.stroke();

      // Main frosted platform slab
      const slabGrad = ctx.createLinearGradient(0, py, 0, py + ph);
      slabGrad.addColorStop(0, '#c8f0ff');
      slabGrad.addColorStop(0.28, '#5ea7c9');
      slabGrad.addColorStop(1, '#265370');
      ctx.fillStyle = slabGrad;
      this.roundRect(ctx, px, py, pw, ph, 10);
      ctx.fill();

      ctx.strokeStyle = '#e8faff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Non-slip metal deck strip
      ctx.fillStyle = 'rgba(14, 38, 56, 0.65)';
      ctx.fillRect(px + 16, py + 7, pw - 32, 8);
      ctx.restore();
    }

    drawSplitAlpineLanes(ctx) {
      // Split left and right elevated icy lanes for Level 2+
      const lanes = [
        { x: 56, y: 492, w: 195, h: 20, label: 'WEST LANE' },
        { x: 709, y: 492, w: 195, h: 20, label: 'EAST LANE' }
      ];
      ctx.save();
      lanes.forEach((l) => {
        const g = ctx.createLinearGradient(0, l.y, 0, l.y + l.h);
        g.addColorStop(0, '#c8f0ff');
        g.addColorStop(0.35, '#5ea7c9');
        g.addColorStop(1, '#265370');
        ctx.fillStyle = g;
        this.roundRect(ctx, l.x, l.y, l.w, l.h, 8);
        ctx.fill();
        ctx.strokeStyle = '#e8faff';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = 'rgba(231, 246, 255, 0.78)';
        ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(l.label, l.x + l.w * 0.5, l.y - 6);
      });
      ctx.restore();
    }

    drawPlayer(ctx, p) {
      if (!p) return;
      ctx.save();
      const cx = p.x + p.w * 0.5;
      const bob = p.onGround ? Math.sin(p.walkPhase * 2) * 1.8 : 0;
      const stride = p.onGround ? Math.sin(p.walkPhase) * 4.5 : 2;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(4, 18, 30, 0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, p.y + p.h, p.w * 0.55, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Boots / legs
      ctx.fillStyle = '#1b3144';
      ctx.fillRect(cx - 7 + stride, p.y + p.h - 11, 6, 11);
      ctx.fillRect(cx + 1 - stride, p.y + p.h - 11, 6, 11);

      // High-visibility arctic parka torso
      ctx.fillStyle = '#f28b30';
      this.roundRect(ctx, p.x + 2, p.y + 12 + bob, p.w - 4, 18, 5);
      ctx.fill();
      ctx.strokeStyle = '#ffd59c';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Reflective safety stripe
      ctx.fillStyle = '#e7fbff';
      ctx.fillRect(p.x + 4, p.y + 21 + bob, p.w - 8, 3);

      // Helmet & glowing cyan visor
      ctx.fillStyle = '#e6f6ff';
      ctx.beginPath();
      ctx.arc(cx, p.y + 8 + bob, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2cc8f0';
      const visorX = p.facing >= 0 ? cx + 1 : cx - 8;
      this.roundRect(ctx, visorX, p.y + 4.5 + bob, 7, 5, 2);
      ctx.fill();

      ctx.restore();
    }

    drawLinkedTanksAndPipes(ctx, state) {
      const leftTankX = 326;
      const rightTankX = 584;
      const tankY = 398;
      const tankW = 50;
      const tankH = 142;

      const fluidLevel = Math.max(0.06, Math.min(0.96, state.leftTankLevel / 100));
      const invLevel = Math.max(0.06, Math.min(0.96, state.rightTankLevel / 100));

      // Horizontal manifold pipes linking tanks to the central U-tube
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#6c7f90';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(leftTankX + tankW, 514);
      ctx.lineTo(rightTankX, 514);
      ctx.stroke();

      // Animated pressure flow pulse inside manifold pipe
      ctx.strokeStyle = state.pumping ? '#62f2ff' : (state.venting ? '#ffd166' : 'rgba(98, 232, 255, 0.65)');
      ctx.lineWidth = 6;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -state.elapsed * (state.pumping ? 90 : (state.venting ? -90 : 30));
      ctx.beginPath();
      ctx.moveTo(leftTankX + tankW, 514);
      ctx.lineTo(rightTankX, 514);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Draw Left (Intake Supply) Tank
      this.drawSingleTank(ctx, leftTankX, tankY, tankW, tankH, fluidLevel, '#27b8e8', 'INTAKE', state.leftPressure, state.elapsed);
      // Draw Right (Balance Reservoir) Tank
      this.drawSingleTank(ctx, rightTankX, tankY, tankW, tankH, invLevel, '#3fe6b0', 'BAL', state.rightPressure, state.elapsed);
    }

    drawSingleTank(ctx, x, y, w, h, fillNorm, color, label, pressureVal, elapsed) {
      const pVal = Number.isFinite(pressureVal) ? pressureVal : fillNorm * 100;
      const isCrit = pVal >= C.TANK_WARN_MAX;
      const isWarn = pVal > C.TANK_SAFE_MAX && !isCrit;
      const pulse = 0.5 + 0.5 * Math.sin((elapsed || 0) * (isCrit ? 12 : 5));

      ctx.save();
      // Escalating warning glow around tank
      if (isCrit || isWarn) {
        ctx.shadowColor = isCrit ? C.COLORS.danger : C.COLORS.warn;
        ctx.shadowBlur = isCrit ? 14 + pulse * 12 : 8 + pulse * 6;
      }

      // Tank outer steel shell
      ctx.fillStyle = 'rgba(10, 32, 48, 0.88)';
      this.roundRect(ctx, x, y, w, h, 16);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Clipped fluid fill
      ctx.save();
      this.roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 13);
      ctx.clip();
      const fh = (h - 6) * fillNorm;
      const fy = y + h - 3 - fh;
      ctx.fillStyle = isCrit ? C.COLORS.danger : (isWarn ? C.COLORS.warn : color);
      ctx.fillRect(x + 3, fy, w - 6, fh);

      // Top highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(x + 3, fy, w - 6, 3);
      ctx.restore();

      // Safe range tick marks (20 & 80 kPa)
      [C.TANK_SAFE_MIN, C.TANK_SAFE_MAX].forEach(function (mark) {
        const my = y + h - 3 - (h - 6) * (mark / 100);
        ctx.strokeStyle = 'rgba(66, 245, 179, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 2, my);
        ctx.lineTo(x + w - 2, my);
        ctx.stroke();
      });

      // Glass glare
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(x + 8, y + 10, 8, h - 20);

      // Steel collar border
      ctx.strokeStyle = isCrit ? C.COLORS.danger : (isWarn ? C.COLORS.warn : '#b4e4f7');
      ctx.lineWidth = 2.5;
      this.roundRect(ctx, x, y, w, h, 16);
      ctx.stroke();

      // Top cap valve
      ctx.fillStyle = '#9c7c48';
      this.roundRect(ctx, x + 12, y - 10, w - 24, 12, 4);
      ctx.fill();

      // Circular dial pressure gauge mounted above the tank
      const gx = x + w * 0.5;
      const gy = y - 34;
      const gr = 17;
      ctx.fillStyle = '#0c2235';
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isCrit ? C.COLORS.danger : (isWarn ? C.COLORS.warn : '#dfbe7e');
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Safe / Warn / Crit arcs on gauge face
      const startA = Math.PI * 0.75;
      const spanA = Math.PI * 1.5;
      ctx.lineWidth = 3;
      ctx.strokeStyle = C.COLORS.safe;
      ctx.beginPath();
      ctx.arc(gx, gy, gr - 4.5, startA, startA + spanA * 0.8);
      ctx.stroke();
      ctx.strokeStyle = C.COLORS.warn;
      ctx.beginPath();
      ctx.arc(gx, gy, gr - 4.5, startA + spanA * 0.8, startA + spanA * 0.9);
      ctx.stroke();
      ctx.strokeStyle = C.COLORS.danger;
      ctx.beginPath();
      ctx.arc(gx, gy, gr - 4.5, startA + spanA * 0.9, startA + spanA);
      ctx.stroke();

      // Live needle
      const needleA = startA + spanA * Math.max(0, Math.min(1, pVal / 100));
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(needleA) * (gr - 4), gy + Math.sin(needleA) * (gr - 4));
      ctx.stroke();

      // Label & escalating warning tag
      ctx.fillStyle = isCrit ? C.COLORS.danger : (isWarn ? C.COLORS.warn : '#e7f8ff');
      ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isCrit ? 'CRIT!' : (isWarn ? 'WARN' : label), gx, y - 56);
      ctx.restore();
    }

    drawUTubeManometer(ctx, state, particles) {
      // True dual-column U-tube manometer assembly
      const cx = C.DESIGN_WIDTH * 0.5;
      const topY = 108;
      const armH = 382;
      const armW = 42;
      const gap = 36;
      const leftX = cx - gap * 0.5 - armW;
      const rightX = cx + gap * 0.5;
      const bendY = topY + armH;
      const outerR = gap * 0.5 + armW;
      const innerR = gap * 0.5;

      // Hydrostatic column levels: right rises with pressure, left drops inversely
      const rightNorm = Math.max(0.03, Math.min(0.97, state.pressure / 100));
      const leftNorm = Math.max(0.03, Math.min(0.97, 1 - state.pressure / 100));
      const rightTop = topY + (1 - rightNorm) * armH;
      const leftTop = topY + (1 - leftNorm) * armH;
      const targetY = topY + (1 - state.targetCenter / 100) * armH;
      const bandTop = topY + (1 - (state.targetCenter + state.bandHeight * 0.5) / 100) * armH;
      const bandBot = topY + (1 - (state.targetCenter - state.bandHeight * 0.5) / 100) * armH;
      const bandH = bandBot - bandTop;

      ctx.save();

      // Brass backing plate behind U-tube
      const brass = ctx.createLinearGradient(leftX - 24, 0, rightX + armW + 24, 0);
      brass.addColorStop(0, C.COLORS.brassDark);
      brass.addColorStop(0.28, C.COLORS.brassLight);
      brass.addColorStop(0.55, C.COLORS.brassMid);
      brass.addColorStop(0.82, C.COLORS.brassLight);
      brass.addColorStop(1, C.COLORS.brassDark);
      ctx.fillStyle = brass;
      this.roundRect(ctx, leftX - 20, topY - 20, (rightX + armW) - leftX + 40, armH + outerR + 30, 34);
      ctx.fill();

      // Dark backing recess for high contrast
      ctx.fillStyle = 'rgba(5, 18, 30, 0.92)';
      this.roundRect(ctx, leftX - 8, topY - 8, (rightX + armW) - leftX + 16, armH + outerR + 8, 24);
      ctx.fill();

      // Fluid color based on alignment / pressure warning
      let fTopColor = C.COLORS.fluidHigh;
      let fMidColor = C.COLORS.fluidMid;
      let fLowColor = C.COLORS.fluidLow;
      if (state.pressure > 90 || state.pressure < 10) {
        fTopColor = '#ff9aa8';
        fMidColor = '#ff5c72';
        fLowColor = '#7a192a';
      } else if (state.inCore) {
        fTopColor = '#baffea';
        fMidColor = '#42f5b3';
        fLowColor = '#0d7261';
      }

      const fluidGrad = ctx.createLinearGradient(0, topY, 0, bendY + outerR);
      fluidGrad.addColorStop(0, fTopColor);
      fluidGrad.addColorStop(0.45, fMidColor);
      fluidGrad.addColorStop(1, fLowColor);

      // Continuous U-bend glass tube path (outer minus inner arc)
      const drawTubeClip = () => {
        ctx.beginPath();
        ctx.moveTo(leftX, topY);
        ctx.lineTo(leftX, bendY);
        ctx.arc(cx, bendY, outerR, Math.PI, 0, true);
        ctx.lineTo(rightX + armW, topY);
        ctx.lineTo(rightX, topY);
        ctx.lineTo(rightX, bendY);
        ctx.arc(cx, bendY, innerR, 0, Math.PI, false);
        ctx.lineTo(leftX + armW, topY);
        ctx.closePath();
      };

      // Glass interior tint
      drawTubeClip();
      ctx.fillStyle = 'rgba(10, 32, 48, 0.95)';
      ctx.fill();

      // Clipped liquid inside both columns + bottom U-bend
      ctx.save();
      drawTubeClip();
      ctx.clip();

      ctx.fillStyle = fluidGrad;
      // Left column fluid
      ctx.fillRect(leftX, leftTop, armW, bendY - leftTop + outerR);
      // Right column fluid
      ctx.fillRect(rightX, rightTop, armW, bendY - rightTop + outerR);
      // Bottom U-bend connecting fluid
      ctx.fillRect(leftX, bendY, outerR * 2, outerR + 2);

      // Animated meniscus waves on both columns
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 3;
      [
        { x: leftX, y: leftTop, phase: 0 },
        { x: rightX, y: rightTop, phase: Math.PI }
      ].forEach(function (col) {
        ctx.beginPath();
        ctx.moveTo(col.x, col.y);
        for (let dx = 0; dx <= armW; dx += 7) {
          const wv = Math.sin(dx * 0.14 + state.elapsed * 6.5 + col.phase) * 2.2;
          ctx.lineTo(col.x + dx, col.y + wv);
        }
        ctx.stroke();
      });

      // Rising bubbles in both columns
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      for (let i = 0; i < particles.bubbles.length; i++) {
        const b = particles.bubbles[i];
        const useRight = i % 2 === 0;
        const bx = (useRight ? rightX : leftX) + 8 + b.x * (armW - 16);
        const colTop = useRight ? rightTop : leftTop;
        const by = colTop + 10 + b.y * Math.max(0, bendY - colTop);
        ctx.beginPath();
        ctx.arc(bx, by, b.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // Specular glass highlights along both arms
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(leftX + 5, topY, 9, armH);
      ctx.fillRect(rightX + 5, topY, 9, armH);
      ctx.restore();

      // Target safe band & dashed balance mark spanning both arms
      ctx.fillStyle = state.inBand ? 'rgba(66, 245, 179, 0.24)' : 'rgba(66, 245, 179, 0.12)';
      ctx.fillRect(leftX - 8, bandTop, (rightX + armW) - leftX + 16, bandH);

      ctx.save();
      ctx.strokeStyle = C.COLORS.safe;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(leftX - 10, targetY);
      ctx.lineTo(rightX + armW + 10, targetY);
      ctx.stroke();
      ctx.restore();

      // Glass tube outer border
      drawTubeClip();
      ctx.strokeStyle = C.COLORS.glassEdge;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Arm headers
      ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.fillText('LEFT', leftX + armW * 0.5, topY - 10);
      ctx.fillText('RIGHT', rightX + armW * 0.5, topY - 10);

      // Graduation tick marks along left side (0 to 100 kPa)
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      for (let p = 0; p <= 100; p += 20) {
        const ty = topY + (1 - p / 100) * armH;
        ctx.strokeStyle = 'rgba(233, 247, 255, 0.8)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(leftX - 14, ty);
        ctx.lineTo(leftX - 4, ty);
        ctx.stroke();
        ctx.fillStyle = 'rgba(233, 247, 255, 0.9)';
        ctx.fillText(String(p), leftX - 24, ty + 4);
      }

      // Live ΔP readout & balance status badge in the bottom center
      const deltaP = state.pressureDiff;
      let statusLabel = 'BALANCED';
      let statusColor = C.COLORS.safe;
      if (state.balanceStatus === 'danger') {
        statusLabel = 'DANGER!';
        statusColor = C.COLORS.danger;
      } else if (state.balanceStatus === 'unequal') {
        statusLabel = 'UNEQUAL';
        statusColor = C.COLORS.warn;
      }
      ctx.textAlign = 'center';
      ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = statusColor;
      ctx.fillText(
        'ΔP ' + (deltaP >= 0 ? '+' : '') + deltaP.toFixed(0) + ' kPa · ' + statusLabel,
        cx,
        bendY + outerR + 18
      );

      ctx.restore();
    }

    drawLeftInstrumentPanel(ctx, state) {
      const px = 32;
      const py = 112;
      const pw = 262;
      const ph = 336;

      const maxTank = Math.max(state.leftPressure, state.rightPressure);
      let pressureStatus = 'SAFE';
      let statusColor = C.COLORS.safe;
      if (maxTank >= C.TANK_WARN_MAX) {
        pressureStatus = 'CRITICAL';
        statusColor = C.COLORS.danger;
      } else if (maxTank > C.TANK_SAFE_MAX) {
        pressureStatus = 'WARNING';
        statusColor = C.COLORS.warn;
      } else if (state.balanceStatus === 'balanced') {
        pressureStatus = 'BALANCED';
        statusColor = C.COLORS.safe;
      }

      ctx.save();
      this.drawPanelCard(ctx, px, py, pw, ph);

      // Level & Objective header
      ctx.fillStyle = C.COLORS.accent || C.COLORS.fluidHigh;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('LEVEL ' + (state.levelIndex + 1) + ' · ' + state.levelName, px + 20, py + 28);

      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '600 11.5px "Segoe UI", system-ui, sans-serif';
      const objText =
        C.LEVELS[state.levelIndex] && C.LEVELS[state.levelIndex].dualTargets
          ? 'OBJECTIVE: Travel lanes & balance both'
          : 'OBJECTIVE: Balance U-tube columns';
      ctx.fillText(objText, px + 20, py + 48);

      // Pressure status pill
      ctx.fillStyle = statusColor;
      ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('STATUS: ' + pressureStatus, px + 20, py + 72);

      // Main pressure readout
      ctx.fillStyle = (state.pressure > 90 || state.pressure < 10) ? C.COLORS.danger : C.COLORS.text;
      ctx.font = '700 42px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(state.pressure.toFixed(1), px + 20, py + 118);

      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.fillText('kPa', px + 148, py + 114);

      // Linked tank pressures readout
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        'TANK L: ' + state.leftPressure.toFixed(0) + ' kPa   ·   TANK R: ' + state.rightPressure.toFixed(0) + ' kPa',
        px + 20,
        py + 144
      );

      // Balance readout
      const balLabel =
        state.balanceStatus === 'balanced'
          ? 'BALANCED'
          : state.balanceStatus === 'unequal'
            ? 'WARNING (UNEQUAL)'
            : 'CRITICAL (DANGER)';
      ctx.fillStyle =
        state.balanceStatus === 'balanced'
          ? C.COLORS.safe
          : state.balanceStatus === 'unequal'
            ? C.COLORS.warn
            : C.COLORS.danger;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('MANOMETER: ' + balLabel, px + 20, py + 166);

      // Stability bar
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('CHAMBER INTEGRITY', px + 20, py + 196);

      const barW = pw - 40;
      const barH = 14;
      const barX = px + 20;
      const barY = py + 208;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      this.roundRect(ctx, barX, barY, barW, barH, 7);
      ctx.fill();

      const stNorm = Math.max(0, Math.min(1, state.stability / C.MAX_STABILITY));
      ctx.fillStyle = stNorm > 0.55 ? C.COLORS.safe : (stNorm > 0.28 ? C.COLORS.warn : C.COLORS.danger);
      if (stNorm > 0) {
        this.roundRect(ctx, barX, barY, barW * stNorm, barH, 7);
        ctx.fill();
      }

      // Score & best
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SCORE', px + 20, py + 250);
      ctx.fillStyle = C.COLORS.text;
      ctx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(Math.floor(state.score).toLocaleString(), px + 20, py + 282);

      ctx.fillStyle = state.inCore ? C.COLORS.safe : (state.inBand ? C.COLORS.fluidHigh : C.COLORS.textMuted);
      ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('MULTIPLIER ×' + state.multiplier.toFixed(1) + '   ·   BEST ' + Math.floor(state.bestScore).toLocaleString(), px + 20, py + 310);

      if (C.LEVELS[state.levelIndex] && C.LEVELS[state.levelIndex].dualTargets && state.targets) {
        const t0 = state.targets[0];
        const t1 = state.targets[1];
        ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = t0.completed ? C.COLORS.safe : (t0.balanced ? C.COLORS.warn : C.COLORS.textMuted);
        ctx.fillText(
          'W: ' + (t0.completed ? 'DONE' : t0.pressure.toFixed(0) + 'kPa'),
          px + 20,
          py + 328
        );
        ctx.fillStyle = t1.completed ? C.COLORS.safe : (t1.balanced ? C.COLORS.warn : C.COLORS.textMuted);
        ctx.fillText(
          'E: ' + (t1.completed ? 'DONE' : t1.pressure.toFixed(0) + 'kPa'),
          px + 135,
          py + 328
        );
      }
      ctx.restore();
    }

    drawRightOscilloscope(ctx, state) {
      const px = C.DESIGN_WIDTH - 290;
      const py = 120;
      const pw = 258;
      const ph = 310;

      ctx.save();
      this.drawPanelCard(ctx, px, py, pw, ph);

      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('PRESSURE TRACE', px + 22, py + 34);

      const gx = px + 22;
      const gy = py + 48;
      const gw = pw - 44;
      const gh = 148;

      ctx.fillStyle = 'rgba(4, 15, 24, 0.9)';
      this.roundRect(ctx, gx, gy, gw, gh, 10);
      ctx.fill();

      ctx.strokeStyle = 'rgba(130, 200, 230, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = gy + (gh / 4) * i;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + gw, y);
        ctx.stroke();
      }

      const tTop = gy + (1 - (state.targetCenter + state.bandHeight * 0.5) / 100) * gh;
      const tBot = gy + (1 - (state.targetCenter - state.bandHeight * 0.5) / 100) * gh;
      ctx.fillStyle = 'rgba(66, 245, 179, 0.14)';
      ctx.fillRect(gx, tTop, gw, tBot - tTop);

      if (state.history.length > 1) {
        ctx.beginPath();
        for (let i = 0; i < state.history.length; i++) {
          const x = gx + (i / (C.MAX_HISTORY_POINTS - 1)) * gw;
          const y = gy + (1 - state.history[i] / 100) * gh;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = state.inBand ? C.COLORS.safe : C.COLORS.fluidMid;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('CONTROLS', px + 22, py + 226);

      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.COLORS.text;
      ctx.fillText('HOLD  Space / ↑ / Click', px + 22, py + 250);
      ctx.fillStyle = C.COLORS.fluidHigh;
      ctx.fillText('Pump pressure up', px + 22, py + 268);

      ctx.fillStyle = C.COLORS.text;
      ctx.fillText('HOLD  S / ↓ / Right-Click', px + 22, py + 290);
      ctx.restore();
    }

    drawTopBar(ctx, state) {
      ctx.save();
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(220, 244, 255, 0.85)';
      ctx.textAlign = 'left';
      ctx.fillText('STATION 04 · ' + state.levelName, 32, 38);

      ctx.textAlign = 'center';
      ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.COLORS.text;
      ctx.fillText('GLACIER MANOMETER', C.DESIGN_WIDTH * 0.5, 40);

      if (state.timeRemaining > 0 && state.phase !== 'menu') {
        const lowTime = state.timeRemaining <= 6;
        ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = lowTime ? C.COLORS.danger : C.COLORS.warn;
        ctx.fillText('TIME ' + state.timeRemaining.toFixed(1) + 's', C.DESIGN_WIDTH * 0.5, 62);
      }

      ctx.textAlign = 'right';
      ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = state.muted ? C.COLORS.warn : 'rgba(220, 244, 255, 0.82)';
      ctx.fillText('[M] ' + (state.muted ? 'MUTED' : 'AUDIO') + '   [P] PAUSE', C.DESIGN_WIDTH - 32, 38);
      ctx.restore();
    }

    drawSnowCornices(ctx, cornices, t) {
      if (!cornices) return;
      ctx.save();
      cornices.forEach(function (c) {
        const isWarn = c.phase === 'warning';
        const isFall = c.phase === 'falling';
        const pulse = 0.5 + 0.5 * Math.sin(t * 18);

        // Vertical drop-zone telegraph line during warning
        if (isWarn) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 209, 102,' + (0.28 + pulse * 0.4).toFixed(2) + ')';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(c.x + c.w * 0.5, c.y + c.h);
          ctx.lineTo(c.x + c.w * 0.5, C.GROUND_Y);
          ctx.stroke();
          ctx.restore();
        }

        // Cornice snow slab
        ctx.fillStyle = isWarn ? '#ffe59d' : (isFall ? '#e2f6ff' : 'rgba(220, 246, 255, 0.78)');
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + c.w, c.y);
        ctx.lineTo(c.x + c.w - 10, c.y + c.h);
        ctx.lineTo(c.x + 12, c.y + c.h);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isWarn ? C.COLORS.warn : (isFall ? C.COLORS.danger : 'rgba(130, 225, 255, 0.65)');
        ctx.lineWidth = 2;
        ctx.stroke();

        if (isWarn) {
          ctx.fillStyle = C.COLORS.warn;
          ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('SHEAR!', c.x + c.w * 0.5, c.y - 6);
        }
      });
      ctx.restore();
    }

    drawLevel1Tutorial(ctx, state) {
      const t = state.playTime;
      let stepLabel = 'TUTORIAL 1/4';
      let msg = 'Move to the manometer deck: [A]/[D] or [←]/[→]  ·  Jump: [Space]';

      if (t >= 12.5) {
        stepLabel = 'TUTORIAL 4/4';
        msg = 'Equalize pressure: align both columns to the green mark until ΔP is BALANCED';
      } else if (t >= 8.2) {
        stepLabel = 'TUTORIAL 3/4';
        msg = 'Read the U-tube: LEFT & RIGHT columns move inversely around the balance line';
      } else if (t >= 4.0) {
        stepLabel = 'TUTORIAL 2/4';
        msg = 'Adjust pressure: Hold [W]/[↑]/Left-Click to raise  ·  [S]/[↓]/Right-Click to lower';
      }

      const bw = 650;
      const bh = 44;
      const bx = (C.DESIGN_WIDTH - bw) * 0.5;
      const by = C.DESIGN_HEIGHT - 54;

      ctx.save();
      ctx.fillStyle = 'rgba(6, 22, 38, 0.86)';
      this.roundRect(ctx, bx, by, bw, bh, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(82, 229, 255, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.COLORS.safe;
      ctx.fillText(stepLabel, bx + 16, by + 26);

      ctx.textAlign = 'right';
      ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.COLORS.text;
      ctx.fillText(msg, bx + bw - 16, by + 26);
      ctx.restore();
    }

    drawPanelCard(ctx, x, y, w, h) {
      ctx.fillStyle = 'rgba(8, 28, 46, 0.74)';
      this.roundRect(ctx, x, y, w, h, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(152, 224, 255, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    drawTitleOverlay(ctx, state) {
      ctx.save();
      ctx.fillStyle = 'rgba(5, 14, 24, 0.5)';
      ctx.fillRect(0, 0, C.DESIGN_WIDTH, C.DESIGN_HEIGHT);

      const cx = C.DESIGN_WIDTH * 0.5;
      const cy = C.DESIGN_HEIGHT * 0.5;

      this.drawPanelCard(ctx, cx - 230, cy - 125, 460, 250);

      ctx.textAlign = 'center';
      ctx.fillStyle = C.COLORS.fluidHigh;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('ALPINE HYDRO-PRESSURE SIMULATOR', cx, cy - 76);

      ctx.fillStyle = C.COLORS.text;
      ctx.font = '800 38px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('GLACIER MANOMETER', cx, cy - 30);

      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Hold Space / Up / Click to pump pressure.', cx, cy + 16);
      ctx.fillText('Keep the fluid meniscus inside the green zone.', cx, cy + 38);

      const pulse = 0.65 + 0.35 * Math.sin(state.elapsed * 4.2);
      ctx.fillStyle = 'rgba(66, 245, 179,' + pulse.toFixed(2) + ')';
      ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PRESS SPACE OR CLICK TO BEGIN', cx, cy + 88);
      ctx.restore();
    }

    drawPausedOverlay(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(5, 14, 24, 0.58)';
      ctx.fillRect(0, 0, C.DESIGN_WIDTH, C.DESIGN_HEIGHT);

      const cx = C.DESIGN_WIDTH * 0.5;
      const cy = C.DESIGN_HEIGHT * 0.5;
      this.drawPanelCard(ctx, cx - 170, cy - 80, 340, 160);

      ctx.textAlign = 'center';
      ctx.fillStyle = C.COLORS.text;
      ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PAUSED', cx, cy - 10);

      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Press P or Space to resume', cx, cy + 30);
      ctx.restore();
    }

    drawGameOverOverlay(ctx, state) {
      ctx.save();
      ctx.fillStyle = 'rgba(5, 14, 24, 0.68)';
      ctx.fillRect(0, 0, C.DESIGN_WIDTH, C.DESIGN_HEIGHT);

      const cx = C.DESIGN_WIDTH * 0.5;
      const cy = C.DESIGN_HEIGHT * 0.5;
      this.drawPanelCard(ctx, cx - 210, cy - 120, 420, 240);

      ctx.textAlign = 'center';
      ctx.fillStyle = C.COLORS.danger;
      ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('CHAMBER BREACH', cx, cy - 60);

      ctx.fillStyle = C.COLORS.text;
      ctx.font = '700 40px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(Math.floor(state.score).toLocaleString(), cx, cy - 4);

      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('BEST: ' + Math.floor(state.bestScore).toLocaleString() + '  ·  ' + state.levelName, cx, cy + 34);

      ctx.fillStyle = C.COLORS.safe;
      ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PRESS SPACE / R / CLICK TO RETRY', cx, cy + 84);
      ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }
  }

  ns.Renderer = Renderer;
})(window.GlacierManometer = window.GlacierManometer || {});
