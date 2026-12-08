/* 化学方程式配平：元素守恒矩阵的零空间 + 有理数高斯消元 */
(function (G) {
  'use strict';
  const CHEM = (G.CHEM = G.CHEM || {});

  function bgcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; }
  function blcm(a, b) { return Math.abs(a * b) / bgcd(a, b) || 1; }

  class Frac {
    constructor(n, d) {
      if (d === undefined) d = 1;
      if (d === 0) throw new Error('division by zero');
      if (d < 0) { n = -n; d = -d; }
      const g = bgcd(n, d);
      this.n = n / g;
      this.d = d / g;
    }
    add(o) { return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { return new Frac(this.n * o.n, this.d * o.d); }
    div(o) { return new Frac(this.n * o.d, this.d * o.n); }
    neg() { return new Frac(-this.n, this.d); }
    isZero() { return this.n === 0; }
    sign() { return Math.sign(this.n); }
    valueOf() { return this.n / this.d; }
  }

  /** 求零空间基（有理数） */
  function nullSpace(A) {
    const rows = A.length;
    if (!rows) return [];
    const cols = A[0].length;
    let r = 0;
    const pivots = [];
    for (let c = 0; c < cols && r < rows; c++) {
      let i = r;
      while (i < rows && A[i][c].isZero()) i++;
      if (i === rows) continue;
      const tmp = A[r]; A[r] = A[i]; A[i] = tmp;
      const pv = A[r][c];
      for (let cc = 0; cc < cols; cc++) A[r][cc] = A[r][cc].div(pv);
      for (let rr = 0; rr < rows; rr++) {
        if (rr !== r && !A[rr][c].isZero()) {
          const f = A[rr][c];
          for (let cc = 0; cc < cols; cc++) A[rr][cc] = A[rr][cc].sub(f.mul(A[r][cc]));
        }
      }
      pivots.push(c);
      r++;
    }
    const pivotSet = new Set(pivots);
    const free = [];
    for (let c = 0; c < cols; c++) if (!pivotSet.has(c)) free.push(c);
    const basis = [];
    for (const f of free) {
      const v = new Array(cols).fill(null).map(() => new Frac(0));
      v[f] = new Frac(1);
      for (let k = 0; k < pivots.length; k++) v[pivots[k]] = A[k][f].neg();
      basis.push(v);
    }
    return basis;
  }

  /**
   * 配平。reactants/products 为化学式字符串数组。
   * 返回整数系数数组（先反应物后产物），失败返回 null。
   */
  function balance(reactants, products) {
    const all = reactants.concat(products);
    const parsed = all.map(f => CHEM.parseFormula(f));
    if (parsed.some(p => !p)) return null;

    const elementSet = new Set();
    let hasCharge = false;
    parsed.forEach(p => {
      for (const k in p.elements) elementSet.add(k);
      if (p.charge) hasCharge = true;
    });
    const elements = Array.from(elementSet).sort();
    const rows = elements.length + (hasCharge ? 1 : 0);
    const cols = all.length;
    const A = [];
    for (let i = 0; i < rows; i++) A.push(new Array(cols).fill(null).map(() => new Frac(0)));

    for (let j = 0; j < cols; j++) {
      const sign = j < reactants.length ? 1 : -1;
      elements.forEach((el, i) => {
        const n = parsed[j].elements[el] || 0;
        if (n) A[i][j] = new Frac(sign * n);
      });
      if (hasCharge) {
        A[rows - 1][j] = new Frac(sign * (parsed[j].charge || 0));
      }
    }

    const basis = nullSpace(A);
    let best = null;
    for (const v of basis) {
      let sign = 0, ok = true, nonZero = 0;
      for (const f of v) {
        if (f.isZero()) continue;
        nonZero++;
        const s = f.sign();
        if (sign === 0) sign = s;
        else if (s !== sign) { ok = false; break; }
      }
      if (!ok || nonZero < 2) continue;
      const vec = sign < 0 ? v.map(f => f.neg()) : v;
      let L = 1;
      for (const f of vec) L = blcm(L, f.d);
      const ints = vec.map(f => f.n * (L / f.d));
      let g = 0;
      for (const x of ints) g = bgcd(g, x);
      const norm = ints.map(x => x / g);
      const score = norm.reduce((a, b) => a + b, 0);
      if (!best || score < best.score) best = { coeffs: norm, score };
    }
    if (!best) return null;
    return best.coeffs;
  }

  CHEM.Frac = Frac;
  CHEM.balance = balance;
  CHEM.nullSpace = nullSpace;
})(typeof window !== 'undefined' ? window : globalThis);
