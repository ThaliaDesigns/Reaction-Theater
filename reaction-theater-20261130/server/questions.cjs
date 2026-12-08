'use strict';

// Recipes stay on the server. Public room state only includes the four
// descriptive fields until the round has ended.
const QUESTIONS = [
  {id:'water-fire', title:'点燃氢气', tag:'燃烧', prompt:'让氢气在氧气中燃烧，生成水。选择反应物，并打开必要的反应条件。', reactants:['H2','O2'], conditions:['room','ignite']},
  {id:'hydrogen-metal', title:'金属制氢', tag:'置换', prompt:'在常温下，让锌与稀盐酸反应，制取氢气。本题不需要额外加热或点燃。', reactants:['Zn','HCl'], conditions:['room']},
  {id:'silver-cloud', title:'白色沉淀', tag:'沉淀', prompt:'在常温下，混合硝酸银与氯化钠溶液，得到氯化银白色沉淀。', reactants:['AgNO3','NaCl'], conditions:['room']},
  {id:'copper-displacement', title:'置换出铜', tag:'置换', prompt:'在常温下，让铁与硫酸铜溶液反应，置换出铜。选择两种反应物。', reactants:['Fe','CuSO4'], conditions:['room']},
  {id:'neutral-salt', title:'酸碱中和', tag:'中和', prompt:'在常温下，让盐酸与氢氧化钠发生中和反应，生成氯化钠和水。', reactants:['HCl','NaOH'], conditions:['room']},
  {id:'carbonate-gas', title:'石灰石的气泡', tag:'制气', prompt:'在常温下，用碳酸钙与稀盐酸反应制取二氧化碳。', reactants:['CaCO3','HCl'], conditions:['room']},
  {id:'oxygen-catalyst', title:'催化制氧', tag:'分解', prompt:'让过氧化氢在催化剂作用下分解，制取氧气。只选择过氧化氢作为反应物，并打开催化剂条件。', reactants:['H2O2'], conditions:['room','catalyst']},
  {id:'blue-precipitate', title:'蓝色絮状沉淀', tag:'沉淀', prompt:'在常温下，将硫酸铜与氢氧化钠溶液混合，生成氢氧化铜蓝色沉淀。', reactants:['CuSO4','NaOH'], conditions:['room']},
  {id:'lime-water', title:'石灰水变浑浊', tag:'检验', prompt:'在常温下，让二氧化碳与氢氧化钙反应，观察澄清石灰水变浑浊。', reactants:['CO2','Ca(OH)2'], conditions:['room']},
  {id:'water-electric', title:'电解水', tag:'分解', prompt:'以水作为唯一反应物，通过通电分解，生成氢气和氧气。', reactants:['H2O'], conditions:['room','electric']},
  {id:'limestone-heat', title:'煅烧石灰石', tag:'分解', prompt:'以碳酸钙作为唯一反应物，在高温下分解为氧化钙和二氧化碳。', reactants:['CaCO3'], conditions:['room','highTemp']},
  {id:'quicklime-water', title:'生石灰遇水', tag:'化合', prompt:'在常温下，让氧化钙与水反应，生成氢氧化钙，不需要额外加热。', reactants:['CaO','H2O'], conditions:['room']}
].map(question => Object.freeze({...question, reactants:Object.freeze(question.reactants), conditions:Object.freeze(question.conditions)}));

module.exports = {QUESTIONS:Object.freeze(QUESTIONS)};
