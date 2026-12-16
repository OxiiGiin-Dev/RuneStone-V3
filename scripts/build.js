// Writes dist/index.html: one self-contained file with the engine and content inlined.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const content = { tiers: JSON.parse(read('content/tiers.json')), skills: JSON.parse(read('content/skills.json')) };
const json = JSON.stringify(content).replace(/</g, '\\u003c');
const script = `${read('src/engine.js')}\nconst Engine = createEngine(${json});`;
const page = read('src/index.html');
if (!page.includes('/*ENGINE*/')) throw new Error('src/index.html has no /*ENGINE*/ marker');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), page.replace('/*ENGINE*/', () => script));
console.log('Built dist/index.html');
