import { quizooTopic, sezAcLessonLink } from './core/v1/continuity.js';
import { area, btn, card, choices, empty, escape, field, icon, letters, link, option, prompt, provenance,
  preferences, review, rich, select, submit, t, title, avatarField } from './ui.js';
import { emailOtpEnabled } from './config.js';

const googleIcon = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.2 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.23 5.48-4.75 7.18l7.73 6C44.42 38.04 46.98 31.87 46.98 24.55z"/>
  <path fill="#FBBC05" d="M10.53 28.59A14.41 14.41 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
</svg>`;

export function home(account, productName) {
  return `<section class="home-hero">
    <div class="hero-orbit" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="hero-content"><h1>${escape(productName)}</h1><p>${t('heroHint')}</p>
      ${link(account ? 'panel' : 'login', account ? 'panel' : 'login', 'button hero-account')}</div>
  </section>
  <div class="home-grid">
    ${card(`<div class="action-icon"><div class="illustration door" aria-hidden="true"></div></div><h2>${t('join')}</h2>
      <form data-form="pin">${field('enterPin', 'pin', '', 'inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required autocomplete="off" placeholder="000000" class="pin-input"')}
      ${submit('continue')}</form>`, 'home-card join-card')}
    ${card(`<div class="action-icon"><div class="illustration host-icon" aria-hidden="true"></div></div><h2>${t('openRoom')}</h2>
      <p>${t('hostHint')}</p>${link('openRoom','create-room','button secondary')}`, 'home-card')}
    ${card(`<div class="action-icon"><div class="illustration pencil" aria-hidden="true"></div></div><h2>${t('practice')}</h2>
      <p>${t('practiceHint')}</p>${link('practice','practice','button secondary')}`, 'home-card')}
  </div>`;
}

export function login(mode, email = '') {
  if (mode === 'otp-verify') return card(title('verifyCode') + `<p>${t('codeEmailHint')} <strong>${escape(email)}</strong></p>
    <form data-form="otp-verify">
      ${field('emailCode','code','','inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required')}
      ${submit('verifyCode')}
    </form><div class="auth-actions">${btn('resendCode','resend-code','text-button')}${btn('changeEmail','show-otp','text-button')}</div>`, 'narrow auth-card');
  const signup = mode === 'signup';
  const signIn = mode === 'login';
  const heading = { login: 'login', signup: 'signup', recovery: 'forgotPassword', resend: 'resendEmail', 'otp-send':'codeLogin' }[mode];
  return card(title(heading) + `
    ${signIn || signup ? `<button type="button" class="google-button" data-action="google">${googleIcon}${t('google')}</button>` : ''}
    ${emailOtpEnabled && (signIn || signup) ? `<div class="auth-actions code-entry">${btn('codeLogin','show-otp','secondary')}</div>` : ''}
    <form data-form="${mode}">
      ${field('email','email',email,'type="email" required autocomplete="email"')}
      ${signIn || signup ? field('password','password','',signup ? 'type="password" minlength="8" required autocomplete="new-password" placeholder="' + t('signupHint') + '"' : 'type="password" required autocomplete="current-password"') : ''}
      ${submit(signIn || signup ? heading : mode === 'otp-send' ? 'sendCode' : 'sendEmail')}
    </form><div class="auth-actions">
      ${signIn ? btn('signup','show-signup','text-button') + btn('forgotPassword','show-recovery','text-button') + btn('resendEmail','show-resend','text-button')
        : btn('login','show-login','text-button')}
    </div>`, 'narrow auth-card');
}

export function resetPassword() {
  return card(title('newPassword') + `<form data-form="new-password">
    ${field('newPassword','password','','type="password" minlength="8" required autocomplete="new-password"')}
    ${submit('save')}
  </form>`, 'narrow auth-card');
}

export function createRoom(data) {
  const saved = data.quizzes.length ? `<form data-form="room-saved">
    ${select('chooseQuiz','quiz',data.quizzes.map(q=>option(q.id,q.title)))}
    ${submit('openRoom')}
  </form>` : empty('noQuizzes');
  return title('openRoom') + `<div class="host-grid">
    ${card(`<h2>${t('quizzes')}</h2>${saved}${btn('newQuiz','new-quiz','secondary')}`, 'menu-card')}
    ${card(`<h2>${t('demoRoom')}</h2><p>${t('demoRoomHint')}</p>
      <form data-form="room-demo">${field('title','title',t('demoRoom'),'maxlength="100" required')}${submit('openDemo')}</form>`)}
  </div>`;
}

export function profile(info = {}, isGuest = false) {
  return card(title(isGuest ? 'guest' : 'profile') + `<form data-form="${isGuest ? 'guest' : 'profile'}">
    ${field('name','name',info.name,'required maxlength="60" autocomplete="nickname"')}
    ${avatarField(info.avatar)}
    ${submit(isGuest ? 'join' : 'save')}</form>`, 'narrow');
}

export function learnerPanel(me) {
  return card(title('teacherApply') + (me.application ? `<p class="pill">${t(me.application)}</p>` : '') + `
    <form data-form="apply">
      ${field('fullName','name','','required maxlength="100"')}
      ${field('school','school','','required maxlength="150"')}
      ${field('schoolEmail','email','','type="email" maxlength="254"')}
      ${submit('save')}
    </form>`, 'narrow') + link('profile','profile','button') + btn('logout','logout');
}

export function teacherPanel(data) {
  return title('quizzes') + card(`<div class="actions">${btn('newQuiz','new-quiz','primary')}${link('openRoom','create-room','button secondary')}</div>
    ${data.quizzes.length ? `<ul class="entries">${data.quizzes.map(q => `<li><strong>${escape(q.title)}</strong>
      <div class="actions">${btn('edit','edit-quiz','',`data-id="${q.id}"`)}
      ${btn('openRoom','open-room','secondary',`data-id="${q.id}"`)}</div></li>`).join('')}</ul>` : empty()}`) +
    `<h2>${t('rooms')}</h2>` + card(data.rooms.length ? `<ul class="entries">${data.rooms.map(room =>
      `<li><div><strong>${escape(room.title)}</strong><div class="source">PIN ${room.pin} · ${t({ lobby:'participants', question:'question', finished:'results', closed:'closed' }[room.phase])}</div></div>
      ${link('open','host/' + room.id,'button')}</li>`).join('')}</ul>` : empty()) +
    link('profile','profile','button') + btn('logout','logout');
}

export function adminPanel(data) {
  return title('adminPanel') + `<div class="actions panel-actions">${link('openRoom','create-room','button primary')}${link('quizzes','host-tools','button secondary')}</div><div class="stats">${card(`<strong>${data.rooms}</strong><span>${t('activeRooms')}</span>`)}
    ${card(`<strong>${data.online}</strong><span>${t('online')}</span>`)}</div>` +
    `<h2>${t('applications')}</h2>` + card(data.applications.length ? `<ul class="entries">${data.applications.map(a => `
      <li><div><strong>${escape(a.name)}</strong><div>${escape(a.school)}</div>
      ${a.email ? `<small>${escape(a.email)}</small>` : ''}<p class="pill">${t(a.status)}</p></div>
      <div class="actions">${a.status === 'pending' ? [
        ['approve','approved'],['reject','rejected'],
      ].map(([label, status]) => btn(label,'moderate','',`data-id="${a.user_id}" data-status="${status}"`)).join('')
        : a.status === 'approved' ? btn('revoke','moderate','',`data-id="${a.user_id}" data-status="revoked"`) : ''}</div></li>`).join('')}</ul>` : empty()) +
    btn('logout','logout');
}

export function editor(quiz, preview) {
  return title(quiz.id ? 'edit' : 'newQuiz') + `<form data-form="editor">
    ${card(field('title','title',quiz.title,'required maxlength="100"') + `<div class="actions">
      ${btn('library','editor-library')}${btn('add','editor-add')}${btn(preview ? 'edit' : 'preview','editor-preview')}
      ${preview ? '' : submit('save')}</div>`)}
    ${quiz.questions.map((q,i) => card(`<div class="split"><h2>${t('question')} ${i+1}</h2>
      <div class="actions">${[
        ['up',i === 0],['down',i === quiz.questions.length-1],['remove',false],
      ].map(([action, disabled]) => btn(action,'editor-' + action,'',`data-id="${i}" ${disabled ? 'disabled' : ''}`)).join('')}</div></div>
      ${preview ? prompt(q) + choices(q,q.correct,'ignore',true) + (q.explanation ? `<p>${rich(q.explanation)}</p>` : '') : `
        <div data-question="${i}">${provenance(q)}
        ${area('question','text',q.text,'required maxlength="4000"')}
        ${letters.map((l,j) => area(l,'option-' + j,q.options[j],'required maxlength="1000" rows="1"')).join('')}
        <div class="form-grid">${select('correct','correct',letters.map((l,j) => option(String(j),l,String(q.correct))))}
          ${field('seconds','seconds',q.seconds,'required type="number" min="5" max="600"')}</div>
        ${field('image','image',q.image ?? '', 'type="url" pattern="https://.+" maxlength="2000"')}
        ${area('explanation','explanation',q.explanation ?? '','maxlength="2000"')}</div>`}
    `)).join('')}</form>`;
}

export function practiceView(run) {
  if (run.position >= run.items.length) {
    const score = run.review.filter(row => row.correct === row.choice).length;
    const missed = run.review.filter(row => row.correct !== row.choice);
    const topic = missed.map(row => quizooTopic(row.question.source?.id)).find(Boolean);
    const lesson = sezAcLessonLink(topic, preferences.language);
    const lessonLink = lesson ? `<a class="button secondary" href="${escape(lesson)}" referrerpolicy="no-referrer">${t('sezAcLesson')}</a>` : '';
    return title('results') + card(`<div class="score">${score} / ${run.items.length}</div>`) +
      review(missed) + `<div class="actions">${btn('practice','practice-reset','primary')}${lessonLink}</div>`;
  }
  const q = run.items[run.position];
  const answer = run.review[run.position];
  return title('practice') + card(`<small>${t('question')} ${run.position + 1} / ${run.items.length}</small>
    ${prompt(q)}${choices(q,answer?.choice,'practice-answer',Boolean(answer))}
    ${answer ? `<p>${answer.choice === answer.correct ? t('correct') : t('wrong')} · ${rich(q.options[answer.correct])}</p>
    ${answer.explanation ? `<details><summary>${t('explanation')}</summary><div class="detail">${rich(answer.explanation)}</div></details>` : ''}
    ${btn(run.position + 1 === run.items.length ? 'finish' : 'next','practice-next','primary')}` : ''}
  `, 'quiz-card');
}

export function roomClock(room, offset) {
  const now = Date.now() + offset;
  const start = Math.ceil((Date.parse(room.starts) - now) / 1000);
  const end = Math.max(0, Math.ceil((Date.parse(room.ends) - now) / 1000));
  return { count: start > 0 ? Math.min(3, start) : end, countdown: start > 0, expired: end <= 0 };
}

export function studentRoom(room, clock) {
  if (room.phase === 'lobby') return card(`<div class="illustration hourglass" aria-hidden="true"></div>
    <div class="identity">${icon(room.avatar)} <strong>${escape(room.name)}</strong></div><h1>${t('lobby')}</h1>`, 'lobby');
  if (room.phase === 'closed') return card(title('closed'));
  if (room.phase === 'finished') return title('results') + card(`<p>${t('score')}</p><div class="score">${room.score} / ${room.total}</div>`) + review(room.review);
  if (!room.question || clock.countdown) return card(`<div class="countdown" aria-label="${t('time')}">${clock.count || '…'}</div>`, 'lobby');
  return card(`<div class="split quiz-timer"><strong>${t('question')} ${room.position} / ${room.total}</strong>
    <div class="timer" aria-label="${t('time')}">${clock.count}</div></div>
    ${prompt(room.question)}
    ${choices(room.question,room.choice,'answer',room.choice != null || clock.expired)}
    ${room.choice != null ? `<p class="feedback" role="status">${t('answered')}</p>` : clock.expired ? `<p role="status">${t('expired')}</p>` : ''}`, 'quiz-card');
}

export function hostRoom(room, clock) {
  const active = ['lobby','question'].includes(room.phase);
  const finished = room.phase === 'finished';
  const report = finished ? card(`<h2>${t('topWrong')}</h2>${room.report.map(item =>
    `<details data-report="${item.position}"><summary>${item.position}. ${rich(item.text)} · ${t('wrong')} ${item.wrong}</summary>
    <div class="detail"><p>${t('correct')} · ${letters[item.correct]}</p>
      <ul>${item.options.map((o,i) => `<li>${letters[i]} · ${rich(o)} · ${item.counts[i]}</li>`).join('')}</ul>
      <p>${t('blank')} · ${item.blank}</p></div></details>`).join('')}`) : '';
  const control = room.phase === 'lobby' ? 'start' : room.position === room.total ? 'finish' : 'next';
  return report + card(`<h1>${escape(room.title)}</h1>
    ${active ? `<div class="split"><div><small>PIN</small><div class="pin-display">${room.pin}</div></div>
      ${room.phase === 'question' ? `<div class="timer" aria-label="${t('time')}">${clock.count}</div>` : ''}</div>
      <div class="actions">${btn(control,'advance','primary', room.phase === 'lobby' || clock.expired ? '' : 'disabled')}
      ${btn('cancelRoom','close-room','subtle')}</div>` : `<p>${t(finished ? 'results' : 'closed')}</p>`}
    ${room.phase === 'question' && room.question ? prompt(room.question) : ''}`) +
    card(`<div class="split"><h2>${t('participants')} · ${room.roster.length}</h2>
      ${room.phase === 'question' ? `<span>${t('answered')} · ${room.roster.filter(p => p.answered).length}</span>` : ''}</div>
      ${room.roster.length ? `<ul class="entries">${room.roster.map(p => `<li><div class="identity">${icon(p.avatar)}
        <div><strong>${escape(p.name)}</strong>${p.guest ? `<small>${t('guest')}</small>` : ''}</div></div>
        ${room.phase === 'lobby' ? '' : `<div class="player-status">${t('rank')} ${p.rank} · ${t('score')} ${p.score}
          ${!finished && p.answered ? `<small>${t('answered')}</small>` : ''}</div>`}</li>`).join('')}</ul>` : empty()}`);
}
