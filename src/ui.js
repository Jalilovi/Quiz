import katex from 'katex';
import 'katex/dist/katex.min.css';
import { avatars } from './config.js';
import { languages, translate } from './i18n.js';

export const preferences = {
  language: Object.hasOwn(languages, localStorage.getItem('quiz-language')) ? localStorage.getItem('quiz-language') : 'az',
  theme: ['dark', 'light'].includes(localStorage.getItem('quiz-theme')) ? localStorage.getItem('quiz-theme') : null,
};
const deviceTheme = matchMedia('(prefers-color-scheme: dark)');
export const theme = () => preferences.theme ?? (deviceTheme.matches ? 'dark' : 'light');
export const t = key => translate(preferences.language, key);
export const letters = ['A', 'B', 'C', 'D'];
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export function applyPreferences() {
  document.documentElement.dataset.theme = theme();
  document.documentElement.lang = preferences.language;
}
deviceTheme.addEventListener('change', applyPreferences);

export function rich(value) {
  return String(value ?? '').split(/(\$[^$\n]+\$)/g).map((part, index) => index % 2
    ? katex.renderToString(part.slice(1, -1), { throwOnError: false, trust: false, maxExpand: 100, maxSize: 10 })
    : escape(part)).join('');
}

export function https(value) {
  try {
    return new URL(value).protocol === 'https:' ? escape(value) : '';
  } catch {
    return '';
  }
}

export function btn(label, action, classes = '', extra = '') {
  return `<button type="button" class="${classes}" data-action="${action}" ${extra}>${escape(t(label))}</button>`;
}
export const link = (label, to, classes = '') => `<a class="${classes}" href="#/${to}">${escape(t(label))}</a>`;
export const empty = (key = 'noItems') => `<p class="muted">${t(key)}</p>`;
export const title = key => `<h1>${t(key)}</h1>`;
export const icon = name => `<span class="avatar" role="img" aria-label="${escape(t(name))}">${avatars[name] ?? ''}</span>`;

export function field(label, name, value = '', attrs = '') {
  return `<label>${t(label)}<input name="${name}" value="${escape(value)}" ${attrs}></label>`;
}
export function area(label, name, value, attrs = '') {
  return `<label>${t(label)}<textarea name="${name}" ${attrs}>${escape(value)}</textarea></label>`;
}
export function option(value, name, selected, disabled = false) {
  return `<option value="${escape(value)}" ${value === selected ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${escape(name)}</option>`;
}
export const select = (label, name, items, attrs = '') => `<label>${t(label)}<select name="${name}" ${attrs}>${items.join('')}</select></label>`;
export const submit = label => `<button class="primary" type="submit">${t(label)}</button>`;
export const card = (content, classes = '') => `<section class="card ${classes}">${content}</section>`;

export function avatarField(selected = 'compass') {
  return `<fieldset><legend>${t('avatar')}</legend><div class="avatars">${Object.keys(avatars).map(name =>
    `<label class="avatar-option"><input type="radio" name="avatar" value="${name}" ${name === selected ? 'checked' : ''}>${icon(name)}</label>`).join('')}</div></fieldset>`;
}

export function provenance(q) {
  const s = q?.source;
  if (!s?.kind) return '';
  const url = https(s.url);
  const details = [s.year, s.variant, s.number ? '#' + s.number : ''].filter(Boolean).map(escape).join(' · ');
  const language = s.language && s.language !== s.originalLanguage
    ? ` · ${t('translation')} (${escape(t(s.language))}) · ${t('originalLanguage')}: ${escape(t(s.originalLanguage))}`
    : '';
  return `<div class="source">${t(s.kind)}${details ? ' · ' + details : ''}${language}
    ${url ? ` · <a href="${url}" rel="noopener noreferrer" target="_blank">${t('source')}</a>` : ''}</div>`;
}

export function prompt(q) {
  const image = https(q?.image);
  return `${provenance(q)}<div class="prompt">${rich(q?.text)}</div>
    ${image ? `<img class="question-image" src="${image}" alt="${t('question')}" referrerpolicy="no-referrer">` : ''}`;
}

export function choices(q, selected, action, locked) {
  return `<div class="choices">${q.options.map((item, index) =>
    `<button type="button" class="choice ${index === selected ? 'selected' : ''}" aria-pressed="${index === selected}"
      data-action="${action}" data-id="${index}" ${locked ? 'disabled' : ''}><strong>${letters[index]}</strong><span>${rich(item)}</span></button>`).join('')}</div>`;
}

export function review(items) {
  return items.map(({ question, correct, choice, explanation }, index) => card(
    `<small>${t('question')} ${index + 1}</small>${prompt(question)}
    <p>${t('answer')} · ${choice == null ? t('blank') : rich(question.options[choice])}</p>
    <p>${t('correct')} · ${rich(question.options[correct])}</p>
    ${explanation ? `<details><summary>${t('explanation')}</summary><div class="detail">${rich(explanation)}</div></details>` : ''}`
  )).join('');
}
