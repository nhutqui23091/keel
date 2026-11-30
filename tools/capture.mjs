import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const base = 'http://localhost:8123/';
const outDir = 'screenshots';
mkdirSync(outDir, { recursive: true });

const shots = [
  { shot: '1', file: '01-cover.jpg', type: 'jpeg', width: 1280, height: 720 },
  { shot: '2', file: '02-weight-view.jpg', type: 'jpeg', width: 1280, height: 720 },
  { shot: '3', file: '03-capsized.jpg', type: 'jpeg', width: 1280, height: 720 },
  { shot: '4', file: '04-title.jpg', type: 'jpeg', width: 1280, height: 720 },
];

const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
for (const s of shots) {
  const page = await browser.newPage();
  await page.setViewport({ width: s.width, height: s.height });
  await page.goto(`${base}?shot=${s.shot}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__shotReady === true, { timeout: 20000 });
  await new Promise(r => setTimeout(r, 800));
  await page.screenshot({ path: join(outDir, s.file), type: s.type, quality: 90 });
  console.log('saved', s.file);
  await page.close();
}
await browser.close();
process.exit(0);
