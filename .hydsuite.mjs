import { chromium } from 'playwright';
const b = await chromium.launch();
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fail++; };

async function run({ rate, delay, text, width = 1440 }) {
  const p = await b.newPage({ viewport: { width, height: 900 } });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await p.route('**/_next/static/**', async r => { await new Promise(x => setTimeout(x, delay)); await r.continue(); });
  await p.goto('http://localhost:4100', { waitUntil: 'commit' });
  await p.locator('[role="combobox"]').waitFor({ state: 'attached', timeout: 30000 });
  await p.evaluate(() => document.querySelector('[role="combobox"]').focus());
  if (text) await p.keyboard.type(text, { delay: 5 });
  const pre = await p.evaluate(() => !!document.querySelector('[role="listbox"]'));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await p.waitForTimeout(Math.max(delay, 1000) + 4000);
  const r = await p.evaluate(() => ({
    v: document.querySelector('[role="combobox"]').value,
    o: [...document.querySelectorAll('[role="option"]')].map(x => x.innerText.replace(/\s+/g, ' ').trim()),
    focused: document.activeElement === document.querySelector('[role="combobox"]'),
  }));
  await p.close();
  return { ...r, hydratedEarly: pre };
}

console.log('=== typed before hydration ===');
for (const [rate, delay, w] of [[6, 3000, 1440], [20, 3000, 390], [4, 1500, 1440], [10, 5000, 390]]) {
  const r = await run({ rate, delay, text: 'parasite', width: w });
  ok(!r.hydratedEarly, `${rate}x/${delay}ms/${w}px — window was genuinely pre-hydration`);
  ok(r.v === 'parasite', `${rate}x/${delay}ms/${w}px — text kept (${JSON.stringify(r.v)})`);
  ok(r.o.some(x => /PARASITE/.test(x)), `${rate}x/${delay}ms/${w}px — results shown for it`);
  ok(r.focused, `${rate}x/${delay}ms/${w}px — focus stayed in the input`);
}

console.log('\n=== partial word, and the empty case ===');
let r = await run({ rate: 6, delay: 3000, text: 'olot' });
ok(r.v === 'olot' && r.o.some(x => /ÒLÒTŪRÉ/.test(x)), 'a part-typed title is kept and matched');
r = await run({ rate: 6, delay: 3000, text: 'p' });
ok(r.v === 'p' && r.o.length > 0 && !r.o.some(x => /Can.t find it/.test(x)), 'one character: kept, matches, no add row');
r = await run({ rate: 6, delay: 3000, text: '' });
ok(r.v === '' && r.o.length === 0, 'nothing typed: list stays shut, no spurious open');

await b.close();
console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED');
process.exit(fail ? 1 : 0);
