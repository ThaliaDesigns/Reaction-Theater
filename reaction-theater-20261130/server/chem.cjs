'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Reuse exactly the chemistry modules used by the browser and existing tests.
// The isolated context deliberately exposes neither Node require nor process.
function loadChemistry() {
  const context = vm.createContext({console});
  const files = ['elements', 'ions', 'formula', 'balance', 'species', 'geometry', 'reactions', 'rules', 'engine'];
  for (const name of files) {
    const file = path.join(__dirname, '../src/chem', name + '.js');
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, {filename: file});
  }
  return context.CHEM;
}

module.exports = {loadChemistry};
