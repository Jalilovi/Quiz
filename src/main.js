import { callbackUrl, client, requireGoogleProvider, restoreAuth, roomFeed, rpc, unwrap } from './api.js';
import { emailOtpEnabled, productName } from './config.js';
import { languages } from './i18n.js';
import { applyPreferences, btn, card, empty, escape, link, option, preferences, t, theme, title } from './ui.js';
import { catalogState, filterCatalog, loadCatalog, renderCatalog } from './library.js';
import * as views from './views.js';
import '@fontsource-variable/noto-sans';
import '@fontsource-variable/noto-sans-georgian';
import './style.css';

const root = document.querySelector('#app');
root.innerHTML = '<header></header><main id="main"><div id="notice" role="status" aria-live="polite"></div><div id="view"></div></main><footer></footer>';
const header = root.querySelector('header');
const footer = root.querySelector('footer');
const view = root.querySelector('#view');
const notice = root.querySelector('#notice');
document.title = productName;

let session;
let me = {};
let route = '';
let id = '';
let routeToken = 0;
let message = '';
let busy = false;
let loginMode = 'login';
let loginEmail = '';
let panel = null;
let draft = null;
let preview = false;
let catalog = null;
let practice = null;
let room = null;
let roomOffset = 0;
let roomKey = '';
let reading = false;
let lastRead = 0;
let unsubscribe = () => {};
let polling;
let pendingPin = sessionStorage.getItem('quiz-pending-pin');
const account = () => session?.user && !session.user.is_anonymous;
const canHost = () => ['admin','teacher'].includes(me.role);
const go = path => { location.hash = '#/' + path; };
const errorLabels = {
  forbidden: 'forbidden', invalid_quiz: 'invalidQuiz', invalid_email: 'invalidEmail', invalid_choice: 'invalidChoice',
  answer_closed: 'expired', room_changed: 'roomChanged', profile_required: 'profile', question_missing: 'empty',
  email_not_confirmed: 'emailUnconfirmed', over_email_send_rate_limit: 'emailRateLimit',
  over_request_rate_limit: 'emailRateLimit', email_address_not_authorized: 'emailDeliveryError',
  email_address_invalid: 'emailDeliveryError', googleUnavailable: 'googleUnavailable',
  otp_expired: 'invalidEmailCode',
};
const show = key => {
  message = key;
  notice.textContent = key ? t(key) : '';
};
const errorKey = (error, fallback = 'network') => errorLabels[error.code] ?? errorLabels[error.message] ??
  (error.message === 'missingConfig' ? 'missingConfig' : fallback);

function renderFrame() {
  const activeTheme = theme();
  header.innerHTML = `<nav aria-label="${t('home')}"><a class="brand" href="#/"><span aria-hidden="true" class="brand-icon"></span>${escape(productName)}</a>
    <div class="nav-actions"><label class="language"><span class="sr-only">${t('language')}</span>
    <select name="language">${Object.entries(languages).map(([code,label]) => option(code,label,preferences.language)).join('')}</select></label>
    <button type="button" data-action="theme" class="theme-button" title="${t(activeTheme === 'dark' ? 'light' : 'dark')}"
      aria-label="${t(activeTheme === 'dark' ? 'light' : 'dark')}">${activeTheme === 'dark' ? '☼' : '☾'}</button></div>
  </nav>`;
  footer.textContent = t('developer') + ' · Sehladar Celilov';
}

let motionKey;
let entrance;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function paint(content, detail = '') {
  view.innerHTML = content;
  const key = [route, id, detail].join(':');
  if (key !== motionKey) {
    motionKey = key;
    entrance?.cancel();
    if (!reducedMotion.matches) entrance = view.animate([
      { opacity: .3, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 320, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }
}

function render() {
  let content;
  switch (route) {
    case 'login': content = views.login(loginMode, loginEmail); break;
    case 'reset-password': content = account() ? views.resetPassword() : views.login('recovery', loginEmail); break;
    case 'profile': content = account() ? views.profile(me.profile ?? {}) : views.login(loginMode, loginEmail); break;
    case 'join': content = views.profile({}, true); break;
    case 'panel':
      content = !account() ? views.login(loginMode, loginEmail)
        : !me.profile ? views.profile()
        : me.role === 'teacher' && panel ? views.teacherPanel(panel)
        : me.role === 'admin' && panel ? views.adminPanel(panel)
        : !me.role ? views.learnerPanel(me) : empty('loading');
      break;
    case 'create-room':
    case 'host-tools':
      content = !account() ? card(title('openRoom') + empty('hostLogin') + btn('login','host-login','primary'), 'narrow')
        : !me.profile ? views.profile()
        : !canHost() ? card(title('openRoom') + empty('hostPermission') + link('teacherApply','panel','button primary'), 'narrow')
        : !panel ? card(empty(message ? 'retry' : 'loading') + (message ? btn('retry','retry') : ''))
        : route === 'create-room' ? views.createRoom(panel) : views.teacherPanel(panel);
      break;
    case 'editor': content = draft ? views.editor(draft, preview) : link('panel','panel','button'); break;
    case 'library':
    case 'practice': content = route === 'practice' && practice ? views.practiceView(practice)
      : catalog ? renderCatalog(catalog) : empty('loading');
      if (route === 'library') content += link('edit','editor','button');
      break;
    case 'room':
    case 'host': {
      const disclosures = [...view.querySelectorAll('details[open][data-report]')].map(node => node.dataset.report);
      const clock = room?.phase === 'question' ? views.roomClock(room, roomOffset) : null;
      roomKey = clock ? [clock.countdown, clock.expired].join(':') : '';
      content = room ? (route === 'host' ? views.hostRoom : views.studentRoom)(room, clock)
        : card(empty(message ? 'retry' : 'loading') + btn('retry','retry'));
      paint(content, room ? [room.phase, room.position, clock?.countdown].join(':') : 'loading');
      view.querySelectorAll('details[data-report]').forEach(details => { details.open = disclosures.includes(details.dataset.report); });
      return;
    }
    default: content = views.home(account(), productName);
  }
  paint(content, route === 'practice' ? practice?.position ?? '' : route === 'login' ? loginMode : '');
}

async function getMe() {
  me = account() ? await rpc('me') : {};
}

async function refreshPanel(token) {
  if (!canHost()) return;
  const data = route === 'panel' && me.role === 'admin' ? await rpc('admin') : await rpc('teacher');
  if (token !== routeToken) return;
  if (JSON.stringify(data) !== JSON.stringify(panel)) {
    panel = data;
    render();
  }
}

async function refreshRoom(token = routeToken) {
  if (reading || !['room','host'].includes(route)) return;
  reading = true;
  lastRead = Date.now();
  const began = lastRead;
  try {
    const fetched = await rpc(route === 'room' ? 'student_room' : 'host_room', { room: id });
    if (token !== routeToken) return;
    roomOffset = Date.parse(fetched.serverTime) - (began + Date.now()) / 2;
    const { serverTime, ...state } = fetched;
    const changed = JSON.stringify(state) !== JSON.stringify(room);
    room = state;
    if (message === 'network') show('');
    if (changed) render();
  } catch (error) {
    if (token === routeToken) show(errorKey(error));
  } finally {
    if (token === routeToken) reading = false;
  }
}

async function navigate() {
  const token = ++routeToken;
  unsubscribe();
  unsubscribe = () => {};
  clearInterval(polling);
  [route, id] = (location.hash.startsWith('#/') ? location.hash.slice(2) : '').split('/');
  room = panel = null;
  reading = false;
  lastRead = 0;
  show('');
  if (route === 'login' && account()) { go('panel'); return; }
  if (route === 'join' && (!/^\d{6}$/.test(id ?? '') || !session?.user?.is_anonymous)) { go(''); return; }
  if (['editor', 'library'].includes(route) && !canHost()) { go('panel'); return; }
  if (route === 'library' && !draft) { go('panel'); return; }
  if (['practice','library'].includes(route)) catalog = catalogState(route === 'library');
  if (route !== 'practice') practice = null;
  render();
  try {
    if (route === 'panel' && account()) {
      await refreshPanel(token);
      if (me.role === 'admin' && token === routeToken) {
        polling = setInterval(() => { if (!busy) refreshPanel(token).catch(error => show(errorKey(error))); }, 4000);
      }
    }
    if (['create-room','host-tools'].includes(route) && account() && canHost()) await refreshPanel(token);
    if (['practice','library'].includes(route)) {
      const state = catalog;
      try {
        await loadCatalog(state);
      } catch (error) {
        state.failed = true;
        throw error;
      } finally {
        if (token === routeToken) render();
      }
    }
    if (['room','host'].includes(route)) {
      if (!session || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id ?? '')) {
        show('forbidden');
        return;
      }
      unsubscribe = roomFeed(id, () => { if (token === routeToken) void refreshRoom(token); });
      await refreshRoom(token);
      if (token === routeToken) polling = setInterval(() => {
        if (busy || ['finished','closed'].includes(room?.phase)) return;
        const interval = route === 'host' ? 1200 : room?.phase === 'question' && !room.question ? 500 : 4500;
        if (Date.now() - lastRead >= interval) void refreshRoom(token);
      }, 250);
    }
  } catch (error) {
    if (token === routeToken) {
      show(errorKey(error));
      if (['create-room','host-tools'].includes(route)) render();
    }
  }
}

function clearPendingPin() {
  pendingPin = null;
  sessionStorage.removeItem('quiz-pending-pin');
}

async function join(pin, name = null, avatar = null) {
  const roomId = await rpc('join', { room_pin: pin, display_name: name, icon: avatar });
  if (!roomId) { show('pinError'); return; }
  clearPendingPin();
  go('room/' + roomId);
}

async function openPin(pin) {
  if (!session) ({ session } = await unwrap(client?.auth.signInAnonymously()));
  if (!await rpc('pin', { room_pin: pin })) { show('pinError'); return; }
  if (account()) {
    if (me.profile) await join(pin);
    else {
      pendingPin = pin;
      sessionStorage.setItem('quiz-pending-pin', pin);
      go('profile');
    }
  } else go('join/' + pin);
}

async function acceptAccount(next) {
  session = next;
  await getMe();
  go(accountDestination());
}

function accountDestination() {
  if (!me.profile) return 'profile';
  if (!sessionStorage.getItem('quiz-create-after-login')) return 'panel';
  sessionStorage.removeItem('quiz-create-after-login');
  return 'create-room';
}

const forms = {
  'otp-send': async ({ email }) => sendEmailCode(email),
  'otp-verify': async ({ code }) => {
    if (!/^[0-9]{6}$/.test(code)) throw new Error('invalidEmailCode');
    const result = await unwrap(client?.auth.verifyOtp({ email:loginEmail, token:code, type:'email' }));
    await acceptAccount(result.session);
  },
  pin: async values => openPin(values.pin),
  guest: async values => join(id, values.name, values.avatar),
  profile: async values => {
    await rpc('save_profile', { display_name: values.name, icon: values.avatar });
    await getMe();
    if (pendingPin) await join(pendingPin); else go(accountDestination());
  },
  login: async values => {
    const result = await unwrap(client?.auth.signInWithPassword(values));
    await acceptAccount(result.session);
  },
  signup: async values => {
    const result = await unwrap(client?.auth.signUp({ ...values, options: { emailRedirectTo: callbackUrl } }));
    if (result.session) await acceptAccount(result.session); else show('emailSent');
  },
  resend: async ({ email }) => {
    await unwrap(client?.auth.resend({ type:'signup', email, options:{ emailRedirectTo:callbackUrl } }));
    show('emailSent');
  },
  recovery: async ({ email }) => {
    await unwrap(client?.auth.resetPasswordForEmail(email, { redirectTo:callbackUrl }));
    show('recoverySent');
  },
  'new-password': async ({ password }) => {
    await unwrap(client?.auth.updateUser({ password }));
    await acceptAccount(session);
  },
  'room-saved': async ({ quiz }) => go('host/' + await rpc('open', { quiz_id:quiz })),
  'room-demo': async ({ title }) => go('host/' + await rpc('open_demo', { room_title:title, lang:preferences.language })),
  apply: async values => {
    await rpc('apply', { full_name: values.name, school_name: values.school, school_email: values.email });
    await getMe();
    render();
    show('saved');
  },
  editor: async () => {
    const saved = await rpc('save', { quiz_id: draft.id ?? null, quiz_title: draft.title, items: draft.questions });
    const data = await rpc('teacher');
    draft = data.quizzes.find(q => q.id === saved);
    render();
    show('saved');
  },
};

const emptyQuestion = () => ({ text:'', options:['','','',''], correct:0, seconds:20, image:'', explanation:'' });
const editorChanges = {
  'editor-add': () => { if (draft.questions.length < 100) draft.questions.push(emptyQuestion()); else show('invalidQuiz'); },
  'editor-preview': () => { preview = !preview; },
  'editor-remove': index => { draft.questions.splice(index,1); },
  'editor-up': index => swap(index,index-1),
  'editor-down': index => swap(index,index+1),
};
function swap(a, b) {
  [draft.questions[a], draft.questions[b]] = [draft.questions[b], draft.questions[a]];
}

const actions = {
  retry: () => navigate(),
  'host-login': () => { sessionStorage.setItem('quiz-create-after-login','1'); loginMode = 'login'; go('login'); },
  'show-login': () => changeLoginMode('login'),
  'show-otp': () => { if (emailOtpEnabled) changeLoginMode('otp-send'); },
  'resend-code': () => sendEmailCode(loginEmail),
  'show-signup': () => changeLoginMode('signup'),
  'show-recovery': () => changeLoginMode('recovery'),
  'show-resend': () => changeLoginMode('resend'),
  google: async () => {
    await requireGoogleProvider();
    if (session?.user?.is_anonymous) await unwrap(client.auth.signOut({ scope: 'local' }));
    const { url } = await unwrap(client?.auth.signInWithOAuth({
      provider: 'google', options: { redirectTo: callbackUrl, skipBrowserRedirect: true },
    }));
    sessionStorage.setItem('quiz-google-pending', '1');
    location.assign(url);
  },
  logout: async () => {
    await unwrap(client?.auth.signOut({ scope: 'local' }));
    session = null;
    me = {};
    draft = null;
    loginEmail = '';
    loginMode = 'login';
    sessionStorage.removeItem('quiz-create-after-login');
    clearPendingPin();
    go('');
  },
  'new-quiz': () => { draft = { title:'', questions:[emptyQuestion()] }; preview = false; go('editor'); },
  'edit-quiz': node => { draft = structuredClone(panel.quizzes.find(q => q.id === node.dataset.id)); preview = false; go('editor'); },
  'open-room': async node => go('host/' + await rpc('open', { quiz_id: node.dataset.id })),
  'editor-library': () => go('library'),
  'catalog-level': () => changeFilter('path','level'),
  'catalog-years': () => changeFilter('path','years'),
  'catalog-prev': () => changeFilter('page',catalog.page - 1),
  'catalog-next': () => changeFilter('page',catalog.page + 1),
  'catalog-continue': () => {
    const chosen = catalog.items.filter(q => catalog.chosen.has(q.source.id));
    if (catalog.teacher) {
      if (draft.questions.length === 1 && !draft.questions[0].text && !draft.questions[0].options.some(Boolean)) draft.questions = [];
      if (draft.questions.length + chosen.length > 100) { show('invalidQuiz'); return; }
      draft.questions.push(...chosen);
      preview = false;
      go('editor');
    } else {
      practice = { position:0, items:chosen, review:[], language:catalog.contentLanguage };
      render();
    }
  },
  'practice-answer': async node => {
    const run = practice;
    const question = run.items[run.position];
    const choice = Number(node.dataset.id);
    const result = await rpc('practice_answer', { item_id:question.source.id, lang:run.language, choice });
    run.review[run.position] = { question, choice, ...result };
    if (practice === run) render();
  },
  'practice-next': () => { practice.position++; render(); },
  'practice-reset': () => { practice = null; render(); },
  advance: async () => {
    await rpc('advance', { room:id, expected:room.position });
    await refreshRoom();
  },
  'close-room': async () => {
    if (!confirm(t('confirmClose'))) return;
    await rpc('close', { room:id });
    await refreshRoom();
  },
  answer: async node => {
    const position = room.position;
    const choice = await rpc('answer', { room:id, question_position:position, selected:Number(node.dataset.id) });
    if (route === 'room' && room?.position === position && room.phase === 'question') {
      room.choice = choice;
      render();
    }
    await refreshRoom();
  },
  moderate: async node => {
    await rpc('review', { applicant:node.dataset.id, decision:node.dataset.status });
    await refreshPanel(routeToken);
  },
};

function changeLoginMode(mode, email = view.querySelector('input[name="email"]')?.value ?? loginEmail) {
  loginEmail = email;
  loginMode = mode;
  render();
  view.querySelector('input[name="email"], input[name="code"]')?.focus();
}

async function sendEmailCode(email) {
  if (!emailOtpEnabled) throw new Error('forbidden');
  await unwrap(client?.auth.signInWithOtp({ email, options:{ emailRedirectTo:callbackUrl } }));
  changeLoginMode('otp-verify', email);
  show('emailCodeSent');
}

async function run(operation, fallback) {
  if (busy) return;
  busy = true;
  const token = routeToken;
  view.setAttribute('aria-busy', 'true');
  show('');
  try { await operation(); }
  catch (error) { if (token === routeToken) show(errorKey(error, fallback)); }
  finally { busy = false; view.removeAttribute('aria-busy'); }
}
async function changeFilter(name, value) {
  const state = catalog;
  const token = routeToken;
  const updated = { ...state };
  const controls = [...view.querySelectorAll('select, button, input')].filter(control => !control.disabled);
  controls.forEach(control => { control.disabled = true; });
  try {
    await filterCatalog(updated, name, value);
    if (catalog === state && token === routeToken) {
      catalog = updated;
      render();
    }
  } finally {
    controls.forEach(control => { control.disabled = false; });
  }
}

root.addEventListener('submit', event => {
  event.preventDefault();
  const { form } = event.target.dataset;
  if (!forms[form]) return;
  const values = Object.fromEntries(new FormData(event.target));
  if (values.email && ['login','signup','resend','recovery','otp-send'].includes(form)) {
    values.email = loginEmail = values.email.trim().toLowerCase();
  }
  const fallback = form === 'login' ? 'authError' : form === 'otp-verify' ? 'invalidEmailCode'
    : ['signup','resend','recovery','otp-send'].includes(form) ? 'emailDeliveryError' : 'network';
  void run(() => forms[form](values), fallback);
});
root.addEventListener('click', event => {
  const node = event.target.closest('button[data-action]');
  if (!node) return;
  const { action } = node.dataset;
  if (action === 'theme') {
    preferences.theme = theme() === 'dark' ? 'light' : 'dark';
    localStorage.setItem('quiz-theme', preferences.theme);
    applyPreferences();
    renderFrame();
    header.querySelector('.theme-button').focus();
  } else if (Object.hasOwn(editorChanges, action)) {
    editorChanges[action](Number(node.dataset.id));
    render();
  } else if (Object.hasOwn(actions, action)) void run(() => actions[action](node),
    action === 'google' ? 'oauthError' : action === 'resend-code' ? 'emailDeliveryError' : 'network');
});
root.addEventListener('change', event => {
  const control = event.target;
  if (control.name === 'language') {
    const inputs = [...view.querySelectorAll('input, textarea, select')].map(el => [el.value, el.checked]);
    preferences.language = control.value;
    localStorage.setItem('quiz-language', control.value);
    applyPreferences();
    renderFrame();
    render();
    show(message);
    [...view.querySelectorAll('input, textarea, select')].forEach((el,index) => {
      if (!inputs[index]) return;
      [el.value, el.checked] = inputs[index];
    });
    header.querySelector('select').focus();
  } else if (control.hasAttribute('data-filter')) {
    void run(() => changeFilter(control.name, control.value));
  } else if (control.dataset.pick) {
    if (control.checked) catalog.chosen.add(control.dataset.pick); else catalog.chosen.delete(control.dataset.pick);
    view.querySelector('[data-action="catalog-continue"]').disabled = !catalog.chosen.size;
  }
});
root.addEventListener('input', event => {
  const control = event.target;
  if (route !== 'editor' || !draft) return;
  if (control.name === 'title') { draft.title = control.value; return; }
  const row = control.closest('[data-question]');
  if (!row) return;
  const question = draft.questions[Number(row.dataset.question)];
  if (control.name.startsWith('option-')) question.options[Number(control.name.at(-1))] = control.value;
  else question[control.name] = ['correct','seconds'].includes(control.name) ? Number(control.value) : control.value;
});

setInterval(() => {
  if (room?.phase !== 'question') return;
  const clock = views.roomClock(room, roomOffset);
  if (roomKey !== [clock.countdown, clock.expired].join(':')) {
    if (route === 'room' && !clock.countdown && !room.question && !busy) void refreshRoom();
    render();
  }
  const timer = view.querySelector('.timer,.countdown');
  if (timer) timer.textContent = clock.count || (room.question ? '0' : '…');
}, 150);
addEventListener('pageshow', event => {
  if (event.persisted && sessionStorage.getItem('quiz-google-pending')) {
    sessionStorage.removeItem('quiz-google-pending');
    show('oauthError');
  }
});
addEventListener('online', () => { if (['host','room'].includes(route)) void refreshRoom(); });
addEventListener('visibilitychange', () => {
  if (!document.hidden && ['host','room'].includes(route)) void refreshRoom();
});

applyPreferences();
renderFrame();
try {
  const result = await restoreAuth();
  session = result.session;
  await getMe();
  client?.auth.onAuthStateChange((event, next) => {
    if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_OUT') session = next;
  });
  addEventListener('hashchange', navigate);
  if (result.callback) history.replaceState(null, '', '#/' + (result.error ? 'login' : result.recovery ? 'reset-password' : accountDestination()));
  await navigate();
  if (result.error) show(result.error);
  else if (!client) show('missingConfig');
} catch (error) {
  addEventListener('hashchange', navigate);
  await navigate();
  show(errorKey(error));
}
