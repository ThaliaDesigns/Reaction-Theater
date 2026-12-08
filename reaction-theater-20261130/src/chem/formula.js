/* 分子式 / 离子式解析与格式化 */
(function (G) {
  'use strict';
  const CHEM = (G.CHEM = G.CHEM || {});

  /**
   * 解析化学式，支持括号、结晶水（· 或 .）、电荷（^2- / ^+）。
   * 返回 { elements: {H:2,O:1}, charge: 0 } 或 null
   */
  function parseFormula(input) {
    if (!input || typeof input !== 'string') return null;
    let s = input.replace(/\s+/g, '').replace(/[·.]/g, '·');
    let charge = 0;
    const cm = s.match(/\^(\d*)([+-])$/);
    if (cm) {
      const mag = cm[1] ? parseInt(cm[1], 10) : 1;
      charge = cm[2] === '+' ? mag : -mag;
      s = s.slice(0, cm.index);
    } else if (/[+-]$/.test(s)) {
      charge = s.endsWith('+') ? 1 : -1;
      s = s.slice(0, -1);
    }
    if (!s) return null;
    const parts = s.split('·');
    const total = {};
    for (let i = 0; i < parts.length; i++) {
      let part = parts[i];
      let mult = 1;
      const hm = part.match(/^(\d+)(.+)$/);
      if (i > 0 && hm) { mult = parseInt(hm[1], 10); part = hm[2]; }
      const parsed = parseGroup(part);
      if (!parsed) return null;
      for (const k in parsed) total[k] = (total[k] || 0) + parsed[k] * mult;
    }
    return { elements: total, charge: charge };
  }

  function parseGroup(str) {
    const out = {};
    let i = 0;
    const n = str.length;
    function readGroup() {
      const res = {};
      while (i < n) {
        const ch = str[i];
        if (ch === '(') {
          i++;
          const inner = readGroup();
          if (!inner) return null;
          if (str[i] !== ')') return null;
          i++;
          const num = readNumber();
          for (const k in inner) res[k] = (res[k] || 0) + inner[k] * num;
        } else if (ch === ')') {
          return res;
        } else if (/[A-Z]/.test(ch)) {
          let sym = ch; i++;
          while (i < n && /[a-z]/.test(str[i])) { sym += str[i]; i++; }
          if (!CHEM.ELEMENTS[sym]) return null;
          const num = readNumber();
          res[sym] = (res[sym] || 0) + num;
        } else {
          return null;
        }
      }
      return res;
    }
    function readNumber() {
      let d = '';
      while (i < n && /\d/.test(str[i])) { d += str[i]; i++; }
      return d ? parseInt(d, 10) : 1;
    }
    const r = readGroup();
    if (!r || i !== n) return null;
    for (const k in r) out[k] = r[k];
    return out;
  }

  /** 化学式 -> 带下标的 HTML */
  function formulaHTML(f) {
    if (!f) return '';
    let s = String(f)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    s = s.replace(/(\d+)/g, '<sub>$1</sub>');
    s = s.replace(/·/g, '<span class="dot">·</span>');
    s = s.replace(/\^(\d*)([+-])/g, function (_, m, sign) {
      const mag = m || '';
      return '<sup>' + mag + sign + '</sup>';
    });
    return s;
  }

  /** 纯文本化学式（用于导出/标题） */
  function formulaText(f) { return String(f || ''); }

  /** 化合价配平：由阳离子和阴离子生成盐的化学式 */
  function combineIons(cat, an) {
    if (!cat || !an) return null;
    const c = CHEM.IONS[cat], a = CHEM.IONS[an];
    if (!c || !a) return null;
    const q1 = Math.abs(c.charge), q2 = Math.abs(a.charge);
    const g = gcd(q1, q2);
    const n1 = q2 / g, n2 = q1 / g;
    const wrap = (ion, n) => {
      if (n === 1) return ion.formula;
      if (ion.poly) return '(' + ion.formula + ')' + n;
      return ion.formula + n;
    };
    return wrap(c, n1) + wrap(a, n2);
  }

  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; }

  CHEM.parseFormula = parseFormula;
  CHEM.formulaHTML = formulaHTML;
  CHEM.formulaText = formulaText;
  CHEM.combineIons = combineIons;
})(typeof window !== 'undefined' ? window : globalThis);
