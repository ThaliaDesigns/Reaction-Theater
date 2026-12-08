/* 宏观视图：烧杯、液体、气泡、沉淀、火焰的 2D 绘制 */
(function (G) {
  'use strict';

  function rgba(c, a) {
    return 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + a + ')';
  }
  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  class MacroRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.t = 0;
      this.effects = { liquid: 0.62, bubbles: 0, precipitate: null, flame: null, smoke: 0, steam: 0, glow: 0, dissolve: 0, electric: false, solution: null, deposit: null, sparks: 0 };
      this.liquidLevel = 0.5;
      this.targetLevel = 0.62;
      this.liquidColor = [0.34, 0.62, 0.86];
      this.targetColor = [0.34, 0.62, 0.86];
      this.bubbles = [];
      this.precip = [];
      this.smoke = [];
      this.sparks = [];
      this.spawnAcc = 0;
      this.smokeAcc = 0;
      this.precipAcc = 0;
      this.flash = 0;
      this.precipLayer = 0;
      this.drops = [];
      for (let i = 0; i < 26; i++) {
        this.drops.push({
          x: Math.random(), y: Math.random() * 0.55,
          r: 0.7 + Math.random() * 1.6, ph: Math.random() * 6.28
        });
      }
    }

    resize() {
      const c = this.canvas;
      const w = Math.max(2, Math.floor(c.clientWidth * this.dpr));
      const h = Math.max(2, Math.floor(c.clientHeight * this.dpr));
      if (c.width === w && c.height === h) return;
      const ow = c.width, oh = c.height;
      c.width = w;
      c.height = h;
      if (ow > 2 && oh > 2) {
        // 按比例缩放已有粒子，避免尺寸变化后粒子跑到错误位置
        const sx = w / ow, sy = h / oh;
        const k = Math.min(sx, sy);
        for (const b of this.bubbles) { b.x *= sx; b.y *= sy; b.top *= sy; b.r *= k; b.vy *= sy; }
        for (const p of this.precip) { p.x *= sx; p.y *= sy; p.floor *= sy; p.baseBottom *= sy; p.r *= k; p.vy *= sy; }
        for (const s of this.smoke) { s.x *= sx; s.y *= sy; s.r *= k; s.vy *= sy; }
        for (const s of this.sparks) { s.x *= sx; s.y *= sy; s.vx *= k; s.vy *= sy; }
      } else {
        this.bubbles.length = 0;
        this.precip.length = 0;
        this.smoke.length = 0;
        this.sparks.length = 0;
        this.precipLayer = 0;
      }
    }

    setEffects(effects, keepParticles) {
      const e = effects || {};
      this.effects = Object.assign({}, this.effects, e);
      this.targetLevel = typeof e.liquid === 'number' ? e.liquid : 0.62;
      if (e.solution && e.solution.length === 2) {
        this.liquidColor = e.solution[0].slice();
        this.targetColor = e.solution[1].slice();
      } else {
        this.liquidColor = [0.34, 0.62, 0.86];
        this.targetColor = [0.34, 0.62, 0.86];
      }
      if (e.precipitate) {
        this.precipColor = e.precipitate.color || [0.95, 0.95, 0.93];
        this.precipAmount = e.precipitate.amount || 0.6;
      } else {
        this.precipAmount = 0;
      }
      if (!keepParticles) {
        this.bubbles.length = 0;
        this.precip.length = 0;
        this.smoke.length = 0;
        this.sparks.length = 0;
        this.precipLayer = 0;
        this.spawnAcc = 0;
        this.smokeAcc = 0;
        this.precipAcc = 0;
      }
      this.flash = 0.6;
    }

    update(dt) {
      this.t += dt;
      this.liquidLevel += (this.targetLevel - this.liquidLevel) * Math.min(1, dt * 2.0);
      this.liquidColor = mix(this.liquidColor, this.targetColor, Math.min(1, dt * 1.2));
      this.flash = Math.max(0, this.flash - dt * 1.5);

      const e = this.effects;
      const bubbleRate = (e.bubbles || 0) * 42;
      this.spawnAcc += bubbleRate * dt;
      while (this.spawnAcc > 1) {
        this.spawnAcc -= 1;
        if (this.bubbles.length < 110) this.bubbles.push(this.makeBubble());
      }

      const smokeRate = ((e.smoke || 0) * 12 + (e.steam || 0) * 14);
      this.smokeAcc += smokeRate * dt;
      while (this.smokeAcc > 1) {
        this.smokeAcc -= 1;
        if (this.smoke.length < 60) this.smoke.push(this.makeSmoke(e.steam > 0));
      }

      if (this.precipAmount > 0) {
        this.precipAcc += this.precipAmount * 18 * dt;
        while (this.precipAcc > 1) {
          this.precipAcc -= 1;
          if (this.precip.length < 80) this.precip.push(this.makePrecip());
        }
      }

      if (e.electric || (e.sparks || 0) > 0) {
        this.sparkAcc = (this.sparkAcc || 0) + ((e.sparks || 0) * 40 + (e.electric ? 14 : 0)) * dt;
        while (this.sparkAcc > 1) {
          this.sparkAcc -= 1;
          if (this.sparks.length < 40) this.sparks.push(this.makeSpark());
        }
      }

      for (const b of this.bubbles) {
        b.y -= b.vy * dt;
        b.x += Math.sin(this.t * 3 + b.ph) * 8 * dt;
        if (b.y < b.top) b.dead = true;
      }
      this.bubbles = this.bubbles.filter(b => !b.dead);

      for (const p of this.precip) {
        if (!p.done) {
          p.y += p.vy * dt;
          if (p.y > p.floor) { p.y = p.floor; p.done = true; this.precipLayer += 1; }
        }
      }
      this.precip = this.precip.filter(p => !p.done || p.y < p.baseBottom + 8);
      this.precipLayer = Math.min(this.precipLayer, 90);

      for (const s of this.smoke) {
        s.y -= s.vy * dt;
        s.x += Math.sin(this.t * 1.5 + s.ph) * 10 * dt;
        s.r += 14 * dt;
        s.a -= dt * 0.22;
        if (s.a <= 0) s.dead = true;
      }
      this.smoke = this.smoke.filter(s => !s.dead);

      for (const s of this.sparks) {
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 220 * dt; s.life -= dt;
        if (s.life <= 0) s.dead = true;
      }
      this.sparks = this.sparks.filter(s => !s.dead);
    }

    geom() {
      const c = this.canvas;
      const cw = c.width / this.dpr, ch = c.height / this.dpr;
      const w = clamp(cw * 0.27, 150, 225);
      const h = w * 1.4;
      const cx = cw * 0.5;
      const baseY = ch * 0.80;
      const topY = baseY - h;
      const left = cx - w / 2, right = cx + w / 2;
      const inner = 9;
      return { cw, ch, w, h, cx, baseY, topY, left, right, inner };
    }

    makeBubble() {
      const g = this.geom();
      const top = g.baseY - (g.h - 24) * this.liquidLevel;
      const x = g.left + 20 + Math.random() * (g.w - 40);
      return {
        x, y: g.baseY - 12 - Math.random() * 20, top: top + 8,
        r: 2.6 + Math.random() * 6.0,
        vy: 42 + Math.random() * 52,
        ph: Math.random() * 6.28
      };
    }
    makePrecip() {
      const g = this.geom();
      const fl = g.baseY - 6 - Math.random() * 10;
      return {
        x: g.left + 18 + Math.random() * (g.w - 36),
        y: g.baseY - (g.h - 30) * this.liquidLevel + 10 + Math.random() * 30,
        floor: fl - Math.random() * 6,
        baseBottom: g.baseY,
        vy: 18 + Math.random() * 26,
        r: 1.1 + Math.random() * 2.2
      };
    }
    makeSmoke(isSteam) {
      const g = this.geom();
      return {
        x: g.cx + (Math.random() - 0.5) * g.w * 0.35,
        y: g.topY - 6,
        r: 8 + Math.random() * 10,
        vy: 22 + Math.random() * 26,
        a: isSteam ? 0.28 : 0.20,
        ph: Math.random() * 6.28
      };
    }
    makeSpark() {
      const g = this.geom();
      return {
        x: g.cx + (Math.random() - 0.5) * g.w * 0.8,
        y: g.baseY - Math.random() * 20,
        vx: (Math.random() - 0.5) * 180,
        vy: -80 - Math.random() * 160,
        life: 0.4 + Math.random() * 0.5
      };
    }

    draw() {
      this.resize();
      const ctx = this.ctx;
      const g = this.geom();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, g.cw, g.ch);

      this.drawBackground(g);
      this.drawGlow(g);
      this.drawTable(g);
      this.drawDust(g);
      this.drawGlassBack(g);
      this.drawLiquid(g);
      this.drawPrecipitate(g);
      this.drawBubbles(g);
      this.drawGlassFront(g);
      this.drawCondensation(g);
      this.drawFlame(g);
      this.drawSmoke(g);
      this.drawSparks(g);
      this.drawCaption(g);
    }

    drawBackground(g) {
      const ctx = this.ctx;
      const grd = ctx.createLinearGradient(0, 0, 0, g.ch);
      grd.addColorStop(0, '#04070d');
      grd.addColorStop(0.55, '#070d18');
      grd.addColorStop(1, '#0b1420');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, g.cw, g.ch);

      // 顶部柔光
      const r = ctx.createRadialGradient(g.cx, g.topY - 40, 10, g.cx, g.topY - 40, g.w * 2.2);
      r.addColorStop(0, 'rgba(80,140,220,0.10)');
      r.addColorStop(1, 'rgba(80,140,220,0)');
      ctx.fillStyle = r;
      ctx.fillRect(0, 0, g.cw, g.ch);
    }

    drawGlow(g) {
      const ctx = this.ctx;
      const e = this.effects;
      let color = this.liquidColor;
      let strength = 0.16 + (e.glow || 0) * 0.24 + this.flash * 0.18;
      if (e.flame) {
        color = e.flame.color;
        strength += (e.flame.intensity || 0) * 0.20;
      }
      color = mix(color, [1, 1, 1], 0.12);
      const cy = e.flame ? g.topY - 30 : g.baseY - g.h * 0.45;
      const rad = ctx.createRadialGradient(g.cx, cy, 4, g.cx, cy, g.w * 1.6);
      rad.addColorStop(0, rgba(color, strength));
      rad.addColorStop(0.5, rgba(color, strength * 0.35));
      rad.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, g.cw, g.ch);
    }

    drawTable(g) {
      const ctx = this.ctx;
      const y = g.baseY;
      const grd = ctx.createLinearGradient(0, y - 10, 0, g.ch);
      grd.addColorStop(0, 'rgba(30,48,70,0.85)');
      grd.addColorStop(0.15, 'rgba(16,28,44,0.9)');
      grd.addColorStop(1, 'rgba(6,10,18,0.95)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, y + 6, g.cw, g.ch - y);

      // 台面高光
      const hl = ctx.createLinearGradient(0, y, 0, y + 16);
      hl.addColorStop(0, 'rgba(120,180,255,0.22)');
      hl.addColorStop(1, 'rgba(120,180,255,0)');
      ctx.fillStyle = hl;
      ctx.fillRect(g.cx - g.w * 1.1, y + 4, g.w * 2.2, 16);

      // 倒影椭圆
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = rgba(this.liquidColor, 0.6);
      ctx.beginPath();
      ctx.ellipse(g.cx, y + 10, g.w * 0.55, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 烧杯投影
      ctx.save();
      if ('filter' in ctx) ctx.filter = 'blur(8px)';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath();
      ctx.ellipse(g.cx, y + 14, g.w * 0.66, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 台面焦散
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const yy = y + 18 + i * 8;
        const ww = g.w * (1.15 - i * 0.13);
        const cg = ctx.createLinearGradient(g.cx - ww / 2, yy, g.cx + ww / 2, yy);
        cg.addColorStop(0, 'rgba(70,150,220,0)');
        cg.addColorStop(0.5, 'rgba(110,200,255,' + (0.055 - i * 0.008) + ')');
        cg.addColorStop(1, 'rgba(70,150,220,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(g.cx, yy, ww / 2, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawDust(g) {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 22; i++) {
        const seed = i * 1.37;
        const x = g.cx + Math.sin(this.t * 0.12 + seed * 2.3) * g.w * (0.32 + 0.4 * ((i * 7) % 5) / 5);
        const y = g.topY - 30 + ((this.t * 5 + seed * 60) % (g.h * 1.05));
        const a = 0.045 + 0.035 * Math.sin(this.t * 0.8 + seed);
        if (a <= 0) continue;
        ctx.fillStyle = 'rgba(140,200,255,' + a.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(x, y, 0.8 + (i % 3) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawCondensation(g) {
      const e = this.effects;
      if (!(e.steam > 0.15 || e.heat > 0.6)) return;
      const ctx = this.ctx;
      const liqY = g.baseY - (g.h - 30) * this.liquidLevel;
      ctx.save();
      this.bodyPath(g, g.inner + 3);
      ctx.closePath();
      ctx.clip();
      for (const d of this.drops) {
        const x = g.left + 10 + d.x * (g.w - 20);
        const y = g.topY + 14 + d.y * Math.max(10, liqY - g.topY - 10);
        const r = d.r * (1 + 0.12 * Math.sin(this.t + d.ph));
        const grd = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.2, x, y, r);
        grd.addColorStop(0, 'rgba(255,255,255,0.40)');
        grd.addColorStop(0.6, 'rgba(190,225,255,0.12)');
        grd.addColorStop(1, 'rgba(150,200,255,0.02)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(210,240,255,0.16)';
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    bodyPath(g, inset) {
      const ctx = this.ctx;
      const l = g.left + inset, r = g.right - inset;
      const t = g.topY, b = g.baseY - inset;
      const rad = 24;
      ctx.beginPath();
      ctx.moveTo(l, t);
      ctx.lineTo(l, b - rad);
      ctx.quadraticCurveTo(l, b, l + rad, b);
      ctx.lineTo(r - rad, b);
      ctx.quadraticCurveTo(r, b, r, b - rad);
      ctx.lineTo(r, t);
    }

    drawGlassBack(g) {
      const ctx = this.ctx;
      ctx.save();
      this.bodyPath(g, 0);
      ctx.closePath();
      const grd = ctx.createLinearGradient(g.left, 0, g.right, 0);
      grd.addColorStop(0, 'rgba(150,200,255,0.10)');
      grd.addColorStop(0.18, 'rgba(150,200,255,0.03)');
      grd.addColorStop(0.5, 'rgba(150,200,255,0.015)');
      grd.addColorStop(0.82, 'rgba(150,200,255,0.03)');
      grd.addColorStop(1, 'rgba(150,200,255,0.10)');
      ctx.fillStyle = grd;
      ctx.fill();
      ctx.restore();
    }

    drawLiquid(g) {
      const ctx = this.ctx;
      const inner = g.inner + 2;
      const liqY = g.baseY - (g.h - 30) * this.liquidLevel;
      ctx.save();
      this.bodyPath(g, inner);
      ctx.closePath();
      ctx.clip();

      const grd = ctx.createLinearGradient(0, liqY, 0, g.baseY);
      grd.addColorStop(0, rgba(mix(this.liquidColor, [1, 1, 1], 0.20), 0.72));
      grd.addColorStop(0.35, rgba(this.liquidColor, 0.86));
      grd.addColorStop(1, rgba(mix(this.liquidColor, [0, 0, 0], 0.18), 0.96));
      ctx.fillStyle = grd;
      ctx.fillRect(g.left, liqY, g.w, g.baseY - liqY + 4);

      // 底部颜色加深
      const bg = ctx.createLinearGradient(0, g.baseY - 50, 0, g.baseY);
      bg.addColorStop(0, rgba(this.liquidColor, 0));
      bg.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = bg;
      ctx.fillRect(g.left, g.baseY - 50, g.w, 50);

      // 沉淀造成的浑浊
      if (this.precipAmount > 0) {
        const tb = ctx.createLinearGradient(0, liqY, 0, g.baseY);
        tb.addColorStop(0, 'rgba(255,255,255,0.02)');
        tb.addColorStop(0.6, 'rgba(255,255,255,' + (0.10 * this.precipAmount).toFixed(3) + ')');
        tb.addColorStop(1, 'rgba(255,255,255,' + (0.20 * this.precipAmount).toFixed(3) + ')');
        ctx.fillStyle = tb;
        ctx.fillRect(g.left, liqY, g.w, g.baseY - liqY + 4);
      }
      ctx.restore();

      // 液面
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(g.cx, liqY, (g.w - inner * 2) / 2, 9, 0, 0, Math.PI * 2);
      const sg = ctx.createLinearGradient(0, liqY - 9, 0, liqY + 9);
      sg.addColorStop(0, rgba(mix(this.liquidColor, [1, 1, 1], 0.35), 0.85));
      sg.addColorStop(0.5, rgba(this.liquidColor, 0.95));
      sg.addColorStop(1, rgba(mix(this.liquidColor, [0, 0, 0], 0.25), 0.95));
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = rgba(mix(this.liquidColor, [1, 1, 1], 0.5), 0.5);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // 液面波纹
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const yy = liqY - 2 + i * 2;
        const ww = (g.w - inner * 2) * (0.62 - i * 0.12);
        ctx.strokeStyle = 'rgba(200,240,255,' + (0.10 - i * 0.02) + ')';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(g.cx + Math.sin(this.t * 0.8 + i) * 4, yy, ww / 2, 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 折光高光
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.left + g.w * 0.22, liqY + 10);
      ctx.quadraticCurveTo(g.left + g.w * 0.30, g.baseY - 30, g.left + g.w * 0.26, g.baseY - 8);
      ctx.stroke();
      ctx.restore();

      // 未溶解固体
      if (this.effects.dissolve > 0.05) {
        const n = 5;
        for (let i = 0; i < n; i++) {
          const x = g.left + 24 + i * (g.w - 48) / n + Math.sin(i * 2.3) * 5;
          const y = g.baseY - 8 - (i % 2) * 4;
          const s = 5 - this.effects.dissolve * 5;
          if (s <= 0.5) continue;
          ctx.fillStyle = 'rgba(200,210,220,0.55)';
          ctx.beginPath();
          ctx.moveTo(x - s, y);
          ctx.lineTo(x - s * 0.3, y - s * 0.9);
          ctx.lineTo(x + s, y - s * 0.2);
          ctx.lineTo(x + s * 0.4, y + s * 0.3);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    drawPrecipitate(g) {
      if (!this.precip.length && this.precipLayer <= 0) return;
      const ctx = this.ctx;
      const col = this.precipColor || [0.95, 0.95, 0.93];
      const liqY = g.baseY - (g.h - 30) * this.liquidLevel;
      ctx.save();
      this.bodyPath(g, g.inner + 2);
      ctx.closePath();
      ctx.clip();
      for (const p of this.precip) {
        ctx.fillStyle = rgba(col, 0.85);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this.precipLayer > 0) {
        const hgt = Math.min(26, this.precipLayer * 0.55);
        const grd = ctx.createLinearGradient(0, g.baseY - hgt, 0, g.baseY);
        grd.addColorStop(0, rgba(col, 0.25));
        grd.addColorStop(1, rgba(col, 0.95));
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.moveTo(g.left + 6, g.baseY - 2);
        ctx.quadraticCurveTo(g.cx, g.baseY - hgt - 6, g.right - 6, g.baseY - 2);
        ctx.lineTo(g.right - 6, g.baseY + 2);
        ctx.lineTo(g.left + 6, g.baseY + 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      void liqY;
    }

    drawBubbles(g) {
      const ctx = this.ctx;
      ctx.save();
      this.bodyPath(g, g.inner + 2);
      ctx.closePath();
      ctx.clip();
      for (const b of this.bubbles) {
        const grd = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, 0.4, b.x, b.y, b.r);
        grd.addColorStop(0, 'rgba(255,255,255,0.95)');
        grd.addColorStop(0.45, 'rgba(220,245,255,0.35)');
        grd.addColorStop(1, 'rgba(160,220,255,0.10)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(230,250,255,0.55)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      ctx.restore();
    }

    drawGlassFront(g) {
      const ctx = this.ctx;
      // 杯口
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(g.cx, g.topY, g.w / 2, 9, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(180,220,255,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // 杯身
      this.bodyPath(g, 0);
      ctx.lineTo(g.right, g.topY);
      ctx.strokeStyle = 'rgba(170,215,255,0.62)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // 高光条
      ctx.save();
      this.bodyPath(g, 0);
      ctx.closePath();
      ctx.clip();
      const hl = ctx.createLinearGradient(g.left, 0, g.left + g.w * 0.3, 0);
      hl.addColorStop(0, 'rgba(255,255,255,0.0)');
      hl.addColorStop(0.08, 'rgba(200,235,255,0.30)');
      hl.addColorStop(0.16, 'rgba(255,255,255,0.06)');
      hl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hl;
      ctx.fillRect(g.left, g.topY, g.w * 0.35, g.h);
      ctx.restore();

      // 刻度线
      ctx.save();
      ctx.strokeStyle = 'rgba(190,225,255,0.20)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        const y = g.baseY - (g.h * 0.16) * i - 6;
        ctx.beginPath();
        ctx.moveTo(g.right - 26, y);
        ctx.lineTo(g.right - 6, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawFlame(g) {
      const f = this.effects.flame;
      if (!f || !f.intensity) return;
      const ctx = this.ctx;
      const baseX = g.cx, baseY = g.topY - 6;
      const inten = f.intensity;
      const col = f.color || [1, 0.7, 0.3];
      const t = this.t;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 外焰辉光
      const glow = ctx.createRadialGradient(baseX, baseY - 46, 4, baseX, baseY - 46, 120 * inten + 40);
      glow.addColorStop(0, rgba(col, 0.42 * inten));
      glow.addColorStop(0.4, rgba(col, 0.16 * inten));
      glow.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(baseX - 180, baseY - 200, 360, 260);

      for (let k = -2; k <= 2; k++) {
        const off = k * 10;
        const hgt = (78 + 22 * Math.sin(t * 9 + k * 2.1)) * inten;
        const wid = 24 * inten;
        const x = baseX + off;
        const grd = ctx.createLinearGradient(x, baseY, x, baseY - hgt);
        grd.addColorStop(0, rgba(mix(col, [1, 1, 1], 0.55), 0.0));
        grd.addColorStop(0.25, rgba(mix(col, [1, 1, 1], 0.35), 0.85));
        grd.addColorStop(0.75, rgba(col, 0.75));
        grd.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.moveTo(x - wid, baseY);
        ctx.quadraticCurveTo(x - wid * 1.15, baseY - hgt * 0.55, x + Math.sin(t * 7 + k) * 5, baseY - hgt);
        ctx.quadraticCurveTo(x + wid * 1.15, baseY - hgt * 0.5, x + wid, baseY);
        ctx.closePath();
        ctx.fill();
      }

      // 焰心
      const core = ctx.createRadialGradient(baseX, baseY - 16, 1, baseX, baseY - 16, 26 * inten);
      core.addColorStop(0, 'rgba(255,255,255,0.95)');
      core.addColorStop(0.5, rgba(mix(col, [1, 1, 1], 0.7), 0.6));
      core.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.ellipse(baseX, baseY - 18, 16 * inten, 22 * inten, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawSmoke(g) {
      const ctx = this.ctx;
      for (const s of this.smoke) {
        const grd = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.r);
        grd.addColorStop(0, 'rgba(210,220,230,' + s.a + ')');
        grd.addColorStop(0.6, 'rgba(170,185,205,' + (s.a * 0.5) + ')');
        grd.addColorStop(1, 'rgba(150,170,190,0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawSparks(g) {
      const ctx = this.ctx;
      for (const s of this.sparks) {
        ctx.fillStyle = 'rgba(255,' + Math.round(150 + Math.random() * 80) + ',80,' + clamp(s.life, 0, 1) + ')';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // 电极
      if (this.effects.electric) {
        ctx.strokeStyle = 'rgba(190,220,255,0.65)';
        ctx.lineWidth = 3;
        const ex = [g.cx - g.w * 0.22, g.cx + g.w * 0.22];
        for (const x of ex) {
          ctx.beginPath();
          ctx.moveTo(x, g.topY - 30);
          ctx.lineTo(x, g.baseY - 40);
          ctx.stroke();
        }
      }
    }

    drawCaption(g) {
      const ctx = this.ctx;
      ctx.save();
      ctx.font = '11px "Noto Sans SC", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(140,170,205,0.5)';
      ctx.textAlign = 'center';
      ctx.fillText('宏观现象 · 示意', g.cx, g.ch - 14);
      ctx.restore();
    }
  }

  G.MacroRenderer = MacroRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
