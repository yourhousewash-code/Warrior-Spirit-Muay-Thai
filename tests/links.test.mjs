// Run with: npm test. Site checklist (A-186) guard: every link, picture and icon on the built public pages points at
// something that exists, and no page says "illustration" (A-187). Checks the files in the repo, which are what goes live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
// host-only rules (the bare address to www) carry a `has` condition and match every path, so they don't count
const routed = [...(vercel.rewrites || []), ...(vercel.redirects || [])].filter(r => !r.has).map(r => r.source);
const PRIVATE = new Set(['coach.html', 'account.html', 'book.html']); // built by scripts in the browser
const pages = readdirSync('.').filter(f => f.endsWith('.html'));
const read = f => readFileSync(f, 'utf8');
const noScripts = h => h.replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<template\b[\s\S]*?<\/template>/g, '');
const ids = Object.fromEntries(pages.map(f => [f, new Set([...read(f).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))]));
const decode = s => s.replace(/&amp;/g, '&');

function pageFor(path) {
  if (path === '/' || path === '') return 'index.html';
  const p = path.replace(/^\//, '');
  if (pages.includes(p)) return p;
  if (pages.includes(p + '.html')) return p + '.html';
  return null;
}
// a vercel.json source such as "/team/:id" matches "/team/jay"
const isRouted = path => routed.some(src => new RegExp('^' + src.replace(/:[\w]+\*?/g, '[^/]+').replace(/\(.*\)/g, '.*') + '$').test(path));

test('every internal link on a public page goes to a page, file or route that exists, and every #anchor is there', () => {
  const problems = [];
  for (const f of pages.filter(p => !PRIVATE.has(p))) {
    for (const [, raw] of noScripts(read(f)).matchAll(/\shref="([^"]+)"/g)) {
      let href = decode(raw).replace(/^https:\/\/www\.warriorspiritmuaythai\.co\.uk/, '');
      if (/^(https?:|mailto:|tel:|sms:|javascript:)/.test(href)) continue;
      if (href.startsWith('#')) { if (href.length > 1 && !ids[f].has(href.slice(1))) problems.push(`${f}: ${href}`); continue; }
      const [pathQ, anchor] = href.split('#');
      const path = ('/' + pathQ.split('?')[0]).replace(/^\/+/, '/');
      const target = pageFor(path);
      if (target) { if (anchor && !ids[target].has(anchor)) problems.push(`${f}: ${href} (no #${anchor} there)`); continue; }
      if (existsSync(path.slice(1)) || path.startsWith('/api/') || isRouted(path)) continue;
      problems.push(`${f}: ${href}`);
    }
  }
  assert.deepEqual(problems, []);
});

test('every picture and icon a public page loads is in the repo', () => {
  const missing = [];
  for (const f of pages.filter(p => !PRIVATE.has(p))) {
    const h = noScripts(read(f));
    const srcs = [...h.matchAll(/<(?:img|source)\b[^>]*\s(?:src|srcset)="([^"]+)"/g)].flatMap(m => m[1].split(',').map(s => s.trim().split(' ')[0]));
    const icons = [...h.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*href="([^"]+)"/g)].map(m => m[1]);
    for (const s of [...srcs, ...icons]) if (!/^(https?:|data:)/.test(s) && !existsSync(s.replace(/^\//, ''))) missing.push(`${f}: ${s}`);
  }
  assert.deepEqual(missing, []);
});

test('the favicon set is in the site root and linked on every page (A-208)', () => {
  for (const file of ['favicon.ico', 'favicon-96x96.png', 'apple-touch-icon.png', 'manifest.webmanifest']) assert.ok(existsSync(file), file);
  for (const f of pages) {
    const head = read(f).split('</head>')[0];
    for (const want of ['href="/favicon.ico"', 'href="/favicon-96x96.png"', 'href="/apple-touch-icon.png"', 'rel="manifest"']) assert.ok(head.includes(want), `${f} lacks ${want}`);
  }
});

test('no public page says "illustration" (A-187)', () => {
  const found = pages.filter(f => /illustrat/i.test(noScripts(read(f)).replace(/<[^>]+>/g, ' ')) || /alt="[^"]*illustrat/i.test(read(f)));
  assert.deepEqual(found, []);
});
