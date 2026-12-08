/* 反应引擎：把物质与条件变成一份可播放的“反应脚本” */
(function (G) {
  'use strict';
  const CHEM = (G.CHEM = G.CHEM || {});

  const CONDITIONS = [
    { id: 'room', label: '常温', icon: '℃' },
    { id: 'ignite', label: '点燃', icon: '🔥' },
    { id: 'heat', label: '加热', icon: '♨' },
    { id: 'highTemp', label: '高温', icon: '☀' },
    { id: 'catalyst', label: '催化剂', icon: '⚗' },
    { id: 'electric', label: '通电', icon: '⚡' },
    { id: 'light', label: '光照', icon: '☼' }
  ];
  const COND_LABEL = {};
  CONDITIONS.forEach(c => { COND_LABEL[c.id] = c.label; });

  function condText(ids) {
    const list = (ids || []).filter(id => id !== 'room').map(id => COND_LABEL[id] || id);
    return list.length ? list.join('、') : '常温';
  }

  function isAqueous(sp) { return sp && (sp.state === 'aq' || sp.state === 'l'); }
  function needsUpArrow(sp, reactants) {
    if (!CHEM.isGas(sp)) return false;
    return reactants.some(isAqueous);
  }
  function needsDownArrow(sp, reactants) {
    if (!CHEM.isInsoluble(sp)) return false;
    return reactants.some(isAqueous);
  }

  function buildEquation(reactants, products, coeffs, conds) {
    const rN = reactants.length;
    const partsR = reactants.map((sp, i) => {
      const c = coeffs[i];
      return (c > 1 ? c : '') + CHEM.formulaHTML(sp.formula);
    });
    const partsP = products.map((sp, i) => {
      const c = coeffs[rN + i];
      let html = (c > 1 ? c : '') + CHEM.formulaHTML(sp.formula);
      if (needsUpArrow(sp, reactants)) html += '<span class="phase up">↑</span>';
      else if (needsDownArrow(sp, reactants)) html += '<span class="phase down">↓</span>';
      return html;
    });
    const label = condText(conds);
    const arrow = '<span class="rxn-arrow"><span class="rxn-cond">' + label + '</span><span class="rxn-line">→</span></span>';
    return partsR.join(' <span class="plus">+</span> ') + ' ' + arrow + ' ' + partsP.join(' <span class="plus">+</span> ');
  }

  function buildEquationText(reactants, products, coeffs, conds) {
    const rN = reactants.length;
    const left = reactants.map((sp, i) => (coeffs[i] > 1 ? coeffs[i] : '') + sp.formula).join(' + ');
    const right = products.map((sp, i) => (coeffs[rN + i] > 1 ? coeffs[rN + i] : '') + sp.formula).join(' + ');
    return left + ' --(' + condText(conds) + ')--> ' + right;
  }

  function buildReactantList(ids) {
    return ids.map(id => CHEM.getSpecies(id)).filter(Boolean);
  }

  function react(ids, activeConds) {
    const conds = activeConds || ['room'];
    if (!ids || ids.length < 1) return { ok: false, reason: '请先从左侧选择一种或两种物质。' };
    if (ids.length > 2) return { ok: false, reason: '本版本一次最多让两种物质发生反应。' };

    const reactants = buildReactantList(ids);
    if (reactants.length !== ids.length) return { ok: false, reason: '物质库中找不到所选物质。' };

    /* 1. 精编反应优先（含单一物质的分解反应） */
    const curated = CHEM.findCurated(ids);
    if (curated) {
      const missing = curated.conditions.filter(c => conds.indexOf(c) < 0);
      if (missing.length) {
        return {
          ok: false,
          reason: '这个反应需要「' + missing.map(m => COND_LABEL[m]).join('、') + '」条件，请先打开对应开关。',
          missing: missing
        };
      }
      return finalize(curated, reactants, curated.products.map(id => CHEM.getSpecies(id)), curated.conditions, 'curated');
    }

    if (ids.length === 1) {
      return { ok: false, reason: '这种物质在当前反应库中没有可发生的分解反应，试试给它加上「加热 / 高温 / 通电 / 催化剂」条件。' };
    }

    /* 2. 规则引擎 */
    const res = CHEM.matchRules(ids, conds);
    if (res && res.ok) {
      const products = res.products.filter(Boolean);
      const meta = {
        name: reactants.map(s => s.name).join(' 与 ') + '反应',
        phenomena: res.phenomena,
        effects: res.effects,
        note: res.note,
        type: res.type
      };
      return finalize(meta, reactants, products, conds, 'rule');
    }
    if (res && res.fail) return { ok: false, reason: res.reason };

    return { ok: false, reason: '在所选条件下，这些物质之间没有可发生的反应。' };
  }

  function finalize(meta, reactants, products, conds, source) {
    if (products.some(p => !p)) return { ok: false, reason: '反应产物缺失。' };
    const coeffs = CHEM.balance(reactants.map(s => s.formula), products.map(s => s.formula));
    if (!coeffs) return { ok: false, reason: '反应可以发生，但当前版本无法自动配平。' };
    const rN = reactants.length;
    return {
      ok: true,
      source: source,
      name: meta.name || '化学反应',
      reactants: reactants,
      products: products,
      coeffs: coeffs,
      reactantCoeffs: coeffs.slice(0, rN),
      productCoeffs: coeffs.slice(rN),
      conditions: conds,
      conditionText: condText(conds),
      equationHTML: buildEquation(reactants, products, coeffs, conds),
      equationText: buildEquationText(reactants, products, coeffs, conds),
      phenomena: meta.phenomena || ['反应发生', '生成新物质'],
      effects: meta.effects || {},
      note: meta.note || '',
      type: meta.type || 'reaction'
    };
  }

  CHEM.CONDITIONS = CONDITIONS;
  CHEM.condText = condText;
  CHEM.react = react;
})(typeof window !== 'undefined' ? window : globalThis);
