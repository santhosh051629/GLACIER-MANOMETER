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

      // Full-bleed background gradient
      const bg = ctx.createLinearGradient(0, 0, 0, vh);
      bg.addColorStop(0, C.COLORS.skyTop);
      bg.addColorStop(0.55, C.COLORS.skyMid);
      bg.addColorStop(1, C.COLORS.skyBottom);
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

      this.drawGlacierBackdrop(ctx, state.elapsed);
      particles.drawSnow(ctx);
      this.drawManometer(ctx, state, particles);
      this.drawLeftInstrumentPanel(ctx, state);
      this.drawRightOscilloscope(ctx, state);
      particles.drawBursts(ctx);
      this.drawTopBar(ctx, state);

      if (state.phase === 'title') {
        this.drawTitleOverlay(ctx, state);
      } else if (state.phase === 'paused') {
        this.drawPausedOverlay(ctx);
      } else if (state.phase === 'gameover') {
        this.drawGameOverOverlay(ctx, state);
      }

      ctx.restore();
    }

    drawGlacierBackdrop(ctx, t) {
      // Subtle polar aurora band
      ctx.save();
      const grad = ctx.createLinearGradient(0, 40, C.DESIGN_WIDTH, 220);
      grad.addColorStop(0, 'rgba(66, 245, 179, 0.02)');
      grad.addColorStop(0.5, 'rgba(82, 229, 255, ' + (0.06 + Math.sin(t * 0.7) * 0.02).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(66, 245, 179, 0.02)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 140);
      for (let x = 0; x <= C.DESIGN_WIDTH; x += 60) {
        ctx.lineTo(x, 120 + Math.sin(x * 0.008 + t * 0.5) * 26);
      }
      ctx.lineTo(C.DESIGN_WIDTH, 250);
      ctx.lineTo(0, 250);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Distant glacier peaks
      ctx.fillStyle = C.COLORS.glacierFar;
      ctx.beginPath();
      ctx.moveTo(0, C.DESIGN_HEIGHT);
      ctx.lineTo(0, 440);
      ctx.lineTo(130, 355);
      ctx.lineTo(260, 415);
      ctx.lineTo(390, 330);
      ctx.lineTo(540, 390);
      ctx.lineTo(680, 315);
      ctx.lineTo(830, 385);
      ctx.lineTo(C.DESIGN_WIDTH, 340);
      ctx.lineTo(C.DESIGN_WIDTH, C.DESIGN_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // Nearer ridge
      ctx.fillStyle = C.COLORS.glacierNear;
      ctx.beginPath();
      ctx.moveTo(0, C.DESIGN_HEIGHT);
      ctx.lineTo(0, 510);
      ctx.lineTo(190, 455);
      ctx.lineTo(340, 505);
      ctx.lineTo(510, 468);
      ctx.lineTo(700, 512);
      ctx.lineTo(880, 450);
      ctx.lineTo(C.DESIGN_WIDTH, 495);
      ctx.lineTo(C.DESIGN_WIDTH, C.DESIGN_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    drawTopBar(ctx, state) {
      ctx.save();
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.textAlign = 'left';
      ctx.fillText('STATION 04 · ' + state.levelName, 36, 40);

      ctx.textAlign = 'center';
      ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.COLORS.text;
      ctx.fillText('GLACIER MANOMETER', C.DESIGN_WIDTH * 0.5, 42);

      ctx.textAlign = 'right';
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = state.muted ? C.COLORS.warn : C.COLORS.textMuted;
      ctx.fillText('[M] ' + (state.muted ? 'MUTED' : 'AUDIO') + '   [P] PAUSE', C.DESIGN_WIDTH - 36, 40);
      ctx.restore();
    }

    drawManometer(ctx, state, particles) {
      const tubeX = C.DESIGN_WIDTH * 0.5 - 56;
      const tubeY = 104;
      const tubeW = 112;
      const tubeH = 446;
      const radius = 28;

      // Brass outer frame
      ctx.save();
      const brass = ctx.createLinearGradient(tubeX - 24, 0, tubeX + tubeW + 24, 0);
      brass.addColorStop(0, C.COLORS.brassDark);
      brass.addColorStop(0.28, C.COLORS.brassLight);
      brass.addColorStop(0.55, C.COLORS.brassMid);
      brass.addColorStop(0.82, C.COLORS.brassLight);
      brass.addColorStop(1, C.COLORS.brassDark);

      ctx.fillStyle = brass;
      this.roundRect(ctx, tubeX - 22, tubeY - 24, tubeW + 44, tubeH + 64, 34);
      ctx.fill();

      // Inner dark recess behind glass
      ctx.fillStyle = 'rgba(5, 16, 26, 0.92)';
      this.roundRect(ctx, tubeX, tubeY, tubeW, tubeH, radius);
      ctx.fill();

      // Target safe calibration zone
      const bandTop = tubeY + (1 - (state.targetCenter + state.bandHeight * 0.5) / 100) * tubeH;
      const bandBot = tubeY + (1 - (state.targetCenter - state.bandHeight * 0.5) / 100) * tubeH;
      const bandH = bandBot - bandTop;

      ctx.save();
      this.roundRect(ctx, tubeX + 2, tubeY + 2, tubeW - 4, tubeH - 4, radius - 2);
      ctx.clip();

      ctx.fillStyle = state.inBand ? 'rgba(66, 245, 179, 0.20)' : 'rgba(66, 245, 179, 0.11)';
      ctx.fillRect(tubeX, bandTop, tubeW, bandH);

      // Optimal core center stripe
      const coreH = bandH * C.CORE_RATIO;
      const coreTop = (bandTop + bandBot) * 0.5 - coreH * 0.5;
      ctx.fillStyle = state.inCore ? 'rgba(66, 245, 179, 0.42)' : 'rgba(66, 245, 179, 0.18)';
      ctx.fillRect(tubeX, coreTop, tubeW, coreH);

      // Band edge lines
      ctx.strokeStyle = C.COLORS.safe;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tubeX, bandTop);
      ctx.lineTo(tubeX + tubeW, bandTop);
      ctx.moveTo(tubeX, bandBot);
      ctx.lineTo(tubeX + tubeW, bandBot);
      ctx.stroke();

      // Fluid column height
      const norm = Math.max(0, Math.min(1, state.pressure / 100));
      const fluidH = norm * tubeH;
      const fluidTop = tubeY + tubeH - fluidH;

      const fluidGrad = ctx.createLinearGradient(0, fluidTop, 0, tubeY + tubeH);
      if (state.pressure > 90 || state.pressure < 10) {
        fluidGrad.addColorStop(0, '#ff9aa8');
        fluidGrad.addColorStop(0.25, '#ff5c72');
        fluidGrad.addColorStop(1, '#7a192a');
      } else if (state.inCore) {
        fluidGrad.addColorStop(0, '#baffea');
        fluidGrad.addColorStop(0.25, '#42f5b3');
        fluidGrad.addColorStop(1, '#0d7261');
      } else {
        fluidGrad.addColorStop(0, C.COLORS.fluidHigh);
        fluidGrad.addColorStop(0.28, C.COLORS.fluidMid);
        fluidGrad.addColorStop(1, C.COLORS.fluidLow);
      }

      ctx.fillStyle = fluidGrad;
      ctx.fillRect(tubeX, fluidTop, tubeW, fluidH);

      // Animated meniscus wave at top of fluid
      ctx.beginPath();
      ctx.moveTo(tubeX, fluidTop);
      for (let x = 0; x <= tubeW; x += 8) {
        const wave = Math.sin(x * 0.08 + state.elapsed * 6.5) * 3;
        ctx.lineTo(tubeX + x, fluidTop + wave);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Rising bubbles inside fluid
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      for (let i = 0; i < particles.bubbles.length; i++) {
        const b = particles.bubbles[i];
        const bx = tubeX + 12 + b.x * (tubeW - 24);
        const by = fluidTop + 10 + b.y * Math.max(0, fluidH - 16);
        if (fluidH > 20) {
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Specular glass highlight
      const glare = ctx.createLinearGradient(tubeX, 0, tubeX + 34, 0);
      glare.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
      glare.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glare;
      ctx.fillRect(tubeX + 8, tubeY, 26, tubeH);
      ctx.restore();

      // Glass tube border
      ctx.strokeStyle = C.COLORS.glassEdge;
      ctx.lineWidth = 2.5;
      this.roundRect(ctx, tubeX, tubeY, tubeW, tubeH, radius);
      ctx.stroke();

      // Graduation tick marks (0 to 100 kPa)
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      for (let p = 0; p <= 100; p += 10) {
        const ty = tubeY + (1 - p / 100) * tubeH;
        const isMajor = p % 20 === 0;
        ctx.strokeStyle = isMajor ? 'rgba(233, 247, 255, 0.8)' : 'rgba(233, 247, 255, 0.38)';
        ctx.lineWidth = isMajor ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(tubeX - (isMajor ? 14 : 8), ty);
        ctx.lineTo(tubeX - 2, ty);
        ctx.stroke();

        if (isMajor) {
          ctx.fillStyle = 'rgba(233, 247, 255, 0.85)';
          ctx.fillText(String(p), tubeX - 28, ty + 4);
        }
      }

      // Bottom valve status badge
      ctx.textAlign = 'center';
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      let valveLabel = 'VALVE NEUTRAL';
      let valveColor = C.COLORS.textMuted;
      if (state.pumping) {
        valveLabel = 'INTAKE OPEN ▲';
        valveColor = C.COLORS.fluidHigh;
      } else if (state.venting) {
        valveLabel = 'BLEED OPEN ▼';
        valveColor = C.COLORS.warn;
      }
      ctx.fillStyle = valveColor;
      ctx.fillText(valveLabel, tubeX + tubeW * 0.5, tubeY + tubeH + 26);

      // Decorative brass rivets
      const rivets = [
        [tubeX - 11, tubeY - 12],
        [tubeX + tubeW + 11, tubeY - 12],
        [tubeX - 11, tubeY + tubeH + 28],
        [tubeX + tubeW + 11, tubeY + tubeH + 28]
      ];
      ctx.fillStyle = '#3b2c17';
      rivets.forEach(function (pt) {
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 4, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    }

    drawLeftInstrumentPanel(ctx, state) {
      const px = 44;
      const py = 128;
      const pw = 290;
      const ph = 330;

      ctx.save();
      this.drawPanelCard(ctx, px, py, pw, ph);

      // Pressure readout
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('PRESSURE READING', px + 24, py + 36);

      ctx.fillStyle = (state.pressure > 90 || state.pressure < 10) ? C.COLORS.danger : C.COLORS.text;
      ctx.font = '700 50px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(state.pressure.toFixed(1), px + 24, py + 92);

      ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.fillText('kPa', px + 178, py + 88);

      // Stability bar
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('CHAMBER INTEGRITY', px + 24, py + 136);

      const barW = pw - 48;
      const barH = 16;
      const barX = px + 24;
      const barY = py + 150;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      this.roundRect(ctx, barX, barY, barW, barH, 8);
      ctx.fill();

      const stNorm = Math.max(0, Math.min(1, state.stability / C.MAX_STABILITY));
      ctx.fillStyle = stNorm > 0.55 ? C.COLORS.safe : (stNorm > 0.28 ? C.COLORS.warn : C.COLORS.danger);
      if (stNorm > 0) {
        this.roundRect(ctx, barX, barY, barW * stNorm, barH, 8);
        ctx.fill();
      }

      // Score & Streak
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('CALIBRATION SCORE', px + 24, py + 210);
      ctx.fillStyle = C.COLORS.text;
      ctx.font = '700 32px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(Math.floor(state.score).toLocaleString(), px + 24, py + 246);

      ctx.fillStyle = state.inCore ? C.COLORS.safe : (state.inBand ? C.COLORS.fluidHigh : C.COLORS.textMuted);
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('MULTIPLIER ×' + state.multiplier.toFixed(1), px + 24, py + 276);

      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('BEST  ' + Math.floor(state.bestScore).toLocaleString(), px + 24, py + 306);
      ctx.restore();
    }

    drawRightOscilloscope(ctx, state) {
      const px = C.DESIGN_WIDTH - 334;
      const py = 128;
      const pw = 290;
      const ph = 330;

      ctx.save();
      this.drawPanelCard(ctx, px, py, pw, ph);

      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('PRESSURE TRACE', px + 24, py + 36);

      // Oscilloscope viewport
      const gx = px + 24;
      const gy = py + 52;
      const gw = pw - 48;
      const gh = 160;

      ctx.fillStyle = 'rgba(4, 15, 24, 0.9)';
      this.roundRect(ctx, gx, gy, gw, gh, 10);
      ctx.fill();

      // Grid lines
      ctx.strokeStyle = 'rgba(130, 200, 230, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = gy + (gh / 4) * i;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + gw, y);
        ctx.stroke();
      }

      // Target band overlay inside oscilloscope
      const tTop = gy + (1 - (state.targetCenter + state.bandHeight * 0.5) / 100) * gh;
      const tBot = gy + (1 - (state.targetCenter - state.bandHeight * 0.5) / 100) * gh;
      ctx.fillStyle = 'rgba(66, 245, 179, 0.12)';
      ctx.fillRect(gx, tTop, gw, tBot - tTop);

      // Pressure history waveform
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

      // Controls legend
      ctx.fillStyle = C.COLORS.textMuted;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('CONTROLS', px + 24, py + 246);

      ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = C.COLORS.text;
      ctx.fillText('HOLD  Space / ↑ / Click', px + 24, py + 272);
      ctx.fillStyle = C.COLORS.fluidHigh;
      ctx.fillText('Pump pressure up', px + 24, py + 290);

      ctx.fillStyle = C.COLORS.text;
      ctx.fillText('HOLD  S / ↓ / Right-Click', px + 24, py + 314);
      ctx.restore();
    }

    drawPanelCard(ctx, x, y, w, h) {
      ctx.fillStyle = 'rgba(9, 27, 42, 0.72)';
      this.roundRect(ctx, x, y, w, h, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 210, 240, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    drawTitleOverlay(ctx, state) {
      ctx.save();
      ctx.fillStyle = 'rgba(5, 14, 24, 0.56)';
      ctx.fillRect(0, 0, C.DESIGN_WIDTH, C.DESIGN_HEIGHT);

      const cx = C.DESIGN_WIDTH * 0.5;
      const cy = C.DESIGN_HEIGHT * 0.5;

      this.drawPanelCard(ctx, cx - 230, cy - 125, 460, 250);

      ctx.textAlign = 'center';
      ctx.fillStyle = C.COLORS.fluidHigh;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('ARCTIC HYDRO-PRESSURE SIMULATOR', cx, cy - 76);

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
