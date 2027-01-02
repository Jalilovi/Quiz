// SezarLabs-Core v1.1.1 — wire version remains 1; product copies are intentionally deployed revisions.
export const continuityVersion = 1;

const sezAcBase = 'https://sezac.sezarlabs.com/public/';
const legacySezAcBase = 'https://jalilovi.github.io/SezAc/public/';
const sezAcArrivals = Object.freeze([sezAcBase, legacySezAcBase]);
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

// The caller must derive phase/outcome from finalized authoritative results,
// and topicId from an explicitly reviewed question mapping, not player input.
// This helper is not an authorization check or a correctness oracle.
export function quizooReviewLessonLink(review, locale) {
  if (!review || typeof review !== 'object' || Array.isArray(review) ||
    !Object.hasOwn(review, 'phase') || !Object.hasOwn(review, 'outcome') ||
    !Object.hasOwn(review, 'questionId') ||
    review.phase !== 'closed' || review.outcome !== 'wrong' ||
    typeof review.questionId !== 'string' || review.questionId.trim() === '') return null;
  const knownTopic = quizooTopic(review.questionId);
  const topicId = Object.hasOwn(review, 'topicId') ? review.topicId : knownTopic;
  if (knownTopic !== null && topicId !== knownTopic) return null;
  return sezAcLessonLink(topicId, locale);
}

export function readSezAcContinuity(input) {
  let url;
  try {
    if (typeof input !== 'string' && !(input instanceof URL)) return null;
    url = new URL(input);
  } catch {
    return null;
  }

  // A marker on a different origin/path cannot opt into this contract.
  if (url.username || url.password ||
    !sezAcArrivals.includes(url.origin + url.pathname) ||
    [...url.searchParams.keys()].some(key => key !== 'continuity' && key !== 'lang') ||
    url.searchParams.getAll('continuity').length !== 1 ||
    url.searchParams.get('continuity') !== String(continuityVersion) ||
    !Object.values(topics).some(lessonId => url.hash === '#/lessons/' + lessonId)) return null;

  const locales = url.searchParams.getAll('lang');
  // Preserve the established preference fallback for unsupported locale values;
  // never return any locale except az or ka. Duplicate fields are ambiguous.
  if (locales.length > 1) return null;
  const locale = locales.length === 1 && ['az', 'ka'].includes(locales[0]) ? locales[0] : null;
  return { version: continuityVersion, locale };
}
