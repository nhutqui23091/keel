// Verification helper: opens the game in headless Chrome for 10s, prints console + page errors.
const puppeteer = require('puppeteer-core');
const url = process.argv[2] || 'http://localhost:8123/';
(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu'],
  });
  const page = await browser.newPage();
  const logs = [];
  page.on('console', m => logs.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', e => logs.push({ type: 'pageerror', text: e.message }));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  console.log('OPENED', url);
  await new Promise(r => setTimeout(r, 10000));
  const bad = logs.filter(l => l.type === 'error' || l.type === 'pageerror' || l.type === 'warning');
  console.log('TOTAL_LOGS', logs.length);
  console.log('ERRORS_AND_WARNINGS', bad.length);
  for (const l of bad) console.log(`[${l.type}] ${l.text}`);
  await browser.close();
  process.exit(bad.length ? 1 : 0);
})();