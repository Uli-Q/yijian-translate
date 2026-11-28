'use strict';
// Small, dependency-free ZIP writer. The extension contains no credentials or build dependencies.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const check = spawnSync(process.execPath, [path.join(__dirname, 'check.cjs')], { stdio: 'inherit' });
if (check.status !== 0) process.exit(check.status || 1);
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'extension');
const output = path.join(root, 'artifacts');
fs.mkdirSync(output, { recursive: true });
function walk(dir) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]); }
function crc32(buffer) { let crc = 0xffffffff; for (const byte of buffer) { crc ^= byte; for (let i = 0; i < 8; i++) crc = crc >>> 1 ^ (0xedb88320 & -(crc & 1)); } return (crc ^ 0xffffffff) >>> 0; }
const entries = walk(source).map(file => ({ name: 'yijian/' + path.relative(source, file).replaceAll('\\', '/'), data: fs.readFileSync(file) }));
entries.push({ name: '安装说明.md', data: fs.readFileSync(path.join(root, 'README.md')) });
for (const file of ['docs/DESIGN.md', 'docs/COST_CONTROL.md', 'docs/LOCAL_TRANSLATION.md', 'docs/VALIDATION.md', 'tests/quality-cases.json', 'docs/QUALITY_REPORT.md']) entries.push({ name: file, data: fs.readFileSync(path.join(root, file)) });
for (const file of ['quality-results.json', 'v2-validation.json', 'v2-basic-probe.json', 'v2-edge-browser-results.json', 'v3-validation.json', 'v3-model-probe.json', 'v3-edge-browser-results.json']) {
  if (fs.existsSync(path.join(output, file))) entries.push({ name: 'artifacts/' + file, data: fs.readFileSync(path.join(output, file)) });
}
let offset = 0; const chunks = [], central = [];
for (const entry of entries) {
  const name = Buffer.from(entry.name), crc = crc32(entry.data);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x800, 6); local.writeUInt16LE(33, 12); local.writeUInt32LE(crc, 14); local.writeUInt32LE(entry.data.length, 18); local.writeUInt32LE(entry.data.length, 22); local.writeUInt16LE(name.length, 26);
  chunks.push(local, name, entry.data);
  const header = Buffer.alloc(46); header.writeUInt32LE(0x02014b50); header.writeUInt16LE(20, 4); header.writeUInt16LE(20, 6); header.writeUInt16LE(0x800, 8); header.writeUInt16LE(33, 14); header.writeUInt32LE(crc, 16); header.writeUInt32LE(entry.data.length, 20); header.writeUInt32LE(entry.data.length, 24); header.writeUInt16LE(name.length, 28); header.writeUInt32LE(offset, 42); central.push(header, name);
  offset += local.length + name.length + entry.data.length;
}
const directory = Buffer.concat(central); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
const version = JSON.parse(fs.readFileSync(path.join(source, 'manifest.json'), 'utf8')).version;
const destination = path.join(output, 'yijian-' + version + '.zip'); fs.writeFileSync(destination, Buffer.concat([...chunks, directory, end]));
console.log('Packaged: ' + destination);
