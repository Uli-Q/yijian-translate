'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..', 'extension');
function walk(dir) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap(item => item.isDirectory() ? walk(path.join(dir, item.name)) : [path.join(dir, item.name)]); }
let failures = 0;
for (const file of walk(root).filter(f => f.endsWith('.js'))) { const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' }); if (result.status) { console.error(result.stderr); failures++; } }
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const references = [manifest.background.service_worker, manifest.action.default_popup, manifest.options_page, ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon), ...manifest.content_scripts.flatMap(s => s.js)];
for (const file of references) if (!fs.existsSync(path.join(root, file))) { console.error('Missing manifest asset: ' + file); failures++; }
for (const file of walk(root).filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    if (/^(https?:|data:)/.test(match[1])) continue;
    if (!fs.existsSync(path.resolve(path.dirname(file), match[1]))) { console.error('Broken reference: ' + match[1] + ' in ' + file); failures++; }
  }
  if (/<script(?![^>]*\bsrc=)[^>]*>\s*\S/i.test(html) || /\son\w+=/i.test(html)) { console.error('Inline script conflicts with extension CSP: ' + file); failures++; }
}
if (failures) process.exitCode = 1; else console.log('All JavaScript syntax, manifest assets, HTML references and CSP checks passed.');
