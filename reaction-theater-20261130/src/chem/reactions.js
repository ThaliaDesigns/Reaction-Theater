/* 精编反应库：带现象、视觉效果与教学注解 */
(function (G) {
  'use strict';
  const CHEM = (G.CHEM = G.CHEM || {});

  function R(o) {
    o.conditions = o.conditions || ['room'];
    o.phenomena = o.phenomena || [];
    o.effects = Object.assign({
      liquid: 0.62, solution: null, bubbles: 0, precipitate: null,
      flame: null, smoke: 0, glow: 0, heat: 0, dissolve: 0, steam: 0,
      sparks: 0, deposit: null, electric: false
    }, o.effects || {});
    return o;
  }

  const CURATED = [
    R({
      id: 'h2_o2', name: '氢气在氧气中燃烧',
      reactants: ['H2', 'O2'], products: ['H2O'], conditions: ['ignite'],
      phenomena: ['发出淡蓝色火焰', '放出大量热', '干冷烧杯内壁出现水雾'],
      effects: { liquid: 0.28, flame: { color: [0.60, 0.78, 1.0], intensity: 0.75 }, heat: 0.9, glow: 0.55 },
      note: '化合反应。氢气燃烧只生成水，是最清洁的燃料之一。'
    }),
    R({
      id: 'ch4_o2', name: '甲烷燃烧',
      reactants: ['CH4', 'O2'], products: ['CO2', 'H2O'], conditions: ['ignite'],
      phenomena: ['发出明亮的淡蓝色火焰', '放出大量热', '干冷烧杯内壁出现水雾', '澄清石灰水变浑浊'],
      effects: { liquid: 0.28, flame: { color: [0.55, 0.75, 1.0], intensity: 0.85 }, heat: 0.85, glow: 0.5, smoke: 0.08 },
      note: '甲烷完全燃烧生成二氧化碳和水。氧气不足时会产生一氧化碳，属于不完全燃烧。'
    }),
    R({
      id: 'c_o2', name: '碳在氧气中燃烧',
      reactants: ['C', 'O2'], products: ['CO2'], conditions: ['ignite'],
      phenomena: ['发出白光', '放出热量', '生成能使澄清石灰水变浑浊的气体'],
      effects: { liquid: 0.28, glow: 0.85, heat: 0.7, smoke: 0.35, flame: { color: [1.0, 0.72, 0.35], intensity: 0.5 } },
      note: '碳完全燃烧生成 CO₂；氧气不足时生成 CO，有毒。'
    }),
    R({
      id: 's_o2', name: '硫在氧气中燃烧',
      reactants: ['S', 'O2'], products: ['SO2'], conditions: ['ignite'],
      phenomena: ['发出明亮的蓝紫色火焰', '放出热量', '生成有刺激性气味的气体'],
      effects: { liquid: 0.28, flame: { color: [0.62, 0.45, 1.0], intensity: 0.8 }, glow: 0.5, smoke: 0.45 },
      note: '硫在空气中燃烧呈淡蓝色火焰，在纯氧中更明亮，呈蓝紫色。'
    }),
    R({
      id: 'fe_o2', name: '铁在氧气中燃烧',
      reactants: ['Fe', 'O2'], products: ['Fe3O4'], conditions: ['ignite'],
      phenomena: ['剧烈燃烧，火星四射', '放出大量热', '生成黑色固体'],
      effects: { liquid: 0.28, glow: 1.0, heat: 0.95, sparks: 1.0, flame: { color: [1.0, 0.65, 0.25], intensity: 0.6 } },
      note: '集气瓶底要预先放少量水或细沙，防止高温熔融物炸裂瓶底。'
    }),
    R({
      id: 'mg_o2', name: '镁在空气中燃烧',
      reactants: ['Mg', 'O2'], products: ['MgO'], conditions: ['ignite'],
      phenomena: ['发出耀眼的白光', '放出大量热', '生成白色固体'],
      effects: { liquid: 0.28, glow: 1.0, heat: 0.9, flame: { color: [1.0, 0.98, 0.92], intensity: 1.0 } },
      note: '镁燃烧发出耀眼白光，常用于照明弹和烟花。'
    }),
    R({
      id: 'p_o2', name: '红磷在氧气中燃烧',
      reactants: ['P', 'O2'], products: ['P2O5'], conditions: ['ignite'],
      phenomena: ['产生大量白烟', '放出热量'],
      effects: { liquid: 0.28, smoke: 1.0, glow: 0.6, heat: 0.6, flame: { color: [1.0, 0.85, 0.4], intensity: 0.45 } },
      note: '白烟是五氧化二磷固体小颗粒。该反应常用于测定空气中氧气的含量。'
    }),
    R({
      id: 'zn_hcl', name: '锌与稀盐酸反应',
      reactants: ['Zn', 'HCl'], products: ['ZnCl2', 'H2'], conditions: ['room'],
      phenomena: ['锌粒表面产生大量气泡', '锌粒逐渐溶解', '放热'],
      effects: { liquid: 0.68, bubbles: 0.75, dissolve: 0.6, heat: 0.3 },
      note: '置换反应。锌的活动性排在氢之前，能置换出酸中的氢。'
    }),
    R({
      id: 'fe_hcl', name: '铁与稀盐酸反应',
      reactants: ['Fe', 'HCl'], products: ['FeCl2', 'H2'], conditions: ['room'],
      phenomena: ['铁表面产生气泡', '溶液逐渐变为浅绿色', '铁逐渐溶解'],
      effects: { liquid: 0.68, bubbles: 0.55, dissolve: 0.5, solution: [[0.80, 0.88, 0.90], [0.50, 0.74, 0.54]], heat: 0.2 },
      note: '铁与稀盐酸反应生成亚铁盐（Fe²⁺），溶液呈浅绿色。'
    }),
    R({
      id: 'fe_cuso4', name: '铁与硫酸铜溶液反应',
      reactants: ['Fe', 'CuSO4'], products: ['FeSO4', 'Cu'], conditions: ['room'],
      phenomena: ['铁表面覆盖一层红色物质', '蓝色溶液逐渐变为浅绿色'],
      effects: { liquid: 0.68, solution: [[0.16, 0.42, 0.85], [0.48, 0.72, 0.52]], deposit: { color: [0.80, 0.35, 0.18], amount: 0.7 }, dissolve: 0.35 },
      note: '置换反应。铁的活动性比铜强，把铜从硫酸铜溶液中置换出来。'
    }),
    R({
      id: 'naoh_hcl', name: '氢氧化钠与盐酸中和',
      reactants: ['NaOH', 'HCl'], products: ['NaCl', 'H2O'], conditions: ['room'],
      phenomena: ['无明显现象', '放出热量', '需借助指示剂或 pH 传感器判断'],
      effects: { liquid: 0.68, heat: 0.65 },
      note: '中和反应。H⁺ + OH⁻ → H₂O，恰好完全反应时溶液呈中性。'
    }),
    R({
      id: 'caco3_hcl', name: '碳酸钙与稀盐酸反应',
      reactants: ['CaCO3', 'HCl'], products: ['CaCl2', 'H2O', 'CO2'], conditions: ['room'],
      phenomena: ['固体逐渐溶解', '产生大量气泡', '生成能使澄清石灰水变浑浊的气体'],
      effects: { liquid: 0.68, bubbles: 0.95, dissolve: 0.85, heat: 0.15 },
      note: '复分解反应。碳酸盐与酸反应生成二氧化碳，这是检验碳酸盐的常用方法。'
    }),
    R({
      id: 'agno3_nacl', name: '硝酸银与氯化钠反应',
      reactants: ['AgNO3', 'NaCl'], products: ['AgCl', 'NaNO3'], conditions: ['room'],
      phenomena: ['产生白色沉淀', '沉淀不溶于稀硝酸'],
      effects: { liquid: 0.68, precipitate: { color: [0.96, 0.96, 0.94], amount: 0.8 } },
      note: '复分解反应。Ag⁺ 与 Cl⁻ 结合生成难溶的 AgCl，可用于检验氯离子。'
    }),
    R({
      id: 'bacl2_na2so4', name: '氯化钡与硫酸钠反应',
      reactants: ['BaCl2', 'Na2SO4'], products: ['BaSO4', 'NaCl'], conditions: ['room'],
      phenomena: ['产生白色沉淀', '沉淀不溶于稀硝酸'],
      effects: { liquid: 0.68, precipitate: { color: [0.97, 0.97, 0.95], amount: 0.85 } },
      note: '复分解反应。Ba²⁺ 与 SO₄²⁻ 生成难溶的 BaSO₄，可用于检验硫酸根。'
    }),
    R({
      id: 'cuso4_naoh', name: '硫酸铜与氢氧化钠反应',
      reactants: ['CuSO4', 'NaOH'], products: ['Cu(OH)2', 'Na2SO4'], conditions: ['room'],
      phenomena: ['产生蓝色絮状沉淀', '溶液蓝色逐渐变浅'],
      effects: { liquid: 0.68, precipitate: { color: [0.20, 0.50, 0.92], amount: 0.9 }, solution: [[0.16, 0.42, 0.85], [0.35, 0.55, 0.75]] },
      note: '复分解反应。Cu²⁺ 与 OH⁻ 生成难溶的蓝色 Cu(OH)₂ 沉淀。'
    }),
    R({
      id: 'caco3_heat', name: '高温煅烧碳酸钙',
      reactants: ['CaCO3'], products: ['CaO', 'CO2'], conditions: ['highTemp'],
      phenomena: ['固体逐渐分解', '生成白色固体', '生成能使澄清石灰水变浑浊的气体'],
      effects: { liquid: 0.55, glow: 0.8, heat: 1.0, smoke: 0.35 },
      note: '分解反应。工业上煅烧石灰石制生石灰，是传统建材工业的基础反应。'
    }),
    R({
      id: 'cuoh2_heat', name: '加热氢氧化铜',
      reactants: ['Cu(OH)2'], products: ['CuO', 'H2O'], conditions: ['heat'],
      phenomena: ['蓝色固体逐渐变为黑色', '试管口出现水珠'],
      effects: { liquid: 0.55, heat: 0.8, steam: 0.8, glow: 0.3 },
      note: '分解反应。不溶性碱受热易分解，生成金属氧化物和水。'
    }),
    R({
      id: 'h2o2_catalyst', name: '过氧化氢在二氧化锰催化下分解',
      reactants: ['H2O2'], products: ['H2O', 'O2'], conditions: ['catalyst'],
      phenomena: ['产生大量气泡', '带火星的木条复燃', '二氧化锰的质量和化学性质不变'],
      effects: { liquid: 0.68, bubbles: 1.0, heat: 0.15 },
      note: '分解反应。MnO₂ 是催化剂，只改变反应速率，不改变反应结果。'
    }),
    R({
      id: 'kclo3_catalyst', name: '氯酸钾受热分解',
      reactants: ['KClO3'], products: ['KCl', 'O2'], conditions: ['catalyst', 'heat'],
      phenomena: ['产生气泡', '带火星的木条复燃', '固体逐渐减少'],
      effects: { liquid: 0.55, bubbles: 0.8, heat: 0.9, glow: 0.45 },
      note: '实验室制取氧气的经典方法之一，MnO₂ 作催化剂。'
    }),
    R({
      id: 'water_electrolysis', name: '电解水',
      reactants: ['H2O'], products: ['H2', 'O2'], conditions: ['electric'],
      phenomena: ['两极均有气泡产生', '正极产生氧气，负极产生氢气', '氢气与氧气的体积比约为 2 : 1'],
      effects: { liquid: 0.72, bubbles: 0.9, electric: true, glow: 0.3 },
      note: '分解反应。证明水由氢、氧两种元素组成，V(H₂) : V(O₂) = 2 : 1。'
    }),
    R({
      id: 'thermite', name: '铝热反应',
      reactants: ['Al', 'Fe2O3'], products: ['Al2O3', 'Fe'], conditions: ['highTemp'],
      phenomena: ['剧烈反应，放出大量热', '发出耀眼白光', '生成铁水和氧化铝'],
      effects: { liquid: 0.4, glow: 1.0, heat: 1.0, sparks: 1.0, smoke: 0.5 },
      note: '置换反应。铝的还原性强，可把铁从氧化铁中还原出来，常用于焊接钢轨。'
    }),
    R({
      id: 'co2_caoh2', name: '二氧化碳通入澄清石灰水',
      reactants: ['CO2', 'Ca(OH)2'], products: ['CaCO3', 'H2O'], conditions: ['room'],
      phenomena: ['澄清石灰水变浑浊', '产生白色沉淀'],
      effects: { liquid: 0.68, precipitate: { color: [0.95, 0.95, 0.93], amount: 0.75 } },
      note: '复分解反应。该反应常用于检验二氧化碳气体。'
    }),
    R({
      id: 'cao_h2o', name: '氧化钙与水反应',
      reactants: ['CaO', 'H2O'], products: ['Ca(OH)2'], conditions: ['room'],
      phenomena: ['放出大量热', '块状固体变成粉末', '可能产生白雾'],
      effects: { liquid: 0.55, heat: 1.0, steam: 0.9, glow: 0.4 },
      note: '化合反应。生石灰与水反应生成熟石灰，放出大量热，可用于食品干燥剂。'
    }),
    R({
      id: 'fe2o3_hcl', name: '氧化铁与稀盐酸反应',
      reactants: ['Fe2O3', 'HCl'], products: ['FeCl3', 'H2O'], conditions: ['room'],
      phenomena: ['红棕色固体逐渐溶解', '溶液变为黄色'],
      effects: { liquid: 0.68, solution: [[0.85, 0.88, 0.90], [0.88, 0.68, 0.24]], dissolve: 0.8 },
      note: '复分解反应。铁锈（主要成分 Fe₂O₃）可用稀盐酸除去。'
    }),
    R({
      id: 'cuo_h2so4', name: '氧化铜与稀硫酸反应',
      reactants: ['CuO', 'H2SO4'], products: ['CuSO4', 'H2O'], conditions: ['room'],
      phenomena: ['黑色固体逐渐溶解', '溶液变为蓝色'],
      effects: { liquid: 0.68, solution: [[0.85, 0.88, 0.90], [0.16, 0.42, 0.85]], dissolve: 0.8 },
      note: '复分解反应。金属氧化物与酸反应生成盐和水。'
    }),
    R({
      id: 'na_h2o', name: '钠与水反应',
      reactants: ['Na', 'H2O'], products: ['NaOH', 'H2'], conditions: ['room'],
      phenomena: ['钠浮在水面上', '熔成小球，四处游动', '发出嘶嘶响声', '溶液变红（滴入酚酞）'],
      effects: { liquid: 0.68, bubbles: 1.0, heat: 1.0, flame: { color: [1.0, 0.62, 0.25], intensity: 0.55 }, glow: 0.5 },
      note: '钠的化学性质非常活泼，与水剧烈反应生成氢氧化钠和氢气。'
    }),
    R({
      id: 'ethanol_o2', name: '乙醇燃烧',
      reactants: ['C2H5OH', 'O2'], products: ['CO2', 'H2O'], conditions: ['ignite'],
      phenomena: ['发出淡蓝色火焰', '放出大量热', '干冷烧杯内壁出现水雾'],
      effects: { liquid: 0.28, flame: { color: [0.58, 0.76, 1.0], intensity: 0.7 }, heat: 0.8, glow: 0.45 },
      note: '乙醇完全燃烧生成二氧化碳和水，属于氧化反应。'
    }),
    R({
      id: 'na2co3_hcl', name: '碳酸钠与稀盐酸反应',
      reactants: ['Na2CO3', 'HCl'], products: ['NaCl', 'H2O', 'CO2'], conditions: ['room'],
      phenomena: ['产生大量气泡', '生成能使澄清石灰水变浑浊的气体'],
      effects: { liquid: 0.68, bubbles: 0.9, dissolve: 0.6 },
      note: '复分解反应。碳酸钠与酸反应生成二氧化碳，可用于鉴别碳酸盐。'
    }),
    R({
      id: 'naoh_co2', name: '二氧化碳与氢氧化钠反应',
      reactants: ['CO2', 'NaOH'], products: ['Na2CO3', 'H2O'], conditions: ['room'],
      phenomena: ['无明显现象', '溶液碱性减弱', '可用于吸收二氧化碳'],
      effects: { liquid: 0.68, heat: 0.2 },
      note: '非金属氧化物与碱反应生成盐和水。该反应无明显现象，需借助压强变化或指示剂判断。'
    })
  ];

  CHEM.CURATED = CURATED;
  CHEM.findCurated = function (ids) {
    const key = ids.slice().sort().join('+');
    return CURATED.find(r => r.reactants.slice().sort().join('+') === key) || null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
