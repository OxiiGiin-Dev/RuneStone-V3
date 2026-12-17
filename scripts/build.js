// Writes dist/index.html: one self-contained file with the styles, engine, content and interface inlined.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const content = { tiers: JSON.parse(read('content/tiers.json')), skills: JSON.parse(read('content/skills.json')), gathering: JSON.parse(read('content/gathering.json')), locations: JSON.parse(read('content/locations.json')), forestry: JSON.parse(read('content/forestry.json')), methods: JSON.parse(read('content/methods.json')), talents: JSON.parse(read('content/talents.json')) };
const json = JSON.stringify(content).replace(/</g, '\\u003c');
const script = `${read('src/engine.js')}\nconst Engine = createEngine(${json});`;
const parts = { '/*STYLES*/': read('src/styles.css'), '/*ENGINE*/': script, '/*UI*/': `${read('src/icons.js')}\n${read('src/ui.js')}` };
let page = read('src/index.html');
for (const [marker, code] of Object.entries(parts)) {
  if (!page.includes(marker)) throw new Error(`src/index.html has no ${marker} marker`);
  page = page.replace(marker, () => code);
}
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), page);
console.log('Built dist/index.html');
