// SezarLabs-Core v1.0.0 — keep product copies byte-for-byte identical.
export const continuityVersion = 1;

const sezAcBase = 'https://jalilovi.github.io/SezAc/public/';
const topics = Object.freeze({ 'math.fractions': 'fractions' });
const quizooQuestions = Object.freeze({ 'demo-m2': 'math.fractions' });

export function quizooTopic(questionId) {
  return typeof questionId === 'string' && Object.hasOwn(quizooQuestions, questionId)
    ? quizooQuestions[questionId] : null;
}

export function sezAcLessonLink(topicId, locale) {
  if (typeof topicId !== 'string' || !Object.hasOwn(topics, topicId)) return null;
  const url = new URL(sezAcBase);
  url.searchParams.set('continuity', String(continuityVersion));
  if (locale === 'az' || locale === 'ka') url.searchParams.set('lang', locale);
  url.hash = '/lessons/' + topics[topicId];
  return url.href;
}

export function readSezAcContinuity(url) {
  if (url.searchParams.getAll('continuity').length !== 1 ||
    url.searchParams.get('continuity') !== String(continuityVersion) ||
    !Object.values(topics).some(lessonId => url.hash === '#/lessons/' + lessonId)) return null;

  const locales = url.searchParams.getAll('lang');
  const locale = locales.length === 1 && ['az', 'ka'].includes(locales[0]) ? locales[0] : null;
  return { version: continuityVersion, locale };
}
