/* 反应规则引擎：覆盖初中化学主要反应类型 */
(function (G) {
  'use strict';
  const CHEM = (G.CHEM = G.CHEM || {});
  const S = id => CHEM.SPECIES[id];
  const has = (s, t) => !!s && s.tags.indexOf(t) >= 0;
  const H_ACTIVITY = 9;

  const OXIDE_CATION = { CaO: 'Ca2+', CuO: 'Cu2+', Fe2O3: 'Fe3+', MgO: 'Mg2+', Na2O: 'Na+', Al2O3: 'Al3+' };
  const OXIDE_ANION = { CO2: 'CO3^2-', SO2: 'SO3^2-', SO3: 'SO4^2-', P2O5: 'PO4^3-' };
  const GAS_SET = new Set(['H2', 'O2', 'N2', 'Cl2', 'CO2', 'CO', 'SO2', 'CH4', 'C2H4', 'NH3']);
  const INSOLUBLE = new Set(['AgCl', 'BaSO4', 'CaCO3', 'Cu(OH)2', 'Fe(OH)3', 'Mg(OH)2', 'Al(OH)3', 'BaCO3', 'CuCO3', 'Ag2CO3', 'FeCO3', 'ZnCO3', 'CaSO4']);

  const VCACHE = {};
  function virtual(formula, opts) {
    if (CHEM.SPECIES[formula]) return CHEM.SPECIES[formula];
    if (VCACHE[formula]) return VCACHE[formula];
    const sp = Object.assign({
      id: formula, formula: formula, name: formula, state: 'aq', cat: 'salt',
      color: [0.86, 0.89, 0.92], tags: ['salt', 'virtual'], salt: true
    }, opts || {});
    VCACHE[formula] = sp;
    return sp;
  }
  function isInsoluble(sp) {
    return !!sp && (sp.insoluble || INSOLUBLE.has(sp.formula));
  }
  function isGas(sp) { return !!sp && (sp.state === 'g' || GAS_SET.has(sp.formula)); }
  function elementOfIon(ion) {
    if (!ion) return null;
    const sym = ion.replace(/\^?\d*[+-]$/, '').replace(/[^A-Za-z]/g, '');
    return CHEM.ELEMENTS[sym] ? sym : null;
  }

  function salt(cat, an, displayName) {
    const f = CHEM.combineIons(cat, an);
    if (!f) return null;
    const existing = CHEM.SPECIES[f];
    if (existing) return existing;
    const color = ionColor(cat);
    return virtual(f, { ions: { cat: cat, an: an }, color: color, name: displayName || f });
  }
  function ionColor(cat) {
    if (cat === 'Cu2+') return [0.20, 0.46, 0.86];
    if (cat === 'Fe3+') return [0.86, 0.66, 0.24];
    if (cat === 'Fe2+') return [0.50, 0.74, 0.54];
    if (cat === 'MnO4-') return [0.45, 0.12, 0.55];
    return [0.86, 0.89, 0.92];
  }

  /* ---------- 各类规则 ---------- */
  function ruleCombustion(a, b, conds) {
    let fuel = null, other = null;
    if (a.id === 'O2') { fuel = b; other = a; }
    else if (b.id === 'O2') { fuel = a; other = b; }
    if (!fuel) return null;

    const needIgnite = () => conds.indexOf('ignite') < 0
      ? { fail: true, reason: '燃烧需要「点燃」条件，请先打开点燃开关。' }
      : null;

    if (fuel.burnProduct) {
      const miss = needIgnite(); if (miss) return miss;
      return {
        ok: true, type: 'combustion',
        products: [S(fuel.burnProduct) || virtual(fuel.burnProduct, { state: 's', cat: 'oxide' })],
        effects: combustionEffects(fuel),
        phenomena: combustionPhenomena(fuel),
        note: '燃烧是可燃物与氧气发生的剧烈氧化反应，需要同时满足三个条件：可燃物、氧气、达到着火点。'
      };
    }
    if (fuel.cat === 'organic' || fuel.tags.indexOf('fuel') >= 0) {
      const miss = needIgnite(); if (miss) return miss;
      return {
        ok: true, type: 'combustion',
        products: [virtual('CO2', { state: 'g', cat: 'oxide' }), virtual('H2O', { state: 'l', cat: 'oxide' })],
        effects: { liquid: 0.28, flame: { color: [0.58, 0.76, 1.0], intensity: 0.75 }, heat: 0.8, glow: 0.5, smoke: 0.08 },
        phenomena: ['发出淡蓝色火焰', '放出大量热', '干冷烧杯内壁出现水雾', '生成能使澄清石灰水变浑浊的气体'],
        note: '含碳、氢的有机物完全燃烧生成二氧化碳和水。'
      };
    }
    return null;
  }

  function combustionEffects(fuel) {
    const base = { liquid: 0.28, glow: 0.6, heat: 0.7, flame: { color: [1.0, 0.7, 0.35], intensity: 0.7 } };
    switch (fuel.id) {
      case 'H2': return { liquid: 0.28, flame: { color: [0.60, 0.78, 1.0], intensity: 0.75 }, heat: 0.9, glow: 0.55 };
      case 'C': return { liquid: 0.28, glow: 0.85, heat: 0.7, smoke: 0.35, flame: { color: [1.0, 0.72, 0.35], intensity: 0.5 } };
      case 'S': return { liquid: 0.28, flame: { color: [0.62, 0.45, 1.0], intensity: 0.8 }, glow: 0.5, smoke: 0.45 };
      case 'Fe': return { liquid: 0.28, glow: 1.0, heat: 0.95, sparks: 1.0, flame: { color: [1.0, 0.65, 0.25], intensity: 0.6 } };
      case 'Mg': return { liquid: 0.28, glow: 1.0, heat: 0.9, flame: { color: [1.0, 0.98, 0.92], intensity: 1.0 } };
      case 'P': return { liquid: 0.28, smoke: 1.0, glow: 0.6, heat: 0.6, flame: { color: [1.0, 0.85, 0.4], intensity: 0.45 } };
      case 'Cu': return { liquid: 0.28, glow: 0.7, heat: 0.6, flame: { color: [0.35, 0.85, 0.55], intensity: 0.6 } };
      default: return base;
    }
  }
  function combustionPhenomena(fuel) {
    const map = {
      H2: ['发出淡蓝色火焰', '放出大量热', '干冷烧杯内壁出现水雾'],
      C: ['发出白光', '放出热量', '生成能使澄清石灰水变浑浊的气体'],
      S: ['发出明亮的蓝紫色火焰', '放出热量', '生成有刺激性气味的气体'],
      Fe: ['剧烈燃烧，火星四射', '放出大量热', '生成黑色固体'],
      Mg: ['发出耀眼的白光', '放出大量热', '生成白色固体'],
      P: ['产生大量白烟', '放出热量'],
      Cu: ['发出绿色火焰', '生成黑色固体']
    };
    return map[fuel.id] || ['剧烈燃烧', '放出热量', '生成新物质'];
  }

  function ruleMetalAcid(metal, acid, conds) {
    if (!metal || !acid || !metal.metal || !acid.acid) return null;
    if (acid.id === 'HNO3') {
      return { fail: true, reason: '硝酸具有强氧化性，与金属反应一般不生成氢气，而是生成水、氮的氧化物等。' };
    }
    if (metal.activity >= H_ACTIVITY) {
      return { fail: true, reason: metal.name + '的活动性排在氢之后，不能置换出酸中的氢。' };
    }
    const p = salt(metal.ion, acid.anion);
    if (!p) return null;
    return {
      ok: true, type: 'displacement',
      products: [p, S('H2')],
      effects: { liquid: 0.68, bubbles: 0.7, dissolve: 0.55, heat: 0.25 },
      phenomena: [metal.name + '表面产生气泡', metal.name + '逐渐溶解', '放出热量'],
      note: '置换反应。活动性排在氢之前的金属能置换出稀酸中的氢。'
    };
  }

  function ruleMetalSalt(metal, s, conds) {
    if (!metal || !s || !metal.metal || !s.salt) return null;
    if (metal.id === elementOfIon(s.ions.cat)) return null;
    const targetSym = elementOfIon(s.ions.cat);
    const target = targetSym ? S(targetSym) : null;
    if (!target || !target.metal) return null;
    if (metal.activity >= target.activity) {
      return { fail: true, reason: metal.name + '的活动性比' + target.name + '弱，不能把它从盐溶液中置换出来。' };
    }
    const p = salt(metal.ion, s.ions.an);
    if (!p) return null;
    return {
      ok: true, type: 'displacement',
      products: [p, target],
      effects: { liquid: 0.68, deposit: { color: target.color, amount: 0.7 }, dissolve: 0.35, solution: [s.color, p.color] },
      phenomena: ['金属表面析出' + target.name, '溶液颜色发生变化'],
      note: '置换反应。活动性强的金属把活动性弱的金属从它的盐溶液中置换出来。'
    };
  }

  function ruleAcidBase(acid, base, conds) {
    if (!acid || !base || !acid.acid || !base.base) return null;
    const p = salt(base.cation, acid.anion);
    if (!p) return null;
    return {
      ok: true, type: 'neutralization',
      products: [p, S('H2O')],
      effects: { liquid: 0.68, heat: 0.55 },
      phenomena: ['无明显现象', '放出热量', '需借助指示剂判断反应是否发生'],
      note: '中和反应：酸 + 碱 → 盐 + 水，本质是 H⁺ + OH⁻ → H₂O。'
    };
  }

  function ruleAcidCarbonate(acid, s, conds) {
    if (!acid || !s || !acid.acid || !has(s, 'carbonate')) return null;
    const p = salt(s.ions.cat, acid.anion);
    if (!p) return null;
    return {
      ok: true, type: 'metathesis',
      products: [p, S('H2O'), S('CO2')],
      effects: { liquid: 0.68, bubbles: 0.9, dissolve: 0.7, heat: 0.15 },
      phenomena: ['产生大量气泡', '生成能使澄清石灰水变浑浊的气体'],
      note: '复分解反应。碳酸盐与酸反应生成二氧化碳，可用于检验碳酸根。'
    };
  }

  function ruleAcidOxide(acid, ox, conds) {
    if (!acid || !ox || !acid.acid || !has(ox, 'basicOxide') && !has(ox, 'amphotericOxide')) return null;
    const cat = OXIDE_CATION[ox.id];
    if (!cat) return null;
    const p = salt(cat, acid.anion);
    if (!p) return null;
    return {
      ok: true, type: 'metathesis',
      products: [p, S('H2O')],
      effects: { liquid: 0.68, dissolve: 0.8, solution: [ox.color, p.color] },
      phenomena: ['固体逐渐溶解', '溶液颜色发生变化'],
      note: '复分解反应。金属氧化物与酸反应生成盐和水。'
    };
  }

  function ruleBaseOxide(base, ox, conds) {
    if (!base || !ox || !base.base || !has(ox, 'acidicOxide')) return null;
    const an = OXIDE_ANION[ox.id];
    if (!an) return null;
    const p = salt(base.cation, an);
    if (!p) return null;
    return {
      ok: true, type: 'metathesis',
      products: [p, S('H2O')],
      effects: { liquid: 0.68, heat: 0.2 },
      phenomena: ['无明显现象', '溶液碱性减弱'],
      note: '非金属氧化物与碱反应生成盐和水，可用于吸收酸性气体。'
    };
  }

  function ruleBaseSalt(base, s, conds) {
    if (!base || !s || !base.base || !s.salt) return null;
    if (!has(base, 'soluble')) return null;
    if (s.ions.cat === 'NH4+') {
      const p = salt(base.cation, s.ions.an);
      if (!p) return null;
      return {
        ok: true, type: 'metathesis',
        products: [p, S('NH3H2O')],
        effects: { liquid: 0.68, bubbles: 0.2, heat: 0.3 },
        phenomena: ['产生有刺激性气味的气体', '溶液碱性增强'],
        note: '铵盐与碱反应放出氨气，可用于检验铵根离子。'
      };
    }
    const h = salt(s.ions.cat, 'OH-');
    if (!h) return null;
    const p2 = salt(base.cation, s.ions.an);
    if (!p2) return null;
    if (!isInsoluble(h)) {
      return { fail: true, reason: '交换成分后没有难溶的碱生成，反应不能发生。' };
    }
    return {
      ok: true, type: 'metathesis',
      products: [h, p2],
      effects: { liquid: 0.68, precipitate: { color: h.color, amount: 0.85 } },
      phenomena: ['产生' + colorName(h.color) + '沉淀', '溶液颜色变浅'],
      note: '复分解反应。可溶性碱与盐反应，生成难溶的碱和新盐。'
    };
  }

  function ruleSaltSalt(a, b, conds) {
    if (!a || !b || !a.salt || !b.salt) return null;
    if (!has(a, 'soluble') || !has(b, 'soluble')) return null;
    if (a.ions.cat === b.ions.cat || a.ions.an === b.ions.an) return null;
    const p1 = salt(a.ions.cat, b.ions.an);
    const p2 = salt(b.ions.cat, a.ions.an);
    if (!p1 || !p2) return null;
    const insoluble = [p1, p2].filter(isInsoluble);
    if (!insoluble.length) {
      return { fail: true, reason: '两种盐都可溶，交换成分后没有沉淀生成，反应不能发生。' };
    }
    return {
      ok: true, type: 'metathesis',
      products: [p1, p2],
      effects: { liquid: 0.68, precipitate: { color: insoluble[0].color, amount: 0.85 } },
      phenomena: ['产生' + colorName(insoluble[0].color) + '沉淀'],
      note: '复分解反应发生的条件：生成沉淀、气体或水。'
    };
  }

  function colorName(c) {
    if (!c) return '白色';
    const [r, g, b] = c;
    if (r > 0.85 && g > 0.85 && b > 0.8) return '白色';
    if (b > r + 0.15) return '蓝色';
    if (r > 0.5 && g < 0.45 && b < 0.3) return '红褐色';
    if (r > 0.6 && g > 0.5 && b < 0.4) return '黄色';
    return '白色';
  }

  /* ---------- 入口 ---------- */
  function matchRules(ids, conds) {
    const list = ids.map(id => S(id)).filter(Boolean);
    if (list.length !== 2) return null;
    const a = list[0], b = list[1];
    const fails = [];
    const tryAll = (fns) => {
      for (const fn of fns) {
        const r = fn(a, b, conds) || fn(b, a, conds);
        if (!r) continue;
        if (r.ok) return r;
        if (r.fail) fails.push(r);
      }
      return null;
    };
    const r = tryAll([
      ruleCombustion,
      ruleMetalAcid, ruleMetalSalt,
      ruleAcidBase, ruleAcidCarbonate, ruleAcidOxide,
      ruleBaseOxide, ruleBaseSalt, ruleSaltSalt
    ]);
    if (r) return r;
    if (fails.length) return fails[0];
    return { fail: true, reason: '在所选条件下，这两种物质之间没有可发生的反应。' };
  }

  CHEM.matchRules = matchRules;
  CHEM.isInsoluble = isInsoluble;
  CHEM.isGas = isGas;
  CHEM.virtualSpecies = virtual;
})(typeof window !== 'undefined' ? window : globalThis);
