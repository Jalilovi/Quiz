import { rpc } from './api.js';
import { t, preferences, option, select, card, btn, title, escape, rich, provenance, empty } from './ui.js';

const pageSize = 100;

export function catalogState(teacher) {
  return { teacher, data: [], path: 'level', subject: '', year: '', variant: '', grade: '', topic: '', difficulty: 'mixed',
    contentLanguage: 'original', items: [], chosen: new Set(), page: 0, pages: 0, ready: false };
}

export async function loadCatalog(state) {
  state.data = await rpc('catalog');
  state.ready = true;
}

const unique = list => [...new Set(list)].sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true }));
const strings = list => unique(list.map(String));

export function catalogMatches(s) {
  if (!s.subject) return [];
  return s.data.filter(row => row.subject === s.subject && (s.path === 'years'
    ? (s.year && String(row.year) === s.year && ['official', 'adapted'].includes(row.kind) && (!s.variant || (row.variant ?? 'none') === s.variant))
    : (s.grade && String(row.grade) === s.grade && (!s.topic || row.topic === s.topic)
      && (s.difficulty === 'mixed' || row.difficulty === s.difficulty))));
}

export async function filterCatalog(s, name, value) {
  s[name] = value;
  if (name === 'path') s.subject = '';
  if (name === 'path' || name === 'subject') {
    s.year = s.grade = s.topic = s.variant = '';
    s.difficulty = 'mixed';
  }
  if (name === 'grade') s.topic = '';
  if (name === 'year') s.variant = '';
  if (name !== 'page') s.page = 0;
  const matches = catalogMatches(s);
  s.pages = Math.ceil(matches.length / pageSize);
  const ids = matches.slice(s.page * pageSize, (s.page + 1) * pageSize).map(row => row.id);
  const items = ids.length ? await rpc('bank_items', { ids, lang: s.contentLanguage, teacher: s.teacher }) : [];
  s.items = items;
  s.chosen = new Set(items.map(item => item.source.id));
}

export function renderCatalog(s) {
  const heading = title(s.teacher ? 'library' : 'practice');
  if (!s.ready) return heading + card(s.failed ? btn('retry','retry') : empty('loading'));
  const subject = s.data.filter(row => row.subject === s.subject);
  const years = subject.filter(row => ['official', 'adapted'].includes(row.kind));
  const variants = unique(years.filter(row => String(row.year) === s.year).map(row => row.variant || 'none'));
  const topics = unique(subject.filter(row => String(row.grade) === s.grade).map(row => row.topic));
  const filter = (label, name, values, first = 'select') =>
    select(label, name, [...(first ? [option('', t(first), s[name])] : []),
      ...values.map(([value, display, disabled]) => option(value, display, s[name], disabled))], 'data-filter');
  const pairs = keys => keys.map(key => [key, t(key)]);
  const items = s.items.map(q => `<label class="catalog-item"><input type="checkbox" data-pick="${escape(q.source.id)}"
    ${s.chosen.has(q.source.id) ? 'checked' : ''}><div>${rich(q.text)}${provenance(q)}</div></label>`).join('');
  return heading + card(`
    <div class="segmented" role="group">
      ${btn('levelPath', 'catalog-level', s.path === 'level' ? 'selected' : '', `aria-pressed="${s.path === 'level'}"`)}
      ${btn('yearPath', 'catalog-years', s.path === 'years' ? 'selected' : '', `aria-pressed="${s.path === 'years'}"`)}
    </div><div class="form-grid">
      ${filter('subject', 'subject', pairs(['math','georgian','english']))}
      ${s.path === 'years' && s.subject ? filter('year', 'year', unique(['2024', '2025', '2026', ...strings(years.map(row => row.year))])
        .map(year => { const ready = years.some(row => String(row.year) === year); return [year, year + (ready ? '' : ' · ' + t('unavailable')), !ready]; })) : ''}
      ${variants.some(v => v !== 'none') && s.path === 'years' ? filter('variant', 'variant', variants.map(v => [v, v === 'none' ? t('blank') : v]), 'all') : ''}
      ${s.path === 'level' && s.subject ? filter('grade', 'grade', strings(subject.map(row => row.grade)).map(g => [g,g])) : ''}
      ${s.path === 'level' && s.grade ? filter('topic', 'topic', pairs(topics), 'all') + filter('difficulty', 'difficulty', pairs(['mixed','easy','normal','hard']), null) : ''}
      ${filter('language', 'contentLanguage', [['original', t('originalLanguage')], [preferences.language, t(preferences.language)]], null)}
    </div>
    ${items || empty('empty')}
    ${s.items.length ? btn('continue', 'catalog-continue', 'primary', s.chosen.size ? '' : 'disabled') : ''}
    ${s.pages > 1 ? `<div class="actions">
      ${btn('previous', 'catalog-prev', '', s.page === 0 ? 'disabled' : '')}
      <span>${s.page + 1} / ${s.pages}</span>
      ${btn('next', 'catalog-next', '', s.page === s.pages - 1 ? 'disabled' : '')}
    </div>` : ''}
  `);
}
