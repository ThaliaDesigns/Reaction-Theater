/* 分子与离子的三维结构（单位：埃） */
(function (G) {
  'use strict';
  const CHEM = (G.CHEM = G.CHEM || {});

  const T = 0.577350269; // 1/sqrt(3)
  const GEO = {
    H2:  { atoms: [['H', -0.37, 0, 0], ['H', 0.37, 0, 0]], bonds: [[0, 1]] },
    O2:  { atoms: [['O', -0.60, 0, 0], ['O', 0.60, 0, 0]], bonds: [[0, 1, 2]] },
    N2:  { atoms: [['N', -0.55, 0, 0], ['N', 0.55, 0, 0]], bonds: [[0, 1, 3]] },
    Cl2: { atoms: [['Cl', -0.99, 0, 0], ['Cl', 0.99, 0, 0]], bonds: [[0, 1]] },
    HCl: { atoms: [['H', -0.64, 0, 0], ['Cl', 0.64, 0, 0]], bonds: [[0, 1]] },
    H2O: { atoms: [['O', 0, 0.20, 0], ['H', 0.76, -0.38, 0], ['H', -0.76, -0.38, 0]], bonds: [[0, 1], [0, 2]] },
    CO2: { atoms: [['C', 0, 0, 0], ['O', 1.16, 0, 0], ['O', -1.16, 0, 0]], bonds: [[0, 1, 2], [0, 2, 2]] },
    CO:  { atoms: [['C', -0.56, 0, 0], ['O', 0.56, 0, 0]], bonds: [[0, 1, 3]] },
    SO2: { atoms: [['S', 0, -0.25, 0], ['O', 1.05, 0.55, 0], ['O', -1.05, 0.55, 0]], bonds: [[0, 1, 2], [0, 2, 2]] },
    SO3: { atoms: [['S', 0, 0, 0], ['O', 1.30, 0, 0], ['O', -0.65, 1.13, 0], ['O', -0.65, -1.13, 0]], bonds: [[0, 1], [0, 2], [0, 3]] },
    NH3: { atoms: [['N', 0, 0.15, 0], ['H', 0.94, -0.35, 0], ['H', -0.47, -0.35, 0.81], ['H', -0.47, -0.35, -0.81]], bonds: [[0, 1], [0, 2], [0, 3]] },
    CH4: { atoms: [['C', 0, 0, 0], ['H', 0.63, 0.63, 0.63], ['H', 0.63, -0.63, -0.63], ['H', -0.63, 0.63, -0.63], ['H', -0.63, -0.63, 0.63]], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]] },
    C2H4: { atoms: [['C', -0.67, 0, 0], ['C', 0.67, 0, 0], ['H', -1.20, 0.93, 0], ['H', -1.20, -0.93, 0], ['H', 1.20, 0.93, 0], ['H', 1.20, -0.93, 0]], bonds: [[0, 1, 2], [0, 2], [0, 3], [1, 4], [1, 5]] },
    H2O2: { atoms: [['O', -0.70, 0, 0], ['O', 0.70, 0, 0], ['H', -1.05, 0.75, 0], ['H', 1.05, -0.75, 0]], bonds: [[0, 1], [0, 2], [1, 3]] },
    H2SO4: {
      atoms: [['S', 0, 0, 0], ['O', 1.35, 0.55, 0], ['O', 0, -1.45, 0], ['O', -1.35, 0.55, 0], ['O', 0, 1.20, 0], ['H', 0, 2.05, 0], ['H', -2.15, 0.95, 0]],
      bonds: [[0, 1], [0, 2], [0, 3], [0, 4], [4, 5], [3, 6]]
    },
    HNO3: {
      atoms: [['N', 0, 0, 0], ['O', 1.25, 0, 0], ['O', -0.63, 1.09, 0], ['O', -0.63, -1.09, 0], ['H', -1.55, -1.35, 0]],
      bonds: [[0, 1], [0, 2], [0, 3], [3, 4]]
    },
    H2CO3: {
      atoms: [['C', 0, 0, 0], ['O', 1.28, 0, 0], ['O', -0.64, 1.11, 0], ['O', -0.64, -1.11, 0], ['H', -1.60, 1.35, 0], ['H', -1.60, -1.35, 0]],
      bonds: [[0, 1], [0, 2], [0, 3], [2, 4], [3, 5]]
    },
    H3PO4: {
      atoms: [['P', 0, 0, 0], ['O', 1.45, 0.50, 0], ['O', -0.55, 1.45, 0], ['O', -1.30, -0.75, 0], ['O', 0.55, -1.45, 0], ['H', 2.30, 0.75, 0], ['H', -0.90, 2.30, 0], ['H', 1.30, -2.20, 0]],
      bonds: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [2, 6], [4, 7]]
    },
    CaO: { atoms: [['Ca', 0, 0, 0], ['O', 1.65, 0, 0]], bonds: [[0, 1]] },
    CuO: { atoms: [['Cu', 0, 0, 0], ['O', 1.55, 0, 0]], bonds: [[0, 1]] },
    MgO: { atoms: [['Mg', 0, 0, 0], ['O', 1.55, 0, 0]], bonds: [[0, 1]] },
    Na2O: { atoms: [['Na', -1.6, 0, 0], ['O', 0, 0, 0], ['Na', 1.6, 0, 0]], bonds: [[0, 1], [1, 2]] }
  };

  /* 多原子离子 */
  const ION_GEO = {
    'OH-': { atoms: [['O', 0, 0, 0], ['H', 0.80, 0.52, 0]], bonds: [[0, 1]] },
    'NH4+': { atoms: [['N', 0, 0, 0], ['H', 0.94, 0.94, 0.94], ['H', 0.94, -0.94, -0.94], ['H', -0.94, 0.94, -0.94], ['H', -0.94, -0.94, 0.94]], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]] },
    'NO3-': { atoms: [['N', 0, 0, 0], ['O', 1.24, 0, 0], ['O', -0.62, 1.07, 0], ['O', -0.62, -1.07, 0]], bonds: [[0, 1], [0, 2], [0, 3]] },
    'SO4^2-': { atoms: [['S', 0, 0, 0], ['O', 1.45, 0, 0], ['O', -0.48, 1.37, 0], ['O', -0.48, -0.69, 1.19], ['O', -0.48, -0.69, -1.19]], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]] },
    'CO3^2-': { atoms: [['C', 0, 0, 0], ['O', 1.28, 0, 0], ['O', -0.64, 1.11, 0], ['O', -0.64, -1.11, 0]], bonds: [[0, 1], [0, 2], [0, 3]] },
    'HCO3-': { atoms: [['C', 0, 0, 0], ['O', 1.28, 0, 0], ['O', -0.64, 1.11, 0], ['O', -0.64, -1.11, 0], ['H', -1.55, -1.40, 0]], bonds: [[0, 1], [0, 2], [0, 3], [3, 4]] },
    'MnO4-': { atoms: [['Mn', 0, 0, 0], ['O', 1.60, 0, 0], ['O', -0.53, 1.51, 0], ['O', -0.53, -0.76, 1.31], ['O', -0.53, -0.76, -1.31]], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]] },
    'ClO3-': { atoms: [['Cl', 0, 0, 0], ['O', 1.45, 0, 0], ['O', -0.60, 1.32, 0], ['O', -0.60, -0.70, 1.05]], bonds: [[0, 1], [0, 2], [0, 3]] },
    'PO4^3-': { atoms: [['P', 0, 0, 0], ['O', 1.52, 0, 0], ['O', -0.51, 1.44, 0], ['O', -0.51, -0.72, 1.25], ['O', -0.51, -0.72, -1.25]], bonds: [[0, 1], [0, 2], [0, 3], [0, 4]] },
    'SO3^2-': { atoms: [['S', 0, 0, 0], ['O', 1.38, 0, 0], ['O', -0.60, 1.28, 0], ['O', -0.60, -0.68, 1.02]], bonds: [[0, 1], [0, 2], [0, 3]] },
    'CH3COO-': { atoms: [['C', 0, 0, 0], ['C', 1.50, 0, 0], ['O', 2.10, 1.10, 0], ['O', 2.10, -1.10, 0], ['H', -0.50, 0.95, 0], ['H', -0.50, -0.95, 0], ['H', -0.50, 0, 0.95]], bonds: [[0, 1], [1, 2], [1, 3], [0, 4], [0, 5], [0, 6]] }
  };

  function atomCount(geo) { return geo.atoms.length; }
  function bounds(geo) {
    let m = 0.5;
    geo.atoms.forEach(a => { m = Math.max(m, Math.hypot(a[1], a[2], a[3])); });
    return m;
  }
  function translate(geo, dx) {
    return {
      atoms: geo.atoms.map(a => [a[0], a[1] + dx, a[2], a[3]]),
      bonds: geo.bonds.map(b => [b[0], b[1]])
    };
  }
  function mergeGeo(a, b, gap) {
    const off = bounds(a) + bounds(b) + (gap || 0.7);
    const A = translate(a, -off * 0.5);
    const B = translate(b, off * 0.5);
    const atoms = A.atoms.concat(B.atoms);
    const bonds = A.bonds.concat(B.bonds.map(([x, y]) => [x + A.atoms.length, y + A.atoms.length]));
    return { atoms, bonds, ionic: true, splitIndex: A.atoms.length };
  }

  function ionGeo(id) {
    if (ION_GEO[id]) return JSON.parse(JSON.stringify(ION_GEO[id]));
    const ion = CHEM.IONS[id];
    if (ion && CHEM.ELEMENTS[ion.formula]) {
      return { atoms: [[ion.formula, 0, 0, 0]], bonds: [] };
    }
    // 由离子式粗略生成
    if (ion) {
      const el = ion.formula.match(/[A-Z][a-z]?/g) || ['C'];
      const atoms = el.map((e, i) => {
        const ang = i * 2.399;
        const r = i === 0 ? 0 : 1.3;
        return [e, Math.cos(ang) * r, (i % 2 ? 0.4 : -0.4), Math.sin(ang) * r];
      });
      const bonds = [];
      for (let i = 1; i < atoms.length; i++) bonds.push([0, i]);
      return { atoms, bonds };
    }
    return null;
  }

  const cache = {};
  function getGeometry(id) {
    if (cache[id]) return cache[id];
    const sp = CHEM.SPECIES[id];
    let geo = null;
    if (GEO[id]) geo = JSON.parse(JSON.stringify(GEO[id]));
    else if (sp && sp.ions) {
      const c = ionGeo(sp.ions.cat), a = ionGeo(sp.ions.an);
      if (c && a) geo = mergeGeo(c, a, sp.ions.cat.length > 2 ? 0.8 : 0.6);
    } else {
      const ion = ionGeo(id);
      if (ion) geo = ion;
    }
    if (!geo && sp) {
      // 通用星形结构（仅示意）
      const parsed = CHEM.parseFormula(sp.formula);
      const list = [];
      if (parsed) {
        for (const el in parsed.elements) {
          for (let i = 0; i < parsed.elements[el]; i++) list.push(el);
        }
      }
      const atoms = list.map((el, i) => {
        if (i === 0) return [el, 0, 0, 0];
        const phi = Math.acos(1 - 2 * (i - 0.5) / Math.max(1, list.length - 1));
        const theta = Math.PI * (1 + Math.sqrt(5)) * (i - 0.5);
        const r = 1.35;
        return [el, Math.cos(theta) * Math.sin(phi) * r, Math.cos(phi) * r, Math.sin(theta) * Math.sin(phi) * r];
      });
      const bonds = [];
      for (let i = 1; i < atoms.length; i++) bonds.push([0, i]);
      geo = { atoms, bonds, generic: true };
    }
    cache[id] = geo;
    return geo;
  }

  CHEM.GEO = GEO;
  CHEM.getGeometry = getGeometry;
})(typeof window !== 'undefined' ? window : globalThis);
