/* 元素数据：颜色采用国际通用的 CPK 配色，半径为显示用相对半径 */
(function (G) {
  'use strict';
  const ELEMENTS = {
    H:  { z: 1,  name: '氢', color: [0.88, 0.92, 1.00], r: 0.30 },
    He: { z: 2,  name: '氦', color: [0.85, 0.90, 0.95], r: 0.28 },
    Li: { z: 3,  name: '锂', color: [0.60, 0.45, 0.90], r: 0.48 },
    C:  { z: 6,  name: '碳', color: [0.28, 0.30, 0.34], r: 0.42 },
    N:  { z: 7,  name: '氮', color: [0.25, 0.38, 0.95], r: 0.40 },
    O:  { z: 8,  name: '氧', color: [0.93, 0.22, 0.22], r: 0.38 },
    F:  { z: 9,  name: '氟', color: [0.35, 0.85, 0.45], r: 0.36 },
    Na: { z: 11, name: '钠', color: [0.62, 0.40, 0.95], r: 0.50 },
    Mg: { z: 12, name: '镁', color: [0.30, 0.78, 0.42], r: 0.46 },
    Al: { z: 13, name: '铝', color: [0.68, 0.70, 0.76], r: 0.48 },
    Si: { z: 14, name: '硅', color: [0.85, 0.76, 0.56], r: 0.50 },
    P:  { z: 15, name: '磷', color: [0.95, 0.58, 0.20], r: 0.46 },
    S:  { z: 16, name: '硫', color: [0.95, 0.86, 0.25], r: 0.48 },
    Cl: { z: 17, name: '氯', color: [0.25, 0.82, 0.32], r: 0.46 },
    K:  { z: 19, name: '钾', color: [0.52, 0.32, 0.90], r: 0.58 },
    Ca: { z: 20, name: '钙', color: [0.38, 0.78, 0.44], r: 0.56 },
    Mn: { z: 25, name: '锰', color: [0.72, 0.40, 0.72], r: 0.50 },
    Fe: { z: 26, name: '铁', color: [0.86, 0.52, 0.28], r: 0.50 },
    Cu: { z: 29, name: '铜', color: [0.82, 0.46, 0.26], r: 0.44 },
    Zn: { z: 30, name: '锌', color: [0.58, 0.60, 0.68], r: 0.46 },
    Br: { z: 35, name: '溴', color: [0.68, 0.24, 0.18], r: 0.50 },
    Ag: { z: 47, name: '银', color: [0.80, 0.82, 0.88], r: 0.50 },
    I:  { z: 53, name: '碘', color: [0.50, 0.20, 0.70], r: 0.55 },
    Ba: { z: 56, name: '钡', color: [0.34, 0.76, 0.40], r: 0.60 },
    Pb: { z: 82, name: '铅', color: [0.40, 0.40, 0.46], r: 0.56 },
    Hg: { z: 80, name: '汞', color: [0.72, 0.74, 0.80], r: 0.52 },
    Au: { z: 79, name: '金', color: [0.95, 0.80, 0.32], r: 0.52 }
  };
  G.CHEM = G.CHEM || {};
  G.CHEM.ELEMENTS = ELEMENTS;
})(typeof window !== 'undefined' ? window : globalThis);
