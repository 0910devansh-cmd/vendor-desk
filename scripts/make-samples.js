// Writes the sample documents of all prepared vendors to samples/, to try the upload by hand.
const fs = require('node:fs'), path = require('node:path'), D = require('../core/documents'), out = path.join(__dirname, '..', 'samples');
for (const p of D.packs(new Date())) { const dir = path.join(out, p.id); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'form.json'), JSON.stringify(p.sub, null, 2) + '\n'); for (const f of p.docs) if (!f.scan) fs.writeFileSync(path.join(dir, f.name), D.pdf(f.ops)); if (p.reply) { fs.mkdirSync(path.join(dir, 'reply'), { recursive: true }); for (const f of p.reply.docs) fs.writeFileSync(path.join(dir, 'reply', f.name), D.pdf(f.ops)); } }
console.log('samples/ is ready');
