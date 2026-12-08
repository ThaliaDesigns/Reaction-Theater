/* 物质库：常见单质、氧化物、酸、碱、盐、有机物 */
(function (G) {
  'use strict';
  const CHEM = (G.CHEM = G.CHEM || {});
  const SPECIES = {};
  function add(o) {
    o.tags = o.tags || [];
    o.state = o.state || 's';
    o.color = o.color || [0.72, 0.76, 0.82];
    SPECIES[o.id] = o;
  }

  /* ---------- 单质 ---------- */
  add({ id: 'H2', formula: 'H2', name: '氢气', state: 'g', cat: 'element', color: [0.85, 0.90, 1.0], tags: ['nonmetal', 'gas'], burnProduct: 'H2O' });
  add({ id: 'O2', formula: 'O2', name: '氧气', state: 'g', cat: 'element', color: [0.95, 0.45, 0.40], tags: ['nonmetal', 'gas'], oxidizer: true });
  add({ id: 'N2', formula: 'N2', name: '氮气', state: 'g', cat: 'element', color: [0.55, 0.65, 0.95], tags: ['nonmetal', 'gas'] });
  add({ id: 'Cl2', formula: 'Cl2', name: '氯气', state: 'g', cat: 'element', color: [0.55, 0.90, 0.45], tags: ['nonmetal', 'gas'] });
  add({ id: 'C', formula: 'C', name: '碳', state: 's', cat: 'element', color: [0.18, 0.18, 0.20], tags: ['nonmetal', 'solid'], burnProduct: 'CO2' });
  add({ id: 'S', formula: 'S', name: '硫', state: 's', cat: 'element', color: [0.95, 0.86, 0.25], tags: ['nonmetal', 'solid'], burnProduct: 'SO2' });
  add({ id: 'P', formula: 'P', name: '红磷', state: 's', cat: 'element', color: [0.85, 0.35, 0.30], tags: ['nonmetal', 'solid'], burnProduct: 'P2O5' });

  add({ id: 'K', formula: 'K', name: '钾', state: 's', cat: 'element', color: [0.72, 0.72, 0.78], tags: ['metal', 'active'], metal: true, activity: 0, ion: 'K+' });
  add({ id: 'Ca', formula: 'Ca', name: '钙', state: 's', cat: 'element', color: [0.80, 0.80, 0.84], tags: ['metal', 'active'], metal: true, activity: 1, ion: 'Ca2+' });
  add({ id: 'Na', formula: 'Na', name: '钠', state: 's', cat: 'element', color: [0.85, 0.85, 0.88], tags: ['metal', 'active'], metal: true, activity: 2, ion: 'Na+' });
  add({ id: 'Mg', formula: 'Mg', name: '镁', state: 's', cat: 'element', color: [0.80, 0.82, 0.86], tags: ['metal'], metal: true, activity: 3, ion: 'Mg2+', burnProduct: 'MgO' });
  add({ id: 'Al', formula: 'Al', name: '铝', state: 's', cat: 'element', color: [0.82, 0.84, 0.88], tags: ['metal'], metal: true, activity: 4, ion: 'Al3+', burnProduct: 'Al2O3' });
  add({ id: 'Zn', formula: 'Zn', name: '锌', state: 's', cat: 'element', color: [0.72, 0.74, 0.80], tags: ['metal'], metal: true, activity: 5, ion: 'Zn2+' });
  add({ id: 'Fe', formula: 'Fe', name: '铁', state: 's', cat: 'element', color: [0.62, 0.62, 0.66], tags: ['metal'], metal: true, activity: 6, ion: 'Fe2+', ion3: 'Fe3+', burnProduct: 'Fe3O4' });
  add({ id: 'Cu', formula: 'Cu', name: '铜', state: 's', cat: 'element', color: [0.85, 0.52, 0.30], tags: ['metal'], metal: true, activity: 10, ion: 'Cu2+', burnProduct: 'CuO' });
  add({ id: 'Ag', formula: 'Ag', name: '银', state: 's', cat: 'element', color: [0.86, 0.87, 0.90], tags: ['metal'], metal: true, activity: 12, ion: 'Ag+' });

  /* ---------- 氧化物 ---------- */
  add({ id: 'H2O', formula: 'H2O', name: '水', state: 'l', cat: 'oxide', color: [0.55, 0.78, 1.0], tags: ['solvent'] });
  add({ id: 'CO2', formula: 'CO2', name: '二氧化碳', state: 'g', cat: 'oxide', color: [0.70, 0.75, 0.80], tags: ['acidicOxide', 'gas'] });
  add({ id: 'CO', formula: 'CO', name: '一氧化碳', state: 'g', cat: 'oxide', color: [0.65, 0.68, 0.72], tags: ['gas', 'reducing'] });
  add({ id: 'SO2', formula: 'SO2', name: '二氧化硫', state: 'g', cat: 'oxide', color: [0.90, 0.85, 0.55], tags: ['acidicOxide', 'gas'] });
  add({ id: 'SO3', formula: 'SO3', name: '三氧化硫', state: 's', cat: 'oxide', color: [0.90, 0.88, 0.70], tags: ['acidicOxide'] });
  add({ id: 'P2O5', formula: 'P2O5', name: '五氧化二磷', state: 's', cat: 'oxide', color: [0.92, 0.92, 0.90], tags: ['acidicOxide'] });
  add({ id: 'CaO', formula: 'CaO', name: '氧化钙', state: 's', cat: 'oxide', color: [0.92, 0.92, 0.90], tags: ['basicOxide'] });
  add({ id: 'CuO', formula: 'CuO', name: '氧化铜', state: 's', cat: 'oxide', color: [0.12, 0.12, 0.14], tags: ['basicOxide'] });
  add({ id: 'Fe2O3', formula: 'Fe2O3', name: '氧化铁', state: 's', cat: 'oxide', color: [0.62, 0.25, 0.16], tags: ['basicOxide'] });
  add({ id: 'Fe3O4', formula: 'Fe3O4', name: '四氧化三铁', state: 's', cat: 'oxide', color: [0.14, 0.14, 0.16], tags: ['oxide', 'magnetic'] });
  add({ id: 'MgO', formula: 'MgO', name: '氧化镁', state: 's', cat: 'oxide', color: [0.94, 0.94, 0.92], tags: ['basicOxide'] });
  add({ id: 'Al2O3', formula: 'Al2O3', name: '氧化铝', state: 's', cat: 'oxide', color: [0.90, 0.91, 0.93], tags: ['amphotericOxide'] });
  add({ id: 'Na2O', formula: 'Na2O', name: '氧化钠', state: 's', cat: 'oxide', color: [0.92, 0.92, 0.90], tags: ['basicOxide'] });
  add({ id: 'H2O2', formula: 'H2O2', name: '过氧化氢', state: 'aq', cat: 'other', color: [0.78, 0.90, 0.96], tags: ['oxidizing', 'unstable'] });

  /* ---------- 酸 ---------- */
  add({ id: 'HCl', formula: 'HCl', name: '盐酸', state: 'aq', cat: 'acid', color: [0.80, 0.90, 0.95], tags: ['acid', 'volatile'], acid: true, anion: 'Cl-' });
  add({ id: 'H2SO4', formula: 'H2SO4', name: '硫酸', state: 'aq', cat: 'acid', color: [0.85, 0.90, 0.95], tags: ['acid'], acid: true, anion: 'SO4^2-' });
  add({ id: 'HNO3', formula: 'HNO3', name: '硝酸', state: 'aq', cat: 'acid', color: [0.90, 0.92, 0.90], tags: ['acid', 'oxidizing'], acid: true, anion: 'NO3-' });
  add({ id: 'H2CO3', formula: 'H2CO3', name: '碳酸', state: 'aq', cat: 'acid', color: [0.80, 0.90, 0.95], tags: ['acid', 'unstable'], acid: true, anion: 'CO3^2-' });
  add({ id: 'H3PO4', formula: 'H3PO4', name: '磷酸', state: 'aq', cat: 'acid', color: [0.85, 0.90, 0.95], tags: ['acid'], acid: true, anion: 'PO4^3-' });

  /* ---------- 碱 ---------- */
  add({ id: 'NaOH', formula: 'NaOH', name: '氢氧化钠', state: 'aq', cat: 'base', color: [0.80, 0.90, 0.95], tags: ['base', 'soluble'], base: true, cation: 'Na+', strong: true });
  add({ id: 'KOH', formula: 'KOH', name: '氢氧化钾', state: 'aq', cat: 'base', color: [0.80, 0.90, 0.95], tags: ['base', 'soluble'], base: true, cation: 'K+', strong: true });
  add({ id: 'Ca(OH)2', formula: 'Ca(OH)2', name: '氢氧化钙', state: 'aq', cat: 'base', color: [0.85, 0.92, 0.95], tags: ['base', 'slightly'], base: true, cation: 'Ca2+' });
  add({ id: 'Ba(OH)2', formula: 'Ba(OH)2', name: '氢氧化钡', state: 'aq', cat: 'base', color: [0.85, 0.92, 0.95], tags: ['base', 'soluble'], base: true, cation: 'Ba2+' });
  add({ id: 'Cu(OH)2', formula: 'Cu(OH)2', name: '氢氧化铜', state: 's', cat: 'base', color: [0.20, 0.50, 0.90], tags: ['base', 'insoluble'], base: true, cation: 'Cu2+', insoluble: true });
  add({ id: 'Fe(OH)3', formula: 'Fe(OH)3', name: '氢氧化铁', state: 's', cat: 'base', color: [0.55, 0.25, 0.12], tags: ['base', 'insoluble'], base: true, cation: 'Fe3+', insoluble: true });
  add({ id: 'NH3H2O', formula: 'NH3·H2O', name: '氨水', state: 'aq', cat: 'base', color: [0.80, 0.90, 0.95], tags: ['base', 'weak'], base: true, cation: 'NH4+' });

  /* ---------- 盐 ---------- */
  add({ id: 'NaCl', formula: 'NaCl', name: '氯化钠', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Na+', an: 'Cl-' } });
  add({ id: 'KCl', formula: 'KCl', name: '氯化钾', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'K+', an: 'Cl-' } });
  add({ id: 'Na2CO3', formula: 'Na2CO3', name: '碳酸钠', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble', 'carbonate'], salt: true, ions: { cat: 'Na+', an: 'CO3^2-' } });
  add({ id: 'NaHCO3', formula: 'NaHCO3', name: '碳酸氢钠', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble', 'carbonate'], salt: true, ions: { cat: 'Na+', an: 'HCO3-' } });
  add({ id: 'CaCO3', formula: 'CaCO3', name: '碳酸钙', state: 's', cat: 'salt', color: [0.93, 0.93, 0.90], tags: ['salt', 'insoluble', 'carbonate'], salt: true, ions: { cat: 'Ca2+', an: 'CO3^2-' }, insoluble: true });
  add({ id: 'BaCl2', formula: 'BaCl2', name: '氯化钡', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Ba2+', an: 'Cl-' } });
  add({ id: 'BaSO4', formula: 'BaSO4', name: '硫酸钡', state: 's', cat: 'salt', color: [0.96, 0.96, 0.94], tags: ['salt', 'insoluble'], salt: true, ions: { cat: 'Ba2+', an: 'SO4^2-' }, insoluble: true });
  add({ id: 'AgNO3', formula: 'AgNO3', name: '硝酸银', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble', 'lightSensitive'], salt: true, ions: { cat: 'Ag+', an: 'NO3-' } });
  add({ id: 'AgCl', formula: 'AgCl', name: '氯化银', state: 's', cat: 'salt', color: [0.95, 0.95, 0.93], tags: ['salt', 'insoluble'], salt: true, ions: { cat: 'Ag+', an: 'Cl-' }, insoluble: true });
  add({ id: 'CuSO4', formula: 'CuSO4', name: '硫酸铜', state: 'aq', cat: 'salt', color: [0.16, 0.42, 0.85], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Cu2+', an: 'SO4^2-' } });
  add({ id: 'FeSO4', formula: 'FeSO4', name: '硫酸亚铁', state: 'aq', cat: 'salt', color: [0.45, 0.72, 0.50], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Fe2+', an: 'SO4^2-' } });
  add({ id: 'Fe2(SO4)3', formula: 'Fe2(SO4)3', name: '硫酸铁', state: 'aq', cat: 'salt', color: [0.82, 0.62, 0.22], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Fe3+', an: 'SO4^2-' } });
  add({ id: 'ZnCl2', formula: 'ZnCl2', name: '氯化锌', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Zn2+', an: 'Cl-' } });
  add({ id: 'CaCl2', formula: 'CaCl2', name: '氯化钙', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Ca2+', an: 'Cl-' } });
  add({ id: 'KNO3', formula: 'KNO3', name: '硝酸钾', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'K+', an: 'NO3-' } });
  add({ id: 'Na2SO4', formula: 'Na2SO4', name: '硫酸钠', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Na+', an: 'SO4^2-' } });
  add({ id: 'MgCl2', formula: 'MgCl2', name: '氯化镁', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Mg2+', an: 'Cl-' } });
  add({ id: 'KMnO4', formula: 'KMnO4', name: '高锰酸钾', state: 'aq', cat: 'salt', color: [0.45, 0.12, 0.55], tags: ['salt', 'soluble', 'oxidizing'], salt: true, ions: { cat: 'K+', an: 'MnO4-' } });
  add({ id: 'KClO3', formula: 'KClO3', name: '氯酸钾', state: 's', cat: 'salt', color: [0.92, 0.92, 0.90], tags: ['salt', 'soluble', 'oxidizing'], salt: true, ions: { cat: 'K+', an: 'ClO3-' } });
  add({ id: 'Na2SO3', formula: 'Na2SO3', name: '亚硫酸钠', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Na+', an: 'SO3^2-' } });
  add({ id: 'FeCl2', formula: 'FeCl2', name: '氯化亚铁', state: 'aq', cat: 'salt', color: [0.52, 0.76, 0.56], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Fe2+', an: 'Cl-' } });
  add({ id: 'FeCl3', formula: 'FeCl3', name: '氯化铁', state: 'aq', cat: 'salt', color: [0.86, 0.66, 0.24], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Fe3+', an: 'Cl-' } });
  add({ id: 'NaNO3', formula: 'NaNO3', name: '硝酸钠', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Na+', an: 'NO3-' } });
  add({ id: 'ZnSO4', formula: 'ZnSO4', name: '硫酸锌', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Zn2+', an: 'SO4^2-' } });
  add({ id: 'CuCl2', formula: 'CuCl2', name: '氯化铜', state: 'aq', cat: 'salt', color: [0.20, 0.55, 0.62], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Cu2+', an: 'Cl-' } });
  add({ id: 'AlCl3', formula: 'AlCl3', name: '氯化铝', state: 'aq', cat: 'salt', color: [0.90, 0.92, 0.95], tags: ['salt', 'soluble'], salt: true, ions: { cat: 'Al3+', an: 'Cl-' } });

  /* ---------- 有机物 ---------- */
  add({ id: 'CH4', formula: 'CH4', name: '甲烷', state: 'g', cat: 'organic', color: [0.55, 0.65, 0.70], tags: ['organic', 'gas', 'fuel'] });
  add({ id: 'C2H4', formula: 'C2H4', name: '乙烯', state: 'g', cat: 'organic', color: [0.60, 0.68, 0.72], tags: ['organic', 'gas'] });
  add({ id: 'C2H5OH', formula: 'C2H5OH', name: '乙醇', state: 'l', cat: 'organic', color: [0.75, 0.80, 0.85], tags: ['organic', 'liquid', 'fuel'] });
  add({ id: 'C6H12O6', formula: 'C6H12O6', name: '葡萄糖', state: 's', cat: 'organic', color: [0.92, 0.92, 0.90], tags: ['organic', 'solid'] });
  add({ id: 'CH3COOH', formula: 'CH3COOH', name: '醋酸', state: 'aq', cat: 'acid', color: [0.85, 0.88, 0.90], tags: ['acid', 'weak', 'organic'], acid: true, anion: 'CH3COO-' });

  CHEM.SPECIES = SPECIES;
  CHEM.getSpecies = function (id) { return SPECIES[id] || null; };
  CHEM.speciesList = function () { return Object.keys(SPECIES).map(k => SPECIES[k]); };
})(typeof window !== 'undefined' ? window : globalThis);
