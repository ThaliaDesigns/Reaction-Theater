/* 常见离子 */
(function (G) {
  'use strict';
  const CHEM = (G.CHEM = G.CHEM || {});
  const IONS = {
    'H+':    { formula: 'H',    charge: 1,  name: '氢离子' },
    'Na+':   { formula: 'Na',   charge: 1,  name: '钠离子' },
    'K+':    { formula: 'K',    charge: 1,  name: '钾离子' },
    'Ag+':   { formula: 'Ag',   charge: 1,  name: '银离子' },
    'NH4+':  { formula: 'NH4',  charge: 1,  name: '铵根', poly: true },
    'Mg2+':  { formula: 'Mg',   charge: 2,  name: '镁离子' },
    'Ca2+':  { formula: 'Ca',   charge: 2,  name: '钙离子' },
    'Ba2+':  { formula: 'Ba',   charge: 2,  name: '钡离子' },
    'Cu2+':  { formula: 'Cu',   charge: 2,  name: '铜离子' },
    'Zn2+':  { formula: 'Zn',   charge: 2,  name: '锌离子' },
    'Fe2+':  { formula: 'Fe',   charge: 2,  name: '亚铁离子' },
    'Fe3+':  { formula: 'Fe',   charge: 3,  name: '铁离子' },
    'Al3+':  { formula: 'Al',   charge: 3,  name: '铝离子' },

    'Cl-':   { formula: 'Cl',   charge: -1, name: '氯离子' },
    'OH-':   { formula: 'OH',   charge: -1, name: '氢氧根', poly: true },
    'NO3-':  { formula: 'NO3',  charge: -1, name: '硝酸根', poly: true },
    'HCO3-': { formula: 'HCO3', charge: -1, name: '碳酸氢根', poly: true },
    'MnO4-': { formula: 'MnO4', charge: -1, name: '高锰酸根', poly: true },
    'ClO3-': { formula: 'ClO3', charge: -1, name: '氯酸根', poly: true },
    'SO4^2-':{ formula: 'SO4',  charge: -2, name: '硫酸根', poly: true },
    'CO3^2-':{ formula: 'CO3',  charge: -2, name: '碳酸根', poly: true },
    'SO3^2-':{ formula: 'SO3',  charge: -2, name: '亚硫酸根', poly: true },
    'PO4^3-':{ formula: 'PO4',  charge: -3, name: '磷酸根', poly: true },
    'CH3COO-':{ formula: 'CH3COO', charge: -1, name: '醋酸根', poly: true }
  };
  CHEM.IONS = IONS;
})(typeof window !== 'undefined' ? window : globalThis);
