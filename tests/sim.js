/* Gemeinsame Helfer für Tests: Engine mit allen Szenarien laden und Partien simulieren */
const path = require('path');
const fs = require('fs');
function loadEngine() {
  delete require.cache[require.resolve('../engine.js')];
  const E = require('../engine.js');
  const dir = path.join(__dirname, '..', 'scenarios');
  JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')).forEach(f => { const p = path.join(dir, f); delete require.cache[require.resolve(p)]; E.register(require(p)); });
  return E;
}
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
module.exports = { loadEngine, rng };
