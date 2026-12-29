(function (ns) {
  'use strict';

  class ParticleSystem {
    constructor(designWidth, designHeight) {
      this.w = designWidth;
      this.h = designHeight;
      this.snow = [];
      this.bursts = [];
      this.bubbles = [];

      for (let i = 0; i < 65; i++) {
        this.snow.push(this.createSnowflake(true));
      }
      for (let i = 0; i < 24; i++) {
        this.bubbles.push({
          x: Math.random(),
          y: Math.random(),
          r: 1.5 + Math.random() * 3.5,
          speed: 0.08 + Math.random() * 0.22
        });
      }
    }

    createSnowflake(randomY) {
      return {
        x: Math.random() * this.w,
        y: randomY ? Math.random() * this.h : -10,
        r: 0.9 + Math.random() * 2.2,
        vx: -14 - Math.random() * 22,
        vy: 18 + Math.random() * 38,
        alpha: 0.22 + Math.random() * 0.55
      };
    }

    spawnSteam(x, y, count, color, upward) {
      for (let i = 0; i < count; i++) {
        const angle = (upward ? -Math.PI / 2 : Math.PI / 2) + (Math.random() - 0.5) * 1.4;
        const speed = 35 + Math.random() * 110;
        this.bursts.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2.5 + Math.random() * 5.5,
          life: 0.4 + Math.random() * 0.45,
          maxLife: 0.85,
          color: color || 'rgba(210, 245, 255, 0.85)'
        });
      }
    }

    update(dt, windBoost) {
      const wind = windBoost || 0;
      for (let i = 0; i < this.snow.length; i++) {
        const s = this.snow[i];
        s.x += (s.vx - wind) * dt;
        s.y += s.vy * dt;
        if (s.y > this.h + 12 || s.x < -12) {
          this.snow[i] = this.createSnowflake(false);
          if (s.x < -12) {
            this.snow[i].x = this.w + 8;
            this.snow[i].y = Math.random() * this.h;
          }
        }
      }

      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        b.y -= b.speed * dt;
        if (b.y < 0) {
          b.y = 1;
          b.x = Math.random();
        }
      }

      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const p = this.bursts[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
        if (p.life <= 0) {
          this.bursts.splice(i, 1);
        }
      }
    }

    drawSnow(ctx) {
      ctx.save();
      for (let i = 0; i < this.snow.length; i++) {
        const s = this.snow[i];
        ctx.fillStyle = 'rgba(225, 246, 255,' + s.alpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawBursts(ctx) {
      ctx.save();
      for (let i = 0; i < this.bursts.length; i++) {
        const p = this.bursts[i];
        const a = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.6 + (1 - a) * 0.9), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  ns.ParticleSystem = ParticleSystem;
})(window.GlacierManometer = window.GlacierManometer || {});
