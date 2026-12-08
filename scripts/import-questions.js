import { readFile } from 'node:fs/promises';

const languages = ['az', 'tr', 'ka', 'en'];
const text = (value, min, max) => typeof value === 'string' && value.trim().length >= min && value.length <= max;
const url = value => typeof value === 'string' && /^https:\/\/[^\s]+$/.test(value);
const count = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

function validQuestion(q) {
  return q && text(q.text, 1, 4000) && Array.isArray(q.options) && q.options.length === 4
    && q.options.every(option => text(option, 1, 1000)) && count(q.correct, 0, 3)
    && count(q.seconds, 5, 600) && text(q.explanation ?? '', 0, 2000)
    && (!q.image || (url(q.image) && q.image.length <= 2000));
}

function verify(row) {
  if (!row || !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(row.id ?? '')
    || !['math', 'georgian', 'english'].includes(row.subject)
    || !count(row.grade, 1, 12) || !text(row.topic, 1, 100)
    || !['easy', 'normal', 'hard'].includes(row.difficulty)
    || !['official', 'adapted', 'original', 'demo'].includes(row.kind)
    || row.verified !== true || !languages.includes(row.language) || !validQuestion(row.question)) {
    throw new Error(`Invalid or unchecked question: ${row?.id ?? '(missing ID)'}`);
  }
  if (['official', 'adapted'].includes(row.kind)
    && (!url(row.source_url) || !count(row.year, 1900, 2100) || !text(row.number, 1, 80))) {
    throw new Error(`Missing source, year, or question number: ${row.id}`);
  }
  if (row.kind === 'official' && (!url(row.answer_key_url) || !text(row.reuse_note, 1, 2000))) {
    throw new Error(`Missing checked answer-key URL or reuse note: ${row.id}`);
  }
  const translations = row.translations ?? {};
  if (typeof translations !== 'object' || Array.isArray(translations) || Object.entries(translations)
    .some(([lang, question]) => lang === row.language || !languages.includes(lang) || !validQuestion(question))) {
    throw new Error(`Invalid translation: ${row.id}`);
  }
  return { ...row, translations };
}

function sql(value) {
  if (value == null) return 'null';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return "'" + String(typeof value === 'object' ? JSON.stringify(value) : value).replaceAll("'", "''") + "'";
}

try {
  const input = JSON.parse(await readFile(process.argv[2], 'utf8'));
  if (!Array.isArray(input) || !input.length) throw new Error('Expected a nonempty JSON array.');
  const rows = input.map(verify);
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Duplicate question IDs.');
  const fields = ['id','subject','grade','topic','difficulty','kind','year','variant','number','source_url',
    'answer_key_url','reuse_note','verified','language','question','translations'];
  const values = rows.map(row => '(' + fields.map(field => sql(row[field])).join(', ') + ')').join(',\n');
  process.stdout.write(`begin;\nset local standard_conforming_strings = on;\ninsert into quiz_private.bank (${fields.join(', ')}) values\n${values};\ncommit;\n`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
