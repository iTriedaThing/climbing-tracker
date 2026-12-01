const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = ['model.js', 'app.js'].map(file => fs.readFileSync(path.join(root, file), 'utf8'));
const stateKey = 'climbLog.state.v2';
const november = { total: 2, maxPink: 1, grade10: 1, grade11: 0, countMode: 'sent' };
const day = '2026-12-01';
const entries = ['#22c55e', '#3b82f6', '#ec4899', '#ec4899'].map((color, i) => ({
  id: `climb-${i + 1}`, date: `${day}T20:00:00Z`, sessionDate: day, climbNumber: i + 1,
  wall: 6, grade: i === 1 ? '5.9' : '5.10-', color, result: 'sent',
  difficulty: 3, confidence: 4, notes: '', isProject: false
}));

function openApp(saved) {
  const { window } = new JSDOM(html, { url: 'https://example.test/climbing-tracker/', runScripts: 'outside-only' });
  const OriginalDate = window.Date;
  window.Date = class extends OriginalDate {
    constructor(...args) { super(...(args.length ? args : [2026, 11, 1, 12])); }
  };
  window.confirm = () => true;
  window.localStorage.setItem(stateKey, JSON.stringify(saved));
  for (const script of scripts) window.eval(script);
  return window;
}

const window = openApp({ version: 2, entries, goals: { '2026-11': november } });
const $ = id => window.document.getElementById(id);
const storedState = () => JSON.parse(window.localStorage.getItem(stateKey));
const selectMonth = month => {
  $('goalMonth').value = month;
  $('goalMonth').dispatchEvent(new window.Event('change'));
};

assert.equal($('goalMonth').value, '2026-12');
assert.equal($('goalTotal').value, '2');
assert.equal($('goal10').value, '1');
assert.equal($('goalExcludePink').checked, true);
assert.equal($('goalPink').disabled, true);
assert.match($('goalSavedStatus').textContent, /Suggested target/);
assert.equal(storedState().goals['2026-12'], undefined);

selectMonth('2026-11');
assert.equal($('goalExcludePink').checked, false);
assert.equal($('goalPink').disabled, false);
assert.equal($('goalPink').value, '1');
selectMonth('2026-12');

$('goalExcludePink').click();
assert.equal($('goalPink').disabled, false);
$('goalPink').value = '-1';
$('goalExcludePink').click();
assert.equal($('goalPink').disabled, true);
$('goalForm').querySelector('button[type=submit]').click();
assert.deepEqual(storedState().goals, {
  '2026-11': november,
  '2026-12': { ...november, excludePink: true }
});
assert.match($('goalSavedStatus').textContent, /Saved goal/);
assert.match($('monthProgress').textContent, /1 of 1 logged sessions meet this goal/);
assert.match($('monthProgress').textContent, /2\/2 non-pink sends/);
assert.match($('sessionGoal').textContent, /2 \/ 2 non-pink clean sends/);
assert.match($('sessionGoal').textContent, /Pink clean sends excluded · 2/);
assert.match($('sessionGoal').textContent, /1\/1 at 5\.10 or harder/);
assert.equal($('sessionSends').textContent, '4');
assert.deepEqual(storedState().entries, entries);

const reloaded = openApp(storedState());
assert.equal(reloaded.document.getElementById('goalExcludePink').checked, true);
assert.match(reloaded.document.getElementById('sessionGoal').textContent, /Session goal met/);
reloaded.close();
$('removeGoal').click();
assert.equal(storedState().goals['2026-12'], undefined);
assert.match($('sessionGoal').textContent, /No goal set/);
window.close();
console.log('Goals UI tests passed.');
