/* 反应动画：把反应脚本编排成原子级的运动轨迹 */
(function (G) {
  'use strict';

  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }
  function rot(p, rx, ry, rz) {
    let [x, y, z] = p;
    let c = Math.cos(rx), s = Math.sin(rx);
    [y, z] = [y * c - z * s, y * s + z * c];
    c = Math.cos(ry); s = Math.sin(ry);
    [x, z] = [x * c + z * s, -x * s + z * c];
    c = Math.cos(rz); s = Math.sin(rz);
    [x, y] = [x * c - y * s, x * s + y * c];
    return [x, y, z];
  }

  // 把一根化学键按键级展开成 1~3 根平行胶囊
  function expandBond(i, j, order, atoms, key) {
    const A = atoms[i][key] || atoms[i].start;
    const B = atoms[j][key] || atoms[j].start;
    let dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len; dy /= len; dz /= len;
    // 取“屏幕上方”方向在键法平面内的投影，保证双键/三键在视角上分得开
    let ux = 0, uy = 1, uz = 0;
    let d = dx * ux + dy * uy + dz * uz;
    let px = ux - d * dx, py = uy - d * dy, pz = uz - d * dz;
    let pl = Math.hypot(px, py, pz);
    if (pl < 0.2) {
      ux = 1; uy = 0; uz = 0;
      d = dx * ux;
      px = ux - d * dx; py = -d * dy; pz = -d * dz;
      pl = Math.hypot(px, py, pz) || 1;
    }
    px /= pl; py /= pl; pz /= pl;
    const offs = order >= 3 ? [-0.13, 0, 0.13] : (order === 2 ? [-0.1, 0.1] : [0]);
    const r = order >= 3 ? 0.032 : (order === 2 ? 0.038 : 0.05);
    return offs.map(s => ({ i: i, j: j, off: [px * s, py * s, pz * s], r: r }));
  }

  class ReactionAnimation {
    constructor(result, opts) {
      this.result = result;
      this.maxAtoms = (opts && opts.maxAtoms) || 30;
      this.maxBonds = (opts && opts.maxBonds) || 46;
      this.duration = 7.0;
      this.build();
    }

    build() {
      const CHEM = G.CHEM;
      const r = this.result;
      const rSp = r.reactants, pSp = r.products;
      const rGeo = rSp.map(s => CHEM.getGeometry(s.id));
      const pGeo = pSp.map(s => CHEM.getGeometry(s.id));

      let rc = r.reactantCoeffs.map(c => Math.min(c, 3));
      let pc = r.productCoeffs.map(c => Math.min(c, 3));

      const atomCount = (coeffs, geos) => coeffs.reduce((a, c, i) => a + c * geos[i].atoms.length, 0);
      let guard = 0;
      while (Math.max(atomCount(rc, rGeo), atomCount(pc, pGeo)) > this.maxAtoms && guard++ < 20) {
        let idx = -1, best = 0;
        rc.forEach((c, i) => { if (c > 1 && c > best) { best = c; idx = i; } });
        pc.forEach((c, i) => { if (c > 1 && c > best) { best = c; idx = 100 + i; } });
        if (idx === -1) break;
        if (idx < 100) rc[idx]--; else pc[idx - 100]--;
      }

      const layout = (species, geos, coeffs, sideX) => {
        const items = [];
        coeffs.forEach((coef, i) => {
          for (let c = 0; c < coef; c++) items.push({ sp: species[i], geo: geos[i], copy: c });
        });
        const n = items.length;
        const spacing = n > 4 ? 1.7 : 2.05;
        items.forEach((it, idx) => {
          it.pos = [sideX, (idx - (n - 1) / 2) * spacing, (idx % 2 ? 0.28 : -0.28)];
          it.rot = [0.3 * Math.sin(idx * 1.7), 0.5 * Math.sin(idx * 2.3), 0.2 * Math.cos(idx * 1.3)];
        });
        return items;
      };

      const rItems = layout(rSp, rGeo, rc, -2.75);
      const pItems = layout(pSp, pGeo, pc, 2.55);

      const atoms = [];
      const rAtomIndex = []; // per reactant item: array of atom indices
      const elOf = (sym) => (G.CHEM.ELEMENTS[sym] || { color: [0.8, 0.8, 0.8], r: 0.4 });
      const SCALE = 1.25;

      for (const it of rItems) {
        const idxs = [];
        for (const a of it.geo.atoms) {
          const el = elOf(a[0]);
          const p = rot([a[1] * SCALE, a[2] * SCALE, a[3] * SCALE], it.rot[0], it.rot[1], it.rot[2]);
          idxs.push(atoms.length);
          atoms.push({
            el: a[0],
            color: el.color,
            radius: el.r * 0.78,
            start: [it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]],
            end: null,
            phase: Math.random() * 6.28,
            spawn: false
          });
        }
        it.atomIdx = idxs;
      }

      const rBonds = [];
      for (const it of rItems) {
        for (const bd of it.geo.bonds) {
          const [i, j, order] = bd;
          rBonds.push(...expandBond(it.atomIdx[i], it.atomIdx[j], order || 1, atoms, 'start'));
        }
      }

      const used = new Array(atoms.length).fill(false);
      const pAtomIndex = [];
      const newAtoms = [];
      let groupIndex = 0;
      for (const it of pItems) {
        const idxs = [];
        const arrive = groupIndex * 0.07;
        groupIndex++;
        for (const a of it.geo.atoms) {
          const el = elOf(a[0]);
          const p = rot([a[1] * SCALE, a[2] * SCALE, a[3] * SCALE], it.rot[0], it.rot[1], it.rot[2]);
          const target = [it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]];
          // 在反应物原子中找同元素、距离最近的未匹配原子
          let best = -1, bestD = 1e9;
          for (let k = 0; k < atoms.length; k++) {
            if (used[k] || atoms[k].el !== a[0]) continue;
            const s = atoms[k].start;
            const d = (s[0] - target[0]) ** 2 + (s[1] - target[1]) ** 2 + (s[2] - target[2]) ** 2;
            if (d < bestD) { bestD = d; best = k; }
          }
          if (best >= 0) {
            used[best] = true;
            atoms[best].end = target;
            atoms[best].arrive = arrive;
            idxs.push(best);
          } else {
            const id = atoms.length;
            atoms.push({
              el: a[0], color: el.color, radius: el.r * 0.78,
              start: [target[0], target[1] - 0.8, target[2] + 0.6],
              end: target, phase: Math.random() * 6.28, spawn: true, arrive: arrive
            });
            used.push(true);
            newAtoms.push(id);
            idxs.push(id);
          }
        }
        it.atomIdx = idxs;
        pAtomIndex.push(...idxs);
      }

      // 未被匹配的反应物原子：淡出
      const reactantOnly = [];
      atoms.forEach((a, i) => { if (!a.end && !a.spawn) reactantOnly.push(i); });

      const pBonds = [];
      for (const it of pItems) {
        for (const bd of it.geo.bonds) {
          const [i, j, order] = bd;
          pBonds.push(...expandBond(it.atomIdx[i], it.atomIdx[j], order || 1, atoms, 'end'));
        }
      }

      // 限制规模
      if (atoms.length > this.maxAtoms) {
        const keep = this.maxAtoms;
        atoms.length = keep;
        const valid = (b) => b.i < keep && b.j < keep;
        for (let i = rBonds.length - 1; i >= 0; i--) if (!valid(rBonds[i])) rBonds.splice(i, 1);
        for (let i = pBonds.length - 1; i >= 0; i--) if (!valid(pBonds[i])) pBonds.splice(i, 1);
      }
      if (pBonds.length > this.maxBonds) pBonds.length = this.maxBonds;
      if (rBonds.length > this.maxBonds) rBonds.length = this.maxBonds;

      this.atoms = atoms;
      this.rBonds = rBonds;
      this.pBonds = pBonds;
      this.reactantOnly = reactantOnly;
      this.newAtoms = newAtoms;
    }

    sample(p) {
      p = Math.max(0, Math.min(1, p));
      const startFade = 1 - smoothstep(0.30, 0.50, p);
      const endFade = smoothstep(0.70, 0.86, p);
      const pulse = smoothstep(0.72, 0.84, p) * (1 - smoothstep(0.90, 1.0, p));
      const t0 = 0.30, t1 = 0.76;

      const atoms = this.atoms.map((a, i) => {
        const delay = (i % 7) * 0.010 + (a.arrive || 0);
        const u = easeInOut(Math.max(0, Math.min(1, (p - t0 - delay) / (t1 - t0))));
        const s = a.start, e = a.end || a.start;
        // 二次贝塞尔：给每个原子一条略微外扩的弧线，避免中途重叠成一团
        const cx = (s[0] + e[0]) * 0.5;
        const cy = (s[1] + e[1]) * 0.5 + 0.8 * Math.sin(i * 2.1 + 0.6);
        const cz = (s[2] + e[2]) * 0.5 + 0.7 * Math.cos(i * 1.7 + 0.3);
        const iu = 1 - u;
        let x = iu * iu * s[0] + 2 * iu * u * cx + u * u * e[0];
        let y = iu * iu * s[1] + 2 * iu * u * cy + u * u * e[1];
        let z = iu * iu * s[2] + 2 * iu * u * cz + u * u * e[2];
        const jig = (1 - u) * 0.035;
        x += Math.sin(p * 34 + a.phase) * jig;
        y += Math.cos(p * 29 + a.phase) * jig;
        z += Math.sin(p * 21 + a.phase) * jig * 0.6;
        let rad = a.radius;
        if (a.spawn) rad *= smoothstep(0.40, 0.58, p);
        if (this.reactantOnly.indexOf(i) >= 0) rad *= (1 - smoothstep(0.28, 0.46, p));
        return {
          el: a.el,
          p: [x, y, z], r: rad, color: a.color,
          glow: pulse * 0.35 + (a.spawn ? smoothstep(0.55, 0.85, p) * 0.2 : 0)
        };
      });

      const bonds = [];
      const pushBond = (rec, alpha, glow) => {
        if (alpha <= 0.01) return;
        const A = atoms[rec.i], B = atoms[rec.j];
        if (!A || !B) return;
        const o = rec.off;
        const ca = A.color, cb = B.color;
        bonds.push({
          a: [A.p[0] + o[0], A.p[1] + o[1], A.p[2] + o[2]],
          b: [B.p[0] + o[0], B.p[1] + o[1], B.p[2] + o[2]],
          r: rec.r,
          color: [
            Math.min(1, ca[0] * 0.31 + cb[0] * 0.31 + 0.18),
            Math.min(1, ca[1] * 0.31 + cb[1] * 0.31 + 0.18),
            Math.min(1, ca[2] * 0.31 + cb[2] * 0.31 + 0.18)
          ],
          alpha: alpha,
          glow: glow
        });
      };
      for (const b of this.rBonds) pushBond(b, startFade, pulse * 0.5);
      for (const b of this.pBonds) pushBond(b, endFade, pulse * 1.2);

      return { atoms, bonds, pulse };
    }
  }

  // 空场景：几个漂浮的分子或提示
  function idleScene() {
    const atoms = [];
    const bonds = [];
    return { atoms, bonds, pulse: 0 };
  }

  G.ReactionAnimation = ReactionAnimation;
  G.idleScene = idleScene;
})(typeof window !== 'undefined' ? window : globalThis);
