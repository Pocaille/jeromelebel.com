#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SITEMAP_PATH = path.join(ROOT, 'dist', 'sitemap.xml');
const HOST = 'jeromelebel.com';
const KEY = 'e4b8c7d2f9a14e6b8c3d0f2a7e9b5c1d';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

function main() {
  if (!fs.existsSync(SITEMAP_PATH)) {
    throw new Error('dist/sitemap.xml introuvable. Lance d’abord npm run build.');
  }
  const xml = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  urls.push(`https://${HOST}/llms.txt`, `https://${HOST}/llms-full.txt`);

  const payload = JSON.stringify({
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList: urls,
  });

  // Use macOS /usr/bin/curl so native Apple system root CAs are respected
  const out = execFileSync(
    '/usr/bin/curl',
    [
      '-sS',
      '-w',
      '\nHTTP_STATUS:%{http_code}',
      '-X',
      'POST',
      '-H',
      'Content-Type: application/json; charset=utf-8',
      '--data-binary',
      payload,
      'https://api.indexnow.org/indexnow',
    ],
    { encoding: 'utf8' }
  );

  const match = out.match(/HTTP_STATUS:(\d+)\s*$/);
  const status = match ? Number(match[1]) : 0;
  const body = out.replace(/\n?HTTP_STATUS:\d+\s*$/, '').trim();
  console.log(`IndexNow status: ${status} (${urls.length} URLs submitted)`);
  if (body) console.log(body);
  if (status < 200 || status >= 300) {
    process.exit(1);
  }
}

main();
