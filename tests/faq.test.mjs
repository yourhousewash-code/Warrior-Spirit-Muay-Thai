import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { faqSchema, plain } from '../tools/faq-schema.mjs';

const pages = readdirSync('.').filter(f => f.endsWith('.html'));
const blocks = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));

test('optional parts, blanks and non-questions stay out of the FAQ data', () => {
  const q = (s, a, attr = '') => `<details${attr}><summary>${s}</summary><p>${a}</p></details>`;
  const out = faqSchema(q('Kept?', 'Yes &amp; <a href="/x">here</a>.') + q('Own switch?', 'a', ' data-opt="x"') +
    `<div data-opt="x">${q('Inside a switched part?', 'b')}</div>` + q('Holds one?', '<span data-opt-alt="x">c</span>') +
    q('Blank?', '[to fill]') + q('Not a question', 'd'));
  assert.deepEqual(out.mainEntity.map(e => [e.name, e.acceptedAnswer.text]), [['Kept?', 'Yes & here.']]);
});

test('every FAQ entry is wording the page shows', () => {
  let withFaq = 0;
  for (const f of pages) {
    const html = readFileSync(f, 'utf8');
    const faq = blocks(html).filter(b => b['@type'] === 'FAQPage');
    assert.ok(faq.length <= 1, `${f}: more than one FAQPage`);
    if (!faq.length) continue;
    withFaq++;
    const body = plain(html.slice(html.indexOf('<body')));
    for (const e of faq[0].mainEntity) {
      assert.ok(body.includes(e.name), `${f}: question not on the page: ${e.name}`);
      assert.ok(body.includes(e.acceptedAnswer.text), `${f}: answer not on the page: ${e.name}`);
    }
  }
  assert.ok(withFaq > 0, 'no page has FAQ data');
});
