'use strict';
// Explicit, billable evaluation against public fixtures; never reads browser credentials.
const fs = require('node:fs');
const path = require('node:path');
const { translate } = require('../extension/shared/api.js');
const { VERSION } = require('../extension/shared/core.js');
const cases = require('../tests/quality-cases.json');
async function main() {
  if (!process.argv.includes('--confirm-billable')) throw new Error('This runs 40 billable requests. Supply --confirm-billable to run.');
  const apiKey = process.env.YIJIAN_API_KEY;
  const model = process.env.YIJIAN_MODEL || 'deepseek-v4-pro';
  const endpoint = process.env.YIJIAN_ENDPOINT || 'https://api.deepseek.com';
  if (!apiKey) throw new Error('Set YIJIAN_API_KEY for this process. The key is never written to reports.');
  const report = { model, endpoint, promptVersion: VERSION, startedAt: new Date().toISOString(), cases: [] };
  // Bounded concurrency keeps latency practical without retrying failed paid requests.
  let index = 0;
  async function worker() {
    while (index < cases.length) {
      const item = cases[index++], started = Date.now();
      try {
        const result = await translate({ endpoint, model, apiKey }, { selectedText: item.selectedText, contextBefore: item.contextBefore, contextAfter: item.contextAfter });
        report.cases.push({ ...item, result, elapsedMs: Date.now() - started, review: null });
        console.log(item.id + ': received');
      } catch (error) {
        report.cases.push({ ...item, error: { code: error.code || 'ERROR', message: error.message }, elapsedMs: Date.now() - started, review: null });
        console.log(item.id + ': ' + (error.code || 'ERROR'));
      }
    }
  }
  await Promise.all([worker(), worker()]);
  report.cases.sort((a,b) => cases.findIndex(x => x.id===a.id) - cases.findIndex(x => x.id===b.id));
  report.finishedAt = new Date().toISOString();
  report.summary = { received: report.cases.filter(x=>x.result).length, errors: report.cases.filter(x=>x.error).length, qualityReviewed: false };
  const directory = path.resolve(__dirname, '../artifacts'); fs.mkdirSync(directory, {recursive:true});
  fs.writeFileSync(path.join(directory, 'quality-results.json'), JSON.stringify(report,null,2));
  console.log(JSON.stringify(report.summary));
}
main().catch(error => { console.error(error.message); process.exitCode=1; });
