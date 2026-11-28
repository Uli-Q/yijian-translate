/* global YijianCore, YijianReader, YijianPage */
'use strict';
const samples = [
  { match: 'ship', kind: 'word', translation: '发布、交付', explanation: '这里指发布这项功能，而不是“船”或“运输”。', alternatives: [] },
  { match: 'We plan to ship this feature next week.', kind: 'passage', translation: '我们计划下周发布这项功能。', explanation: '', alternatives: [] },
  { match: 'This feature works out of the box.', kind: 'passage', translation: '这个功能开箱即用，无需额外配置。', explanation: 'out of the box 在这里表示无需额外设置就能使用。', alternatives: [] },
  { match: 'out of the box', kind: 'phrase', translation: '开箱即用，无需额外配置', explanation: '这里指功能已经可以直接使用，不需要另外安装或配置。', alternatives: [] },
  { match: 'You don’t need to install any additional dependencies.', kind: 'passage', translation: '你不需要安装任何额外的依赖项。', explanation: '', alternatives: [] },
  { match: 'This feature works out of the box. You don’t need to install any additional dependencies.', kind: 'passage', translation: '这个功能开箱即用，你不需要安装任何额外的依赖项。', explanation: '', alternatives: [] },
  { match: 'You should not enable this option unless you trust the source.', kind: 'passage', translation: '除非你信任该来源，否则不应启用此选项。', explanation: '注意 unless 引出的条件，以及 should not 表达的否定建议。', alternatives: [] },
  { match: 'Small details make a big difference.', kind: 'passage', translation: '小细节也能带来大不同。', explanation: '', alternatives: [] },
  { match: 'A good tool gets out of the way, so you can focus on what matters.', kind: 'passage', translation: '好的工具不会碍事，让你能专注于真正重要的事情。', explanation: 'gets out of the way 在这里表示不干扰使用者。', alternatives: [] }
];
let theme = 'system';
async function example(input, engine) {
  await new Promise(resolve => setTimeout(resolve, 650));
  const sample = samples.find(x => x.match === YijianCore.normalize(input.selectedText));
  if (!sample) throw new YijianCore.AppError('DEMO', '此页只有部分预设示例，不会联网。试试 ship 或第一句完整英文。');
  if (engine === 'basic' && sample.match === 'ship') return { ...sample, translation: '船舶', explanation: '' };
  return sample;
}
const reader = new YijianReader.Reader({
  demo: true,
  state: async () => ({ enabled: true, paused: false, configured: true, theme, endpoint: 'demo', model: '预设示例' }),
  basic: input => example(input, 'basic'),
  ai: input => example(input, 'ai'),
  cancel: () => {}, openSettings: () => { location.href = '../ui/options.html'; }
});
document.getElementById('theme-button').addEventListener('click', () => { theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; YijianPage.theme(theme); reader.state.theme = theme; reader.card.setTheme(theme); document.getElementById('theme-button').setAttribute('aria-label', theme === 'dark' ? '切换浅色外观' : '切换深色外观'); });
function selectSample(word) {
  const first = document.querySelector('.demo-copy p'); const range = document.createRange();
  const target = word ? document.querySelector('.word-cue') : first;
  target.scrollIntoView({ block: 'center' }); range.selectNodeContents(target);
  const selection = document.getSelection(); selection.removeAllRanges(); selection.addRange(range); reader.schedule();
}
document.getElementById('try-word').addEventListener('click', () => selectSample(true));
document.getElementById('try-sentence').addEventListener('click', () => selectSample(false));
