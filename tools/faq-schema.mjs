// FAQPage data for search engines and AI answers, built from the questions a page already shows (no new wording).
// A question inside, or holding, an optional part (data-opt / data-opt-alt) is left out, because owners can switch it,
// and so is wording still waiting to be filled in ([square brackets]).
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', pound: '£', hellip: '…', middot: '·', rarr: '→' };
export const plain = h => h.replace(/<\/(p|li)>/gi, ' ').replace(/<[^>]+>/g, '')
  .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (a, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] ?? a))
  .replace(/\s+/g, ' ').trim();

function ranges(html) {
  const stack = [], details = [], optional = [];
  const re = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>\/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*\/?>/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[2]) {
      const i = stack.map(e => e.tag).lastIndexOf(m[2].toLowerCase());
      if (i < 0) continue;
      for (const e of stack.splice(i)) {
        const r = [e.at, re.lastIndex];
        if (e.tag === 'details') details.push(r);
        if (e.opt) optional.push(r);
      }
    } else if (m[3] && !VOID.has(m[3].toLowerCase())) {
      stack.push({ tag: m[3].toLowerCase(), at: m.index, opt: /\sdata-opt(-alt)?=/.test(m[4]) });
    }
  }
  return { details, optional };
}

export function faqSchema(html) {
  const { details, optional } = ranges(html);
  const seen = new Set(), items = [];
  for (const [a, z] of details.sort((x, y) => x[0] - y[0])) {
    if (optional.some(([s, e]) => s < z && a < e)) continue;
    const d = html.slice(a, z).match(/^<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*)<\/details>$/);
    if (!d) continue;
    const q = plain(d[1]), ans = plain(d[2]);
    if (!q.endsWith('?') || !ans || /\[[^\]]*\]/.test(q + ans) || seen.has(q)) continue;
    seen.add(q);
    items.push({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } });
  }
  return items.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items } : null;
}
