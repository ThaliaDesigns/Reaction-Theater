import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const ctx = { console };
vm.createContext(ctx);
const files = [
  'src/chem/elements.js',
  'src/chem/ions.js',
  'src/chem/formula.js',
  'src/chem/balance.js',
  'src/chem/species.js',
  'src/chem/geometry.js',
  'src/chem/reactions.js',
  'src/chem/rules.js',
  'src/chem/engine.js'
];
for (const f of files) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
}
const CHEM = ctx.CHEM;

let pass = 0, fail = 0;
function eq(name, actual, expected) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + '\n       got ' + a + '\n       exp ' + e); }
}
function ok(name, cond, info) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info ? '  ' + info : '')); }
}

console.log('\n[分子式解析]');
eq('H2O', CHEM.parseFormula('H2O').elements, { H: 2, O: 1 });
eq('Ca(OH)2', CHEM.parseFormula('Ca(OH)2').elements, { Ca: 1, O: 2, H: 2 });
eq('Fe2(SO4)3', CHEM.parseFormula('Fe2(SO4)3').elements, { Fe: 2, S: 3, O: 12 });
eq('CuSO4·5H2O', CHEM.parseFormula('CuSO4·5H2O').elements, { Cu: 1, S: 1, O: 9, H: 10 });
eq('NH4+ 电荷', CHEM.parseFormula('NH4+').charge, 1);
eq('SO4^2- 电荷', CHEM.parseFormula('SO4^2-').charge, -2);
eq('NH3·H2O', CHEM.parseFormula('NH3·H2O').elements, { N: 1, H: 5, O: 1 });

console.log('\n[离子成盐]');
eq('Na+ + SO4^2-', CHEM.combineIons('Na+', 'SO4^2-'), 'Na2SO4');
eq('Al3+ + SO4^2-', CHEM.combineIons('Al3+', 'SO4^2-'), 'Al2(SO4)3');
eq('Ca2+ + Cl-', CHEM.combineIons('Ca2+', 'Cl-'), 'CaCl2');
eq('NH4+ + Cl-', CHEM.combineIons('NH4+', 'Cl-'), 'NH4Cl');
eq('Cu2+ + OH-', CHEM.combineIons('Cu2+', 'OH-'), 'Cu(OH)2');
eq('Fe3+ + OH-', CHEM.combineIons('Fe3+', 'OH-'), 'Fe(OH)3');

console.log('\n[配平]');
eq('H2+O2', CHEM.balance(['H2', 'O2'], ['H2O']), [2, 1, 2]);
eq('CH4+O2', CHEM.balance(['CH4', 'O2'], ['CO2', 'H2O']), [1, 2, 1, 2]);
eq('Fe+O2', CHEM.balance(['Fe', 'O2'], ['Fe3O4']), [3, 2, 1]);
eq('C3H8+O2', CHEM.balance(['C3H8', 'O2'], ['CO2', 'H2O']), [1, 5, 3, 4]);
eq('Al+Fe2O3', CHEM.balance(['Al', 'Fe2O3'], ['Al2O3', 'Fe']), [2, 1, 1, 2]);
eq('CuSO4+NaOH', CHEM.balance(['CuSO4', 'NaOH'], ['Cu(OH)2', 'Na2SO4']), [1, 2, 1, 1]);
eq('KClO3', CHEM.balance(['KClO3'], ['KCl', 'O2']), [2, 2, 3]);
eq('Na+H2O', CHEM.balance(['Na', 'H2O'], ['NaOH', 'H2']), [2, 2, 2, 1]);
eq('Fe2O3+HCl', CHEM.balance(['Fe2O3', 'HCl'], ['FeCl3', 'H2O']), [1, 6, 2, 3]);
eq('C2H5OH+O2', CHEM.balance(['C2H5OH', 'O2'], ['CO2', 'H2O']), [1, 3, 2, 3]);
eq('NH3H2O+HCl', CHEM.balance(['NH3·H2O', 'HCl'], ['NH4Cl', 'H2O']), [1, 1, 1, 1]);

console.log('\n[精编反应]');
const r1 = CHEM.react(['H2', 'O2'], ['ignite']);
ok('氢气燃烧 ok', r1.ok, r1.reason);
ok('方程式含 2H2', r1.ok && r1.equationText.indexOf('2H2') === 0, r1.equationText);
const r1b = CHEM.react(['H2', 'O2'], ['room']);
ok('无点燃应失败', !r1b.ok && /点燃/.test(r1b.reason), r1b.reason);

const r2 = CHEM.react(['H2O2'], ['catalyst']);
ok('单一物质过氧化氢分解', r2.ok, r2.reason);

console.log('\n[规则引擎]');
const a = CHEM.react(['Zn', 'HCl'], ['room']);
ok('Zn+HCl ok', a.ok, a.reason);
ok('生成 ZnCl2', a.ok && /ZnCl2/.test(a.equationText), a.equationText);
ok('有气泡效果', a.ok && a.effects.bubbles > 0);

const b = CHEM.react(['Cu', 'HCl'], ['room']);
ok('Cu+HCl 不反应且有理由', !b.ok && /氢/.test(b.reason), b.reason);

const c = CHEM.react(['Fe', 'CuSO4'], ['room']);
ok('Fe+CuSO4 ok', c.ok, c.reason);
ok('生成 FeSO4', c.ok && /FeSO4/.test(c.equationText), c.equationText);

const d = CHEM.react(['NaCl', 'KNO3'], ['room']);
ok('NaCl+KNO3 不反应', !d.ok, d.reason);

const e = CHEM.react(['CaCO3', 'HCl'], ['room']);
ok('CaCO3+HCl ok', e.ok, e.reason);
ok('CO2 有 ↑', e.ok && /↑/.test(e.equationHTML), e.equationHTML);

const f = CHEM.react(['AgNO3', 'NaCl'], ['room']);
ok('AgCl 有 ↓', f.ok && /↓/.test(f.equationHTML), f.equationHTML);

const g = CHEM.react(['CO2', 'Ca(OH)2'], ['room']);
ok('CO2+石灰水 ok', g.ok, g.reason);

const h = CHEM.react(['Fe2O3', 'HCl'], ['room']);
ok('Fe2O3+HCl ok', h.ok, h.reason);
ok('生成 FeCl3', h.ok && /FeCl3/.test(h.equationText), h.equationText);

const i = CHEM.react(['CuO', 'H2SO4'], ['room']);
ok('CuO+H2SO4 ok', i.ok, i.reason);

const j = CHEM.react(['NaOH', 'HCl'], ['room']);
ok('中和 ok', j.ok, j.reason);

const k = CHEM.react(['CH4', 'O2'], ['ignite']);
ok('甲烷燃烧 ok', k.ok, k.reason);
ok('产物 CO2+H2O', k.ok && /CO2/.test(k.equationText) && /H2O/.test(k.equationText), k.equationText);

const l = CHEM.react(['CaCO3'], ['highTemp']);
ok('单一物质高温分解', l.ok, l.reason);
ok('生成 CaO+CO2', l.ok && /CaO/.test(l.equationText) && /CO2/.test(l.equationText), l.equationText);

const m = CHEM.react(['Na', 'H2O'], ['room']);
ok('钠水反应 ok', m.ok, m.reason);

const n = CHEM.react(['Fe', 'O2'], ['ignite']);
ok('铁燃烧 ok', n.ok, n.reason);
ok('生成 Fe3O4', n.ok && /Fe3O4/.test(n.equationText), n.equationText);

const o = CHEM.react(['NH3H2O', 'HCl'], ['room']);
ok('氨水+盐酸 ok', o.ok, o.reason);
ok('生成 NH4Cl', o.ok && /NH4Cl/.test(o.equationText), o.equationText);

console.log('\n[几何]');
const geo = CHEM.getGeometry('H2O');
eq('H2O 原子数', geo.atoms.length, 3);
const geo2 = CHEM.getGeometry('CuSO4');
ok('CuSO4 有几何', geo2 && geo2.atoms.length > 3, geo2 && geo2.atoms.length);

console.log('\n结果: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
