import {editHistory,copyQuiz,backupQuiz,editorWords} from "./editor-kit.js";
import {workbench,issue} from "./workbench.js";
import {quizStudioWords,quizStudioView,quizStudioGate,parseStudioBackup,studioImportFingerprint,studioImportLimit,normalizeStudioTab} from "./quiz-studio.js";
import {draftShelf} from "./drafts.js";
import {studioReportWords,studioReportView,validateStudioReport,validStudioRoomId} from "./studio-report.js";
import {arena} from "./arena.js";
import {lobbyRoom,lobbyWords,maintainLobbyScene,hostTelevision,preloadLobbyAvatar,preloadLobbyRoom,lobbyReactions} from "./lobby-room.js";
import "./lobby-room.css";
import "./arena.css";
import "./quiz-studio.css";
import "./live-player.css";
import { competitionViews } from "./competition.js";
import { finishedStats } from "./result-stats.js";
import { createRoomSyncGate, roomPollDelay, shouldPollRoom } from "./room-sync.js";
import {createPrivateRoomSubscriber} from "./private-room-feed.js";
import { isGuestSignInRateLimited } from "./guest-sign-in.js";
import { studioWords, studioForm, mountStudio } from "./studio.js";
import { guestProfile, guestKey, resolveKey, clean } from "./avatars.js";
import {finalizedPracticeLessonLink,finalizedLiveLessonLink,secureLessonHandoff} from "./continuity-review.js";
// Restored from the supplied 88520b0 Windows distribution. See RAPOR.md.
import { legacy, decorate } from "./profile-compat.js";
const v3 = import.meta.env.VITE_QUIZ_V3 === "true";
const lobbySceneEnabled = v3 && import.meta.env.VITE_LOBBY_SCENE === "true";
const studioReportHandoffEnabled = lobbySceneEnabled && import.meta.env.VITE_STUDIO_REPORT_HANDOFF === "true";
const quizStudioEnabled = v3 && import.meta.env.VITE_QUIZ_STUDIO === "true";
const quizStudioStandalone = quizStudioEnabled && import.meta.env.VITE_QUIZ_STUDIO_APP === "true";
const studioReportsEnabled = quizStudioStandalone && import.meta.env.VITE_STUDIO_REPORTS === "true";
const mainQuizooUrl = "https://quizoo.sezarlabs.com/";
const studioCanonicalUrl = "https://studio.quizoo.sezarlabs.com/";
const studioCanonicalOnly = quizStudioStandalone && import.meta.env.VITE_QUIZ_STUDIO_CANONICAL_ONLY === "true";
const studioAuthMirror = studioCanonicalOnly && location.origin !== new URL(studioCanonicalUrl).origin;
const studioAuthPending = studioCanonicalOnly && !studioAuthMirror && import.meta.env.VITE_STUDIO_AUTH_READY !== "true";
const studioAuthBlocked = studioAuthMirror || studioAuthPending;
import {examMonitor,examWords,examStatus,isExamLock,lockedScene} from "./exam.js";
import "./exam.css";
import {managementView,managementWords} from "./management.js";
import "./management.css";
const developerEnabled = v3 && import.meta.env.VITE_DEVELOPER === "true";
const canManage=()=>developerEnabled && signedIn() && account.canDevelop===true;
const examEnabled = v3 && import.meta.env.VITE_EXAM === "true";
const timedEnabled = v3 && import.meta.env.VITE_TIMED_ROOMS === "true";
const privateFeedEnabled = v3 && import.meta.env.VITE_PRIVATE_ROOM_FEED === "true";
const practiceEnabled = !v3 || import.meta.env.VITE_PRACTICE === "true";
const verifiedHosts = v3 && import.meta.env.VITE_VERIFIED_HOSTS === "true";
const teacherRole = () => ["admin", "teacher"].includes(account.role);
const emailOtpEnabled = import.meta.env.VITE_ENABLE_EMAIL_OTP === "true";
// Enable only after the custom domain has a verified TLS certificate.
const secureSezAcEnabled = import.meta.env.VITE_SEZAC_SECURE === "true";
import { c as createClient } from "./supabase-DGlJwokM.js";
import { k as katex } from "./math-uLN8M5ZI.js";
import {
  cast,
  modelFor,
  artwork,
  refreshCast,
  stopCelebration,
} from "./cast.js";
import { ready, reveal, notice, feedback } from "./motion/quizoo.js";
const apiUrl = __QUIZOO_API__,
  publishableKey = __QUIZOO_PUBLIC_KEY__,
  supabase = studioAuthBlocked ? null : createClient(apiUrl, publishableKey, {
    auth: {
      flowType: "pkce",
      detectSessionInUrl: !1,
    },
  }),
  authRedirect = new URL("./", location.href).href;
async function unwrap(e) {
  if (!supabase) throw new Error("missingConfig");
  const { data: E, error: t } = await e;
  if (t) throw t;
  return E;
}
function rpc(e, E) {
  return unwrap(supabase?.rpc("quiz_" + e, E));
}
async function checkGoogle() {
  if (!supabase) throw new Error("missingConfig");
  const e = await fetch(`${apiUrl}/auth/v1/settings`, {
    headers: {
      apikey: publishableKey,
    },
    signal: AbortSignal.timeout(6e3),
  });
  if (!e.ok) throw new Error("oauthError");
  if (!(await e.json()).external?.google) throw new Error("googleUnavailable");
}
async function restoreSession() {
  if (!supabase)
    return {
      session: null,
    };
  const e = new URL(location.href),
    E = new URLSearchParams(e.hash.slice(1)),
    t = e.searchParams.get("code"),
    a = e.searchParams.get("token_hash"),
    n = e.searchParams.get("type") ?? E.get("type"),
    o =
      E.has("access_token") &&
      E.has("refresh_token") &&
      ["signup", "recovery", "magiclink"].includes(n),
    r = sessionStorage.getItem("quiz-google-pending");
  sessionStorage.removeItem("quiz-google-pending");
  const l =
    (r && !t) ||
    e.searchParams.has("error") ||
    e.searchParams.has("error_code") ||
    E.has("error");
  if (t || a || o || l)
    try {
      if (l) throw new Error("oauthError");
      let d;
      if (t) d = await unwrap(supabase.auth.exchangeCodeForSession(t));
      else if (o)
        d = await unwrap(
          supabase.auth.setSession({
            access_token: E.get("access_token"),
            refresh_token: E.get("refresh_token"),
          }),
        );
      else {
        if (!["email", "signup", "recovery"].includes(n))
          throw new Error("oauthError");
        d = await unwrap(
          supabase.auth.verifyOtp({
            token_hash: a,
            type: n,
          }),
        );
      }
      return {
        ...d,
        callback: !0,
        recovery: n === "recovery" || d.redirectType === "recovery",
      };
    } catch {
      return {
        session: null,
        callback: !0,
        error: a || o || n ? "emailLinkError" : "oauthError",
      };
    } finally {
      for (const d of [
        "code",
        "token_hash",
        "type",
        "sb_flow_id",
        "error",
        "error_code",
        "error_description",
      ])
        e.searchParams.delete(d);
      ((o || E.has("error")) && (e.hash = ""),
        history.replaceState(null, "", e));
    }
  return unwrap(supabase.auth.getSession());
}
const privateRoomSubscriber = privateFeedEnabled && supabase ? createPrivateRoomSubscriber(supabase) : null;
function subscribeToRoom(e, E, t) {
  if (!supabase) return () => {};
  if (privateRoomSubscriber) return privateRoomSubscriber(e, E, t);
  const a = supabase
    // Keep polling while CDC starts. SUBSCRIBED then triggers a fresh snapshot.
    .channel("room-" + e, {config:{postgres_changes_options:{wait:true,timeout:5000}}})
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "quiz_room_feed",
        filter: "room_id=eq." + e,
      },
      E,
    )
    .subscribe((n) => {
      (t(n === "SUBSCRIBED"), n === "SUBSCRIBED" && E());
    });
  return () => {
    supabase.removeChannel(a);
  };
}
const appName = quizStudioStandalone ? "Quizoo Studio" : "Quizoo";
function brandAssets(e) {
  const E = e === "dark" ? "-dark.svg" : ".svg",
    t = "./brand/";
  return {
    quizoo: t + "quizoo-logo" + E,
    labs: t + "sezar-labs-logo" + E,
  };
}
const avatarKeys = Object.keys(cast),
  o1 = (e) =>
    `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">${e}</svg>`,
  u8 = (
    e,
    E,
  ) => `<g fill="#35254a"><circle cx="${e}" cy="${E}" r="1.45"/><circle cx="${e + 8}" cy="${E}" r="1.45"/>
  <path d="M${e + 2} ${E + 4}q2 2 4 0" fill="none" stroke="#35254a" stroke-width="1.25" stroke-linecap="round"/></g>`,
  legacyIcons = {
    compass:
      o1(`<circle cx="24" cy="25" r="17" fill="#7552bb"/><circle cx="24" cy="24" r="13" fill="#d8c0ff"/>
    <path d="m29 15-3 10-8 4 4-9z" fill="#ff876e"/><path d="m26 25-8 4 4-9z" fill="#ffe1a6"/>${u8(20, 32)}`),
    telescope:
      o1(`<path d="M18 29c-6-1-10 4-11 9l10-2 4-4m6 2c1 5 5 7 9 7l-1-10-5-3" fill="#9d79e0"/>
    <path d="M15 27C17 17 27 7 40 7c1 14-8 24-20 27l-5-7Z" fill="#a9e5ff"/>
    <path d="M29 11c3-2 7-4 11-4 0 5-1 8-3 12Z" fill="#6363c7"/>
    <circle cx="28" cy="20" r="5" fill="#fff3fa"/><path d="M15 32c-5-1-7 3-8 9 6-1 10-3 9-8" fill="#ffb56f"/>${u8(20, 26)}`),
    knight:
      o1(`<path d="M13 33c0-6 4-10 12-13l-7-3c-4 2-8 0-8-3l8-7 3-4 6 5c8 2 11 11 9 24z" fill="#8ed8ce"/>
    <path d="M27 8c8 2 11 11 9 24h-5c2-11-1-17-6-19Z" fill="#4c9da8"/>
    <path d="M20 10l4 2-5 2" stroke="#fff3fa" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="23" cy="16" r="1.5" fill="#35254a"/><rect x="10" y="31" width="29" height="8" rx="4" fill="#6d68bd"/>`),
  },
  pathIcons = {
    join: o1(`<rect x="8" y="10" width="29" height="29" rx="8" fill="#9774df"/><rect x="12" y="14" width="21" height="21" rx="6" fill="#e3caff"/>
    <path d="M10 24h17m-6-6 6 6-6 6" fill="none" stroke="#5c388f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="38" cy="11" r="3" fill="#ffc185"/>`),
    host: o1(`<rect x="6" y="10" width="34" height="25" rx="6" fill="#9b76df"/><rect x="10" y="14" width="26" height="17" rx="3" fill="#d8bbff"/>
    <path d="M22 17v11m-5.5-5.5h11" stroke="#603695" stroke-width="3" stroke-linecap="round"/>
    <path d="M17 38h12" stroke="#f6ac85" stroke-width="4" stroke-linecap="round"/>`),
    practice:
      o1(`<rect x="10" y="8" width="27" height="33" rx="6" fill="#b58ae8"/><rect x="14" y="12" width="20" height="25" rx="3" fill="#f7d8ff"/>
    <path d="m18 21 2.5 2.5 4-4m-6.5 11 2.5 2.5 4-4" stroke="#68479d" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M28 22h3m-3 9h3M13 15h-3m3 9h-3m3 9h-3" stroke="#af83d8" stroke-width="2" stroke-linecap="round"/>
    <circle cx="37" cy="10" r="4" fill="#ffbb82"/>`),
  },
  languages = {
    az: "Azərbaycanca",
    tr: "Türkçe",
    ka: "ქართული",
  },
  dictionary = {
    ...examWords,
    ...lobbyWords,
    ...editorWords,
    ...managementWords,
    ...studioWords,
    ...quizStudioWords,
    ...studioReportWords,
    leading: ["Lidersən!", "Lidersin!", "ლიდერი ხარ!"],
    podiumFinish: ["İlk üçlükdəsən!", "İlk üçtesin!", "სამეულში ხარ!"],
    bestScore: ["Ən yüksək bal!", "En yüksek puan!", "უმაღლესი ქულა!"],
    roundDone: ["Yarış bitdi!", "Yarışma bitti!", "შეჯიბრი დასრულდა!"],
    totalPoints: ["Ümumi bal","Toplam puan","სულ ქულა"],
    rankChange: ["Yer dəyişikliyi","Sıra değişimi","ადგილის ცვლილება"],
    waitResult: ["Sualın bitməsini gözlə","Sorunun bitmesini bekle","დაელოდე კითხვის დასრულებას"],
    currentStreak: ["Düzgün cavab seriyası","Doğru serisi","სწორი პასუხების სერია"],
    closedQuestion: ["Bitmiş suallar","Kapanan sorular","დასრულებული კითხვები"],
    showRound: ["Nəticələri göstər","Sonuçları göster","შედეგების ნახვა"],
    timedMode: ["Vaxta görə · 450–1000","Süreye göre · 450–1000","დროის მიხედვით · 450–1000"],
    classicMode: ["Hər düzgün cavab · 1","Her doğru cevap · 1","ყოველი სწორი პასუხი · 1"],
    autoMode: ["Avtomatik keçid", "Otomatik geçiş", "ავტომატური გადასვლა"],
    manualMode: ["Əl ilə keçid", "Manuel geçiş", "ხელით გადასვლა"],
    copyPin: ["PIN-i kopyala", "PIN’i kopyala", "PIN-ის კოპირება"],
    copiedPin: ["PIN kopyalandı", "PIN kopyalandı", "PIN დაკოპირდა"],
    copyHelp: ["PIN-i seçib kopyalayın", "PIN’i seçip kopyalayın", "მონიშნეთ და დააკოპირეთ PIN"],
    verifyAccount: ["Hesabınızı təsdiqləyin", "Hesabınızı doğrulayın", "დაადასტურეთ ანგარიში"],
    recoverDraft: ["Qaralamaya qayıt", "Taslağı aç", "მონახაზის გახსნა"],
    localDraft: ["Bu cihazda saxlanıldı", "Bu cihazda kaydedildi", "შენახულია ამ მოწყობილობაზე"],
    completeItem: ["Hazır","Hazır","მზადაა"],
    missingItem: ["Natamam","Eksik","არასრული"],
    writeQuestion: ["Sualı buraya yazın…","Soruyu buraya yazın…","დაწერეთ კითხვა…"],
    optionHint: ["Cavab","Cevap","პასუხი"],
    pickTick: ["Dairəni seçin","Daireyi seçin","მონიშნეთ წრე"],
    moreQuestion: ["Şəkil və izah","Görsel ve açıklama","სურათი და განმარტება"],
    undoRemove: ["Silinməni geri al","Silmeyi geri al","წაშლის გაუქმება"],
    removeQuestion: ["Bu sualı silmək istəyirsiniz?", "Bu soru silinsin mi?", "წავშალოთ ეს კითხვა?"],
    discardDraft: ["Qaralamanı sil", "Taslağı sil", "მონახაზის წაშლა"],
    draftError: ["Qaralama saxlanmadı", "Taslak kaydedilemedi", "მონახაზი ვერ შეინახა"],
    steps: ["1 · Suallar  2 · Otaq  3 · PIN", "1 · Sorular  2 · Oda  3 · PIN", "1 · კითხვები  2 · ოთახი  3 · PIN"],
    streakLabel: ["Ən uzun düzgün cavab seriyası", "En uzun doğru serisi", "სწორი პასუხების სერია"],
    gapLabel: ["Növbəti yüksək nəticəyə fərq", "Bir üst skora fark", "სხვაობა მომდევნო ქულამდე"],
    questionCount: ["Sual sayı", "Soru sayısı", "კითხვების რაოდენობა"],
    customCount: ["Fərdi seçim", "Özel seçim", "ინდივიდუალური არჩევანი"],
    practiceFinished: [
      "Məşq tamamlandı",
      "Pratik tamamlandı",
      "ვარჯიში დასრულებულია",
    ],
    continuePractice: ["Növbəti sual", "Sonraki soru", "შემდეგი კითხვა"],
    accountLogin: ["Hesaba daxil ol", "Hesaba giriş yap", "ანგარიშში შესვლა"],
    foundQuestions: ["Uyğun sual", "Eşleşen soru", "შესაბამისი კითხვები"],
    selectedQuestions: ["Seçilən sual", "Seçili soru", "არჩეული კითხვები"],
    naecDocuments: [
      "Rəsmi NAEC sənədləri",
      "Resmî NAEC belgeleri",
      "NAEC-ის ოფიციალური დოკუმენტები",
    ],
    naecDocumentsOnly: [
      "Orijinal sənədləri aça bilərsən. Bu il üçün Quizoo-da interaktiv imtahan hazır deyil.",
      "Orijinal belgeleri açabilirsin. Bu yıl için Quizoo’da etkileşimli sınav hazır değil.",
      "შეგიძლია გახსნა ორიგინალი დოკუმენტები. ამ წლის ინტერაქტიული გამოცდა Quizoo-ში მზად არაა.",
    ],
    examPaper: ["İmtahan kitabçası", "Sınav kitapçığı", "ტესტის ბუკლეტი"],
    examScoring: [
      "Cavablar və qiymətləndirmə",
      "Cevaplar ve puanlama",
      "პასუხები და შეფასება",
    ],
    additionalSession: ["Əlavə sessiya", "Ek oturum", "დამატებითი სესია"],
    standardSession: ["Əsas sessiya", "Ana oturum", "ძირითადი სესია"],
    examAudio: ["Dinləmə", "Dinleme", "მოსმენა"],
    examRubric: ["Yazı meyarları", "Yazma ölçütleri", "წერის კრიტერიუმები"],
    heroTitle: [
      "Öyrən. Yarış. Qazan.",
      "Öğren. Yarış. Kazan.",
      "ისწავლე. იასპარეზე. გაიმარჯვე.",
    ],
    characterIdentity: [
      "Sənin personajın",
      "Senin karakterin",
      "შენი პერსონაჟი",
    ],
    historyEmpty: [
      "İlk canlı quizdən sonra nəticən burada görünəcək.",
      "İlk canlı quizini bitirdiğinde sonucun burada görünecek.",
      "როცა პირველ ცოცხალ ვიქტორინას დაასრულებ, შედეგი აქ გამოჩნდება.",
    ],
    recentResults: [
      "Göstərilən nəticələr",
      "Gösterilen sonuçlar",
      "ნაჩვენები შედეგები",
    ],
    heroHint: [
      "Sinifdə canlı quiz, evdə öz sürətinlə məşq.",
      "Sınıfta canlı quiz, evde kendi hızında pratik.",
      "ცოცხალი ვიქტორინა კლასში, ვარჯიში სახლში შენს ტემპში.",
    ],
    heroHintLive: ["Canlı quizlərə qoşul, öz quizini hazırla və dostlarınla yarış.","Canlı quizlere katıl, kendi quizini hazırla ve arkadaşlarınla yarış.","შეუერთდი ცოცხალ ქვიზებს, შექმენი საკუთარი ქვიზი და შეეჯიბრე მეგობრებს."],
    createQuizHint: ["Suallarını hazırla və sonra oyunda istifadə et.", "Sorularını hazırla ve oyunda kullan.", "მოამზადე კითხვები და გამოიყენე თამაშში."],
    hostHint: [
      "Sualları seç, PIN-i paylaş və quizə başla.",
      "Soruları seç, PIN’i paylaş ve quizi başlat.",
      "აირჩიე კითხვები, გააზიარე PIN და დაიწყე ვიქტორინა.",
    ],
    hostLogin: [
      "Otaq açmaq üçün hesabına daxil ol.",
      "Oda açmak için hesabına giriş yap.",
      "ოთახის გასახსნელად შედი შენს ანგარიშზე.",
    ],
    hostPermission: [
      "Otaq açmaq üçün müəllim müraciətin təsdiqlənməlidir.",
      "Oda açmak için öğretmen başvurun onaylanmalı.",
      "ოთახის გასახსნელად მასწავლებლის განაცხადი უნდა დამტკიცდეს.",
    ],
    chooseQuiz: ["Quiz seç", "Quiz seç", "აირჩიე ვიქტორინა"],
    noQuizzes: [
      "Hələ quiz yaratmamısan.",
      "Henüz bir quizin yok.",
      "ვიქტორინა ჯერ არ გაქვს.",
    ],
    demoRoom: ["Hazır demo otağı", "Hazır demo oda", "მზა დემო ოთახი"],
    demoRoomHint: [
      "Beş hazır riyaziyyat sualı ilə PIN-li otaq aç.",
      "Beş hazır matematik sorusuyla PIN’li oda aç.",
      "გახსენი PIN-იანი ოთახი მათემატიკის ხუთი მზა კითხვით.",
    ],
    openDemo: ["Demo otağını aç", "Demo odayı aç", "დემო ოთახის გახსნა"],
    adminPanel: ["Admin paneli", "Admin paneli", "ადმინისტრატორის პანელი"],
    googleUnavailable: [
      "Google girişi hələ aktiv deyil. E-poçtla daxil ola bilərsən.",
      "Google girişi henüz etkin değil. E-postayla giriş yapabilirsin.",
      "Google-ით შესვლა ჯერ გამორთულია. შეგიძლია ელფოსტით შეხვიდე.",
    ],
    emailUnconfirmed: [
      "Hesabın qeydiyyatdadır. Əvvəl e-poçtundakı təsdiq keçidini aç.",
      "Hesabın kayıtlı. Önce e-postandaki doğrulama bağlantısını aç.",
      "ანგარიში რეგისტრირებულია. ჯერ ელფოსტაში დადასტურების ბმული გახსენი.",
    ],
    emailLinkError: [
      "E-poçt keçidi açılmadı və ya vaxtı bitib. Yeni məktub istə.",
      "E-posta bağlantısı açılamadı veya süresi doldu. Yeni e-posta iste.",
      "ელფოსტის ბმული ვერ გაიხსნა ან ვადა გაუვიდა. მოითხოვე ახალი წერილი.",
    ],
    forgotPassword: [
      "Şifrəni unutmusan?",
      "Şifreni mi unuttun?",
      "პაროლი დაგავიწყდა?",
    ],
    resendEmail: [
      "Təsdiq məktubunu yenidən göndər",
      "Doğrulama e-postasını yeniden gönder",
      "დადასტურების წერილის ხელახლა გაგზავნა",
    ],
    sendEmail: ["Məktub göndər", "E-posta gönder", "წერილის გაგზავნა"],
    recoverySent: [
      "Bu ünvanda hesab varsa, şifrəni yeniləmək üçün e-poçt gələcək.",
      "Bu adreste hesap varsa şifre yenileme e-postası gelecek.",
      "თუ ამ მისამართზე ანგარიში არსებობს, პაროლის აღდგენის წერილს მიიღებ.",
    ],
    newPassword: ["Yeni şifrə", "Yeni şifre", "ახალი პაროლი"],
    emailRateLimit: [
      "E-poçt limiti dolub. Bir az gözləyib yenidən cəhd et.",
      "E-posta sınırına ulaşıldı. Biraz bekleyip tekrar dene.",
      "ელფოსტის ლიმიტი ამოიწურა. ცოტა მოიცადე და ხელახლა სცადე.",
    ],
    guestRateLimit: [
      "Bu şəbəkədən çox sayda yeni qonaq giriş edib. Mövcud hesabınla daxil ol və ya müəllimə xəbər ver.",
      "Bu ağdan çok fazla yeni misafir giriş yaptı. Mevcut hesabınla giriş yap veya öğretmenine haber ver.",
      "ამ ქსელიდან ბევრი ახალი სტუმარი შემოვიდა. შედი არსებული ანგარიშით ან შეატყობინე მასწავლებელს.",
    ],
    emailDeliveryError: [
      "Təsdiq məktubunu göndərmək mümkün olmadı. E-poçt ünvanını yoxla və bir az sonra yenidən cəhd et.",
      "Doğrulama e-postası gönderilemedi. Adresi kontrol edip biraz sonra tekrar dene.",
      "დადასტურების წერილი ვერ გაიგზავნა. შეამოწმე მისამართი და მოგვიანებით სცადე.",
    ],
    codeLogin: [
      "E-poçt kodu ilə daxil ol",
      "E-posta koduyla giriş yap",
      "ელფოსტის კოდით შესვლა",
    ],
    sendCode: ["Kod göndər", "Kod gönder", "კოდის გაგზავნა"],
    emailCode: ["6 rəqəmli kod", "6 haneli kod", "6-ნიშნა კოდი"],
    verifyCode: ["Kodu təsdiqlə", "Kodu doğrula", "კოდის დადასტურება"],
    resendCode: ["Yeni kod göndər", "Yeni kod gönder", "ახალი კოდის გაგზავნა"],
    changeEmail: ["E-poçtu dəyiş", "E-postayı değiştir", "ელფოსტის შეცვლა"],
    codeEmailHint: [
      "Kodu bu e-poçta göndərdik",
      "Kodu şu e-posta adresine gönderdik",
      "კოდი გავაგზავნეთ ამ მისამართზე",
    ],
    emailCodeSent: [
      "Məktubdakı 6 rəqəmli kodu bura yaz.",
      "E-postadaki 6 haneli kodu buraya yaz.",
      "შეიყვანე წერილში მოცემული 6-ნიშნა კოდი.",
    ],
    invalidEmailCode: [
      "Kod yanlışdır və ya vaxtı bitib. Yenidən yoxla və ya yeni kod istə.",
      "Kod hatalı veya süresi dolmuş. Tekrar kontrol et veya yeni kod iste.",
      "კოდი არასწორია ან ვადაგასულია. შეამოწმე ან მოითხოვე ახალი კოდი.",
    ],
    bonus: ["Bonus sual · 2×", "Bonus soru · 2×", "ბონუს კითხვა · 2×"],
    duplicate: ["Surətini yarat", "Çoğalt", "დუბლირება"],
    firstQuizBadge: [
      "İlk quiz tamamlandı",
      "İlk quiz tamamlandı",
      "პირველი ვიქტორინა დასრულდა",
    ],
    roomAnalysis: ["Sual təhlili", "Soru analizi", "კითხვების ანალიზი"],
    averageScore: ["Orta bal", "Ortalama puan", "საშუალო ქულა"],
    averageTime: [
      "Orta cavab vaxtı",
      "Ortalama yanıt süresi",
      "პასუხის საშუალო დრო",
    ],
    accuracy: [
      "Düzgün cavab faizi",
      "Doğru yanıt oranı",
      "სწორი პასუხების წილი",
    ],
    searchPlayers: ["Oyunçu axtar", "Oyuncu ara", "მოთამაშის ძებნა"],
    waitingAnswer: ["Cavab gözlənilir", "Yanıt bekleniyor", "პასუხის მოლოდინი"],
    previousAvatar: ["Əvvəlki avatar", "Önceki avatar", "წინა ავატარი"],
    nextAvatar: ["Növbəti avatar", "Sonraki avatar", "შემდეგი ავატარი"],
    avatarFrame: ["Avatar çərçivəsi", "Avatar çerçevesi", "ავატარის ჩარჩო"],
    plain: ["Sadə", "Sade", "სადა"],
    lavender: ["Lavanda", "Lavanta", "ლავანდა"],
    amber: ["Kəhrəba", "Kehribar", "ქარვა"],
    aurora: ["Qütb işığı", "Kutup ışığı", "პოლარული ნათება"],
    quizHistory: [
      "Quiz tarixçəsi",
      "Quiz geçmişi",
      "ვიქტორინების ისტორია",
    ],
    exportResults: [
      "Nəticələri ixrac et",
      "Sonuçları dışa aktar",
      "შედეგების ექსპორტი",
    ],
    scoreSystem: ["Bal sistemi", "Puan sistemi", "ქულების სისტემა"],
    sound: ["Səs", "Ses", "ხმა"],
    music: ["Musiqi", "Müzik", "მუსიკა"],
    effects: ["Səs effektləri", "Ses efektleri", "ხმოვანი ეფექტები"],
    mute: ["Səsi söndür", "Sesi kapat", "ხმის გამორთვა"],
    connected: ["Qoşulub", "Bağlı", "დაკავშირებული"],
    skipPodium: ["Animasiyanı keç", "Animasyonu geç", "ანიმაციის გამოტოვება"],
    showRankings: ["Tam sıralama", "Tam sıralama", "სრული რეიტინგი"],
    disconnected: ["Bağlantı kəsilib", "Bağlantı kesildi", "კავშირი გაწყდა"],
    chooseSubject: [
      "Başlamaq üçün fənn seç",
      "Başlamak için ders seç",
      "დასაწყებად აირჩიე საგანი",
    ],
    chooseGrade: [
      "Davam etmək üçün sinif seç",
      "Devam etmek için sınıf seç",
      "გასაგრძელებლად აირჩიე კლასი",
    ],
    chooseYear: [
      "Davam etmək üçün imtahan ili seç",
      "Devam etmek için sınav yılı seç",
      "გასაგრძელებლად აირჩიე გამოცდის წელი",
    ],
    starting: ["Oyun başlayır", "Oyun başlıyor", "თამაში იწყება"],
    questionLoading: [
      "Sual yüklənir…",
      "Soru yükleniyor…",
      "კითხვა იტვირთება…",
    ],
    sending: ["Cavab göndərilir…", "Cevap gönderiliyor…", "პასუხი იგზავნება…"],
    podium: ["İlk üç oyunçu", "İlk üç oyuncu", "საუკეთესო სამი მოთამაშე"],
    join: ["PIN ilə qoşul", "PIN ile katıl", "PIN-ით შესვლა"],
    enterPin: ["Otaq PIN-i", "Oda PIN’i", "ოთახის PIN-კოდი"],
    continue: ["Davam et", "Devam et", "გაგრძელება"],
    home: ["Ana səhifə", "Ana sayfa", "მთავარი"],
    practice: ["Özünü sına", "Kendini Dene", "გამოსცადე თავი"],
    sezAcLesson: [
      "SezAc-da dərsə bax",
      "SezAc’ta dersi aç",
      "გაკვეთილის გახსნა SezAc-ში",
    ],
    sezAcPending: [
      "SezAc-ın təhlükəsiz bağlantısı hazırlanır. Dərs keçidi müvəqqəti bağlıdır.",
      "SezAc'ın güvenli bağlantısı hazırlanıyor. Ders bağlantısı geçici olarak kapalı.",
      "SezAc-ის უსაფრთხო კავშირი მზადდება. გაკვეთილის ბმული დროებით მიუწვდომელია.",
    ],
    practiceHint: [
      "Öz sürətinlə sualları həll et.",
      "Soruları kendi hızında çöz.",
      "უპასუხე კითხვებს შენს ტემპში.",
    ],
    login: ["Daxil ol", "Giriş yap", "შესვლა"],
    panel: ["Panel", "Panel", "მართვის პანელი"],
    signup: ["Qeydiyyatdan keç", "Kayıt ol", "რეგისტრაცია"],
    google: ["Google ilə daxil ol", "Google ile giriş yap", "Google-ით შესვლა"],
    email: ["E-poçt", "E-posta", "ელფოსტა"],
    password: ["Şifrə", "Şifre", "პაროლი"],
    emailSent: [
      "Qeydiyyatı təsdiqləmək üçün e-poçtunu yoxla.",
      "Kaydı doğrulamak için e-postanı kontrol et.",
      "რეგისტრაციის დასადასტურებლად შეამოწმე ელფოსტა.",
    ],
    oauthError: [
      "Giriş tamamlanmadı. Yenidən cəhd et.",
      "Giriş tamamlanmadı. Tekrar dene.",
      "შესვლა ვერ დასრულდა. ხელახლა სცადე.",
    ],
    authError: [
      "Giriş məlumatlarını yoxla və yenidən cəhd et.",
      "Giriş bilgilerini kontrol edip tekrar dene.",
      "შეამოწმე შესვლის მონაცემები და ხელახლა სცადე.",
    ],
    logout: ["Çıxış", "Çıkış yap", "გასვლა"],
    name: ["Görünən ad", "Görünen ad", "საჩვენებელი სახელი"],
    profile: ["Profil", "Profil", "პროფილი"],
    avatar: ["Avatar", "Avatar", "ავატარი"],
    eraser: ["Raven", "Raven", "Raven"],
    calculator: ["Kairo", "Kairo", "Kairo"],
    globe: ["Zyne", "Zyne", "Zyne"],
    compass: ["Kompas", "Pusula", "კომპასი"],
    telescope: ["Raket", "Roket", "რაკეტა"],
    pen: ["Lynx", "Lynx", "Lynx"],
    lamp: ["Velis", "Velis", "Velis"],
    knight: ["Şahmat atı", "Satranç atı", "ჭადრაკის მხედარი"],
    book: ["Orion", "Orion", "Orion"],
    save: ["Yadda saxla", "Kaydet", "შენახვა"],
    saved: ["Yadda saxlanıldı.", "Kaydedildi.", "შენახულია."],
    developer: ["Tərtibatçı", "Geliştirici", "დეველოპერი"],
    language: ["Dil", "Dil", "ენა"],
    soundMuted: ["Səs bağlıdır", "Ses kapalı", "ხმა გამორთულია"],
    soundActive: ["Səs açıqdır", "Ses açık", "ხმა ჩართულია"],
    dark: ["Tünd rejim", "Koyu tema", "მუქი თემა"],
    light: ["Açıq rejim", "Açık tema", "ღია თემა"],
    missingConfig: [
      "Supabase bağlantısı qurulmayıb. Quraşdırma təlimatı README-dədir.",
      "Supabase bağlantısı kurulmamış. Kurulum adımları README’de.",
      "Supabase კავშირი არ არის დაყენებული. ინსტრუქცია მოცემულია README-ში.",
    ],
    pinError: [
      "Otaq tapılmadı və ya cəhd limiti doldu. PIN-i yoxlayıb bir dəqiqə sonra cəhd et.",
      "Oda bulunamadı veya deneme sınırı doldu. PIN’i kontrol edip bir dakika sonra dene.",
      "ოთახი ვერ მოიძებნა ან ცდების ლიმიტი ამოიწურა. შეამოწმე PIN და სცადე ერთ წუთში.",
    ],
    forbidden: [
      "Bu əməliyyata icazən yoxdur. Hesabını və otaq üzvlüyünü yoxla.",
      "Bu işlem için yetkin yok. Hesabını ve oda üyeliğini kontrol et.",
      "ამ მოქმედების ნებართვა არ გაქვს. შეამოწმე ანგარიში და ოთახის წევრობა.",
    ],
    network: [
      "Əməliyyat tamamlanmadı. Bağlantını yoxla və yenidən cəhd et.",
      "İşlem tamamlanmadı. Bağlantıyı kontrol edip tekrar dene.",
      "მოქმედება ვერ დასრულდა. შეამოწმე კავშირი და ხელახლა სცადე.",
    ],
    loading: ["Yüklənir…", "Yükleniyor…", "იტვირთება…"],
    retry: ["Yenidən cəhd et", "Tekrar dene", "ხელახლა სცადე"],
    guest: ["Qonaq", "Misafir", "სტუმარი"],
    lobby: [
      "Otaq sahibinin quizə başlaması gözlənilir…",
      "Öğretmenin quizi başlatması bekleniyor…",
      "დაელოდე, სანამ მასწავლებელი დაიწყებს ვიქტორინას…",
    ],
    answered: ["Cavab qəbul edildi", "Cevabın alındı", "პასუხი მიღებულია"],
    expired: ["Vaxt bitdi", "Süre doldu", "დრო ამოიწურა"],
    closed: ["Otaq bağlandı.", "Oda kapatıldı.", "ოთახი დაიხურა."],
    results: ["Nəticələr", "Sonuçlar", "შედეგები"],
    score: ["Bal", "Puan", "ქულა"],
    rank: ["Sıra", "Sıra", "ადგილი"],
    answer: ["Cavabın", "Cevabın", "შენი პასუხი"],
    correct: ["Düzgün cavab", "Doğru cevap", "სწორი პასუხი"],
    blank: ["Cavabsız", "Boş", "უპასუხო"],
    wrong: ["Səhv", "Yanlış", "არასწორი"],
    explanation: ["İzah", "Açıklama", "განმარტება"],
    teacherApply: [
      "Müəllim müraciəti",
      "Öğretmen başvurusu",
      "მასწავლებლის განაცხადი",
    ],
    fullName: ["Ad və soyad", "Ad ve soyad", "სახელი და გვარი"],
    school: ["Məktəb", "Okul", "სკოლა"],
    schoolEmail: [
      "Məktəb e-poçtu (istəyə bağlı)",
      "Okul e-postası (isteğe bağlı)",
      "სკოლის ელფოსტა (არასავალდებულო)",
    ],
    pending: ["Gözləmədə", "Beklemede", "განხილვის მოლოდინში"],
    approved: ["Təsdiqlənib", "Onaylandı", "დამტკიცებულია"],
    rejected: ["Rədd edilib", "Reddedildi", "უარყოფილია"],
    revoked: ["Yetki ləğv edilib", "Yetki kaldırıldı", "უფლება გაუქმებულია"],
    approve: ["Təsdiqlə", "Onayla", "დამტკიცება"],
    reject: ["Rədd et", "Reddet", "უარყოფა"],
    revoke: ["Yetkini ləğv et", "Yetkiyi kaldır", "უფლების გაუქმება"],
    applications: ["Müraciətlər", "Başvurular", "განაცხადები"],
    activeRooms: ["Aktiv otaqlar", "Aktif odalar", "აქტიური ოთახები"],
    online: [
      "Son 25 saniyədə qoşulu iştirakçılar",
      "Son 25 saniyede bağlı katılımcılar",
      "ბოლო 25 წამში აქტიური მონაწილეები",
    ],
    quizzes: ["Quizlərim", "Quizlerim", "ჩემი ვიქტორინები"],
    rooms: ["Otaqlarım", "Odalarım", "ჩემი ოთახები"],
    newQuiz: ["Quiz yarat", "Quiz oluştur", "ახალი ვიქტორინა"],
    title: ["Başlıq", "Başlık", "სათაური"],
    openRoom: ["Otaq aç", "Oda aç", "ოთახის გახსნა"],
    cancelRoom: ["Otağı bağla", "Odayı kapat", "ოთახის დახურვა"],
    cancel: ["Ləğv et", "Vazgeç", "გაუქმება"],
    confirmClose: [
      "Otağı bağlamaq istəyirsən?",
      "Odayı kapatmak istiyor musun?",
      "გსურს ოთახის დახურვა?",
    ],
    open: ["Aç", "Aç", "გახსნა"],
    edit: ["Düzəliş et", "Düzenle", "რედაქტირება"],
    preview: ["Önizlə", "Önizle", "წინასწარი ნახვა"],
    library: ["Sual bankı", "Soru havuzu", "კითხვების ბანკი"],
    add: ["Sual əlavə et", "Soru ekle", "კითხვის დამატება"],
    remove: ["Çıxar", "Çıkar", "ამოღება"],
    up: ["Yuxarı", "Yukarı", "ზემოთ"],
    down: ["Aşağı", "Aşağı", "ქვემოთ"],
    question: ["Sual", "Soru", "კითხვა"],
    image: [
      "Şəkil URL-i (HTTPS)",
      "Görsel URL’si (HTTPS)",
      "სურათის URL (HTTPS)",
    ],
    seconds: ["Saniyə", "Saniye", "წამი"],
    participants: ["İştirakçılar", "Katılımcılar", "მონაწილეები"],
    start: ["Başlat", "Başlat", "დაწყება"],
    previous: ["Əvvəlki", "Önceki", "წინა"],
    next: ["Növbəti", "Sonraki", "შემდეგი"],
    finish: ["Bitir", "Bitir", "დასრულება"],
    topWrong: [
      "Ən çox səhv edilən 3 sual",
      "En çok yanlış yapılan 3 soru",
      "3 კითხვა ყველაზე მეტი შეცდომით",
    ],
    subject: ["Fənn", "Ders", "საგანი"],
    math: ["Riyaziyyat", "Matematik", "მათემატიკა"],
    georgian: ["Gürcü dili", "Gürcüce", "ქართული ენა"],
    english: ["İngilis dili", "İngilizce", "ინგლისური ენა"],
    yearPath: [
      "Keçmiş imtahan sualları",
      "Çıkmış Sorular",
      "წინა გამოცდების კითხვები",
    ],
    levelPath: ["Səviyyəyə görə", "Seviyeye Göre", "დონის მიხედვით"],
    year: ["NAEC ili", "NAEC yılı", "NAEC-ის წელი"],
    variant: ["Variant", "Varyant", "ვარიანტი"],
    grade: ["Sinif", "Sınıf", "კლასი"],
    topic: ["Mövzu", "Konu", "თემა"],
    difficulty: ["Çətinlik", "Zorluk", "სირთულე"],
    easy: ["Asan", "Kolay", "მარტივი"],
    normal: ["Orta", "Normal", "საშუალო"],
    hard: ["Çətin", "Zor", "რთული"],
    mixed: ["Qarışıq", "Karışık", "შერეული"],
    all: ["Hamısı", "Tümü", "ყველა"],
    unavailable: ["Hazır deyil", "Hazır değil", "მზად არ არის"],
    empty: [
      "Bu seçimdə sual yoxdur.",
      "Bu seçimde soru yok.",
      "ამ არჩევანში კითხვები არ არის.",
    ],
    noItems: [
      "Hələ heç nə yoxdur.",
      "Henüz kayıt yok.",
      "ჩანაწერები ჯერ არ არის.",
    ],
    select: ["Seç", "Seç", "არჩევა"],
    demo: ["Demo", "Demo", "დემო"],
    official: ["Rəsmi sual", "Resmî soru", "ოფიციალური კითხვა"],
    adapted: [
      "Mənbədən uyğunlaşdırılıb",
      "Kaynaktan uyarlandı",
      "წყაროდან ადაპტირებულია",
    ],
    original: ["Orijinal sual", "Özgün soru", "ორიგინალური კითხვა"],
    source: ["Mənbə", "Kaynak", "წყარო"],
    translation: [
      "Yoxlanılmış tərcümə",
      "Kontrol edilmiş çeviri",
      "შემოწმებული თარგმანი",
    ],
    originalLanguage: ["Orijinal dil", "Orijinal dil", "ორიგინალის ენა"],
    en: ["İngiliscə", "İngilizce", "ინგლისური"],
    numbers: ["Ədədlər", "Sayılar", "რიცხვები"],
    geometry: ["Həndəsə", "Geometri", "გეომეტრია"],
    algebra: ["Cəbr", "Cebir", "ალგებრა"],
    grammar: ["Qrammatika", "Dil bilgisi", "გრამატიკა"],
    vocabulary: ["Söz ehtiyatı", "Kelime bilgisi", "ლექსიკა"],
    roomChanged: [
      "Otağın vəziyyəti dəyişib. Məlumat yenilənir.",
      "Oda durumu değişti. Bilgiler güncelleniyor.",
      "ოთახის მდგომარეობა შეიცვალა. მონაცემები ახლდება.",
    ],
    invalidQuiz: [
      "1–100 sual əlavə et və hər sualın məlumatlarını yoxla.",
      "1–100 soru ekle ve her sorunun bilgilerini kontrol et.",
      "დაამატე 1–100 კითხვა და შეამოწმე თითოეული მათგანის მონაცემები.",
    ],
    invalidEmail: [
      "Məktəb e-poçtunu yoxla.",
      "Okul e-postasını kontrol et.",
      "შეამოწმე სკოლის ელფოსტა.",
    ],
    invalidChoice: [
      "Etibarlı cavab seç.",
      "Geçerli bir şık seç.",
      "აირჩიე სწორი ფორმატის პასუხი.",
    ],
    time: ["Qalan vaxt", "Kalan süre", "დარჩენილი დრო"],
    durationHint: ["5–600 saniyə", "5–600 saniye", "5–600 წამი"],
    signupHint: ["Ən az 8 simvol", "En az 8 karakter", "მინიმუმ 8 სიმბოლო"],
  };
function translate(e, E) {
  return (
    languages[E] ?? dictionary[E]?.[Object.keys(languages).indexOf(e)] ?? E
  );
}
const preferences = {
    language: Object.hasOwn(languages, localStorage.getItem("quiz-language"))
      ? localStorage.getItem("quiz-language")
      : "az",
    theme: ["dark", "light"].includes(localStorage.getItem("quiz-theme"))
      ? localStorage.getItem("quiz-theme")
      : null,
  },
  darkQuery = matchMedia("(prefers-color-scheme: dark)"),
  currentTheme = () =>
    preferences.theme ?? (darkQuery.matches ? "dark" : "light"),
  label = (e) => translate(preferences.language, e),
  letters = ["A", "B", "C", "D"],
  escapeHtml = (e) =>
    String(e ?? "").replace(
      /[&<>"']/g,
      (E) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[E],
    );
function applyPreferences() {
  ((document.documentElement.dataset.theme = currentTheme()),
    (document.documentElement.lang = preferences.language));
}
darkQuery.addEventListener("change", applyPreferences);
function mathText(e) {
  return String(e ?? "")
    .split(/(\$[^$\n]+\$)/g)
    .map((E, t) =>
      t % 2
        ? katex.renderToString(E.slice(1, -1), {
            throwOnError: !1,
            trust: !1,
            maxExpand: 100,
            maxSize: 10,
          })
        : escapeHtml(E),
    )
    .join("");
}
function secureLink(e) {
  try {
    return new URL(e).protocol === "https:" ? escapeHtml(e) : "";
  } catch {
    return "";
  }
}
function button(e, E, t = "", a = "") {
  const symbol = v3 ? ({"editor-add":"+ ","editor-remove":"− "}[E] ?? "") : "";
  return `<button type="button" class="${t}" data-action="${E}" ${a}>${symbol}${escapeHtml(label(e))}</button>`;
}
const link = (e, E, t = "") =>
    `<a class="${t}" href="#/${E}">${escapeHtml(label(e))}</a>`,
  placeholder = (e = "noItems") =>
    e === "loading"
      ? `<p class="muted loading-state" role="status">${label(e)}</p><div class="sm-skeleton skeleton" aria-hidden="true"></div><div class="sm-skeleton skeleton short" aria-hidden="true"></div>`
      : `<p class="muted">${label(e)}</p>`,
  heading = (e) => `<h1>${label(e)}</h1>`;
function selected(){
  return signedIn() ? account.profile || {avatar:"globe"} : guestProfile();
}
function avatarMarkup(key, frame = "plain", cue = "", look, full = !!cue) {
  const self = page==="room" && roomState ? roomState : selected();
  if (!Object.hasOwn(legacyIcons,key)) key=resolveKey(key);
  const style=clean(key,look ?? (self.avatar===key ? self.look : {}));
  // During live play use the poster. Both cues and custom portrait snapshots start WebGL.
  const posterOnly = page === "room" && roomState?.phase !== "finished";
  const attr=!posterOnly && Object.keys(style).length ? "data-look='"+JSON.stringify(style)+"'" : "";
  const active = !posterOnly && modelFor(key);
  const legacy = Object.hasOwn(legacyIcons, key) ? legacyIcons[key] : "";
  return `<span class="avatar" ${attr} data-frame="${escapeHtml(frame)}" data-character="${escapeHtml(key)}" ${full ? "data-full" : ""} role="img" aria-label="${escapeHtml(label(key))}" ${active && cue ? 'data-cue="' + cue + '"' : ""}>${artwork(key,full) || legacy}</span>`;
}
function input(e, E, t = "", a = "") {
  return `<label>${label(e)}<input name="${E}" value="${escapeHtml(t)}" ${a}></label>`;
}
function textarea(e, E, t, a = "") {
  return `<label>${label(e)}<textarea name="${E}" ${a}>${escapeHtml(t)}</textarea></label>`;
}
function option(e, E, t, a = !1) {
  return `<option value="${escapeHtml(e)}" ${e === t ? "selected" : ""} ${a ? "disabled" : ""}>${escapeHtml(E)}</option>`;
}
const select = (e, E, t, a = "") =>
    `<label>${label(e)}<select name="${E}" ${a}>${t.join("")}</select></label>`,
  submit = (e) => `<button class="primary" type="submit">${label(e)}</button>`,
  card = (e, E = "") => `<section class="card ${E}">${e}</section>`;
function feedbackMarkup(e, E = escapeHtml(label(e))) {
  const t = {
    correct: "✓",
    wrong: "×",
    blank: "–",
    answered: "✓",
    sending: "…",
  }[e];
  return `<p class="feedback" data-feedback="${e}" role="status"><span aria-hidden="true">${t}</span>${E}</p>`;
}
const frameKeys = ["plain", "lavender", "amber", "aurora"];
function framePicker(e = "plain") {
  return `<fieldset class="frame-picker"><legend>${label("avatarFrame")}</legend>
    <input type="hidden" name="frame" value="${escapeHtml(e)}">
    <div class="frame-options">${frameKeys
      .map(
        (
          E,
        ) => `<button type="button" data-frame-choice="${E}" aria-pressed="${E === e}">
      <span class="frame-sample" data-frame="${E}" aria-hidden="true"></span><span>${label(E)}</span>
    </button>`,
      )
      .join("")}</div></fieldset>`;
}
function sourceMarkup(e) {
  const E = e?.source;
  if (!E?.kind) return "";
  const t = secureLink(E.url),
    a = [E.year, E.variant, E.number ? "#" + E.number : ""]
      .filter(Boolean)
      .map(escapeHtml)
      .join(" · "),
    n =
      E.language && E.language !== E.originalLanguage
        ? ` · ${label("translation")} (${escapeHtml(label(E.language))}) · ${label("originalLanguage")}: ${escapeHtml(label(E.originalLanguage))}`
        : "";
  return `<div class="source">${label(E.kind)}${a ? " · " + a : ""}${n}
    ${t ? ` · <a href="${t}" rel="noopener noreferrer" target="_blank">${label("source")}</a>` : ""}</div>`;
}
function promptMarkup(e) {
  const E = secureLink(e?.image);
  return `${e?.bonus && !(v3 && legacy) ? `<span class="bonus-sticker" aria-label="${label("bonus")}">2×</span>` : ""}${sourceMarkup(e)}<div class="prompt">${mathText(e?.text)}</div>
    ${E ? `<img class="question-image" src="${E}" alt="${label("question")}" referrerpolicy="no-referrer">` : ""}`;
}
function choices(e, E, t, a) {
  return `<div class="choices">${e.options
    .map(
      (
        n,
        o,
      ) => `<button type="button" class="choice ${o === E ? "selected" : ""}" aria-pressed="${o === E}"
      data-action="${t}" data-id="${o}" ${a ? "disabled" : ""}><strong>${letters[o]}</strong><span>${mathText(n)}</span></button>`,
    )
    .join("")}</div>`;
}
function reviewMarkup(e) {
  return e
    .map(
      (
        { question: E, correct: t, choice: a, explanation: n, position: o },
        r,
      ) =>
        card(
          `<small>${label("question")} ${o ?? r + 1}</small>${promptMarkup(E)}
    ${feedbackMarkup(a == null ? "blank" : a === t ? "correct" : "wrong")}
    <p>${label("answer")} · ${a == null ? label("blank") : mathText(E.options[a])}</p>
    <p>${label("correct")} · ${mathText(E.options[t])}</p>
    ${n ? `<details class="explanation"><summary>${label("explanation")}</summary><div class="detail">${mathText(n)}</div></details>` : ""}`,
          "result-review",
        ),
    )
    .join("");
}
const examArchive = JSON.parse(
    '[{"id":"naec-2024-georgian-language-literature-ka-standard-i","subject":"georgian","year":2024,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-standard-ii","subject":"georgian","year":2024,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-standard-iii","subject":"georgian","year":2024,"language":"ka","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20III%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-standard-iv","subject":"georgian","year":2024,"language":"ka","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20IV%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-standard-v","subject":"georgian","year":2024,"language":"ka","variant":"V","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20V%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-georgian-language-literature-ka-additional-unlabeled","subject":"georgian","year":2024,"language":"ka","variant":null,"session":"additional","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98%20%E1%83%93%E1%83%90%20%E1%83%99%E1%83%A0%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%98%E1%83%A3%E1%83%9B%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-foreign-languages-en-standard-i","subject":"english","year":2024,"language":"en","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%201.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V1.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-standard-ii","subject":"english","year":2024,"language":"en","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%202.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V2.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-standard-iii","subject":"english","year":2024,"language":"en","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%203.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V3.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-standard-iv","subject":"english","year":2024,"language":"en","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%204.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V4.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-standard-v","subject":"english","year":2024,"language":"en","variant":"V","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%205.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%98%E1%83%A1%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20ABIT%202024%20V5.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-foreign-languages-en-additional-unlabeled","subject":"english","year":2024,"language":"en","variant":null,"session":"additional","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90%29.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90%20-%20%E1%83%A1%E1%83%AC%E1%83%9D%E1%83%A0%E1%83%98%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9B%E1%83%9D%E1%83%A1%E1%83%9B%E1%83%94%E1%83%9C%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%90%E1%83%95%E1%83%90%E1%83%A0%E1%83%AF%E1%83%98%E1%83%A8%E1%83%9D%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A9%E1%83%90%E1%83%9C%E1%83%90%E1%83%AC%E1%83%94%E1%83%A0%E1%83%98%20%28%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90%29.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20%282%29.pdf"]},{"id":"naec-2024-mathematics-ka-standard-i","subject":"math","year":2024,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90%201.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20-%20I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-mathematics-ka-standard-ii","subject":"math","year":2024,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90%202.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20-%20II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2024-mathematics-ka-additional-unlabeled","subject":"math","year":2024,"language":"ka","variant":null,"session":"additional","paper":"https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-24/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202024%20-%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%20-%20III%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-standard-i","subject":"georgian","year":2025,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%201.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-standard-ii","subject":"georgian","year":2025,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%202.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-standard-iii","subject":"georgian","year":2025,"language":"ka","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%203.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-standard-iv","subject":"georgian","year":2025,"language":"ka","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%204.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-foreign-languages-en-standard-i","subject":"english","year":2025,"language":"en","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%201.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20V1.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]},{"id":"naec-2025-foreign-languages-en-standard-ii","subject":"english","year":2025,"language":"en","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%202.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20V2.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]},{"id":"naec-2025-foreign-languages-en-standard-iii","subject":"english","year":2025,"language":"en","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%203.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20V3.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]},{"id":"naec-2025-foreign-languages-en-standard-iv","subject":"english","year":2025,"language":"en","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%204.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20V4.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]},{"id":"naec-2025-mathematics-ka-standard-i","subject":"math","year":2025,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/Version_1_2025.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2025.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-mathematics-ka-standard-ii","subject":"math","year":2025,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/Version_2_2025.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2025.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-mathematics-ka-additional-unlabeled","subject":"math","year":2025,"language":"ka","variant":null,"session":"additional","paper":"https://www.naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2025%20%281%29.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-georgian-language-literature-ka-standard-i","subject":"georgian","year":2026,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%201.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-georgian-language-literature-ka-standard-ii","subject":"georgian","year":2026,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20-%20%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%202.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-georgian-language-literature-ka-standard-iii","subject":"georgian","year":2026,"language":"ka","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/III%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%203.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-georgian-language-literature-ka-standard-iv","subject":"georgian","year":2026,"language":"ka","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/IV%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98/%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%204.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-foreign-languages-en-standard-i","subject":"english","year":2026,"language":"en","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9E%E1%83%98%E1%83%A0%E1%83%95%E1%83%94%E1%83%9A%E1%83%98%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20I%29%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20-%20V1.mp3"],"rubrics":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"]},{"id":"naec-2026-foreign-languages-en-standard-ii","subject":"english","year":2026,"language":"en","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9B%E1%83%94%E1%83%9D%E1%83%A0%E1%83%94%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%E1%83%A1%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20II%29%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG-%20V2.mp3"],"rubrics":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"]},{"id":"naec-2026-foreign-languages-en-standard-iii","subject":"english","year":2026,"language":"en","variant":"III","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9B%E1%83%94%E1%83%A1%E1%83%90%E1%83%9B%E1%83%94%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20III%29%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20-%20V3.mp3"],"rubrics":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"]},{"id":"naec-2026-foreign-languages-en-standard-iv","subject":"english","year":2026,"language":"en","variant":"IV","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%9B%E1%83%94%E1%83%9D%E1%83%97%E1%83%AE%E1%83%94%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98.pdf","scoring":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%28%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98%20IV%29%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/ENG%20-V4.mp3"],"rubrics":["https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%98/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"]},{"id":"naec-2026-mathematics-ka-standard-i","subject":"math","year":2026,"language":"ka","variant":"I","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/Version_1_2026.pdf","scoring":["https://www.naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/I%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2026.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2026-mathematics-ka-standard-ii","subject":"math","year":2026,"language":"ka","variant":"II","session":"standard","paper":"https://naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/Version_2_2026.pdf","scoring":["https://www.naec.ge/uploads/postData/2026/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%94%E1%83%91%E1%83%98/%E1%83%9B%E1%83%90%E1%83%97%E1%83%94%E1%83%9B%E1%83%90%E1%83%A2%E1%83%98%E1%83%99%E1%83%90/II%20%E1%83%95%E1%83%90%E1%83%A0%E1%83%98%E1%83%90%E1%83%9C%E1%83%A2%E1%83%98_%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90_2026.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-georgian-language-literature-ka-additional-unlabeled","subject":"georgian","year":2025,"language":"ka","variant":null,"session":"additional","paper":"https://www.naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A5%E1%83%90%E1%83%A0%E1%83%97%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90%20%E1%83%93%E1%83%90%20%E1%83%9A%E1%83%98%E1%83%A2%E1%83%94%E1%83%A0%E1%83%90%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%90%20-%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90.pdf"],"audio":[],"rubrics":[]},{"id":"naec-2025-foreign-languages-en-additional-unlabeled","subject":"english","year":2025,"language":"en","variant":null,"session":"additional","paper":"https://www.naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%98%E1%83%9C%E1%83%92%E1%83%9A%E1%83%98%E1%83%A1%E1%83%A3%E1%83%A0%E1%83%98%20-%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.pdf","scoring":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%E1%83%9E%E1%83%90%E1%83%A1%E1%83%A3%E1%83%AE%E1%83%94%E1%83%91%E1%83%98.pdf"],"audio":["https://www.naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/ENG%20ABIT%202025%20%20%E1%83%93%E1%83%90%E1%83%9B%E1%83%90%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%E1%83%97%E1%83%98%20%E1%83%A1%E1%83%94%E1%83%A1%E1%83%98%E1%83%90.mp3"],"rubrics":["https://naec.ge/uploads/postData/20-25/%E1%83%90%E1%83%91%E1%83%98%E1%83%A2%E1%83%A3%E1%83%A0%E1%83%98%E1%83%94%E1%83%9C%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%20-%20%E1%83%92%E1%83%90%E1%83%9B%E1%83%9D%E1%83%A7%E1%83%94%E1%83%9C%E1%83%94%E1%83%91%E1%83%A3%E1%83%9A%E1%83%98%20%E1%83%A2%E1%83%94%E1%83%A1%E1%83%A2%E1%83%94%E1%83%91%E1%83%98%202025/%E1%83%A3%E1%83%AA%E1%83%AE%E1%83%9D%E1%83%A3%E1%83%A0%E1%83%98%20%E1%83%94%E1%83%9C%E1%83%90/%E1%83%97%E1%83%94%E1%83%9B%E1%83%98%E1%83%A1%20%E1%83%A8%E1%83%94%E1%83%A4%E1%83%90%E1%83%A1%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%A5%E1%83%94%E1%83%9B%E1%83%90%202025.pdf"]}]',
  ),
  pageSize = 100;
function newCatalog(e) {
  return {
    teacher: e,
    data: [],
    path: "level",
    subject: "",
    year: "",
    variant: "",
    grade: "",
    topic: "",
    difficulty: "mixed",
    contentLanguage: "original",
    questionCount: "all",
    items: [],
    chosen: new Set(),
    page: 0,
    pages: 0,
    ready: !1,
  };
}
async function loadCatalog(e) {
  e.data = await rpc("catalog");
  if (legacy)
    for (const row of e.data) {
      if (!row.languages && /^demo-m[1-5]$/.test(row.id))
        row.languages = ["az", "tr", "ka"];
    }
  e.ready = true;
}
const uniqueSorted = (e) =>
    [...new Set(e)].sort((E, t) =>
      String(E).localeCompare(String(t), "en", {
        numeric: !0,
      }),
    ),
  p8 = (e) => uniqueSorted(e.map(String));
function matchedItems(e) {
  return e.subject
    ? e.data.filter(
        (E) =>
          E.subject === e.subject &&
          (e.contentLanguage === "original" ||
            (E.languages ?? [E.language]).includes(e.contentLanguage)) &&
          (e.path === "years"
            ? e.year &&
              String(E.year) === e.year &&
              ["official", "adapted"].includes(E.kind) &&
              (!e.variant || (E.variant ?? "none") === e.variant)
            : e.grade &&
              String(E.grade) === e.grade &&
              (!e.topic || E.topic === e.topic) &&
              (e.difficulty === "mixed" || E.difficulty === e.difficulty)),
      )
    : [];
}
async function filterCatalog(e, E, t) {
  if (E === "questionCount") {
    e.questionCount = t;
    const l = t === "all" ? e.items.length : Number(t);
    e.chosen = new Set(e.items.slice(0, l).map((d) => d.source.id));
    return;
  }
  ((e[E] = t),
    E === "path" && (e.subject = ""),
    (E === "path" || E === "subject") &&
      ((e.year = e.grade = e.topic = e.variant = ""), (e.difficulty = "mixed")),
    E === "grade" && (e.topic = ""),
    E === "year" && (e.variant = ""),
    E !== "page" && (e.page = 0),
    (e.questionCount = "all"));
  const a = matchedItems(e),
    n =
      !e.teacher && e.path === "level" && e.difficulty === "mixed"
        ? mixDifficulty(a)
        : a;
  ((e.count = n.length), (e.pages = Math.ceil(n.length / pageSize)));
  const o = n
      .slice(e.page * pageSize, (e.page + 1) * pageSize)
      .map((l) => l.id),
    r = o.length
      ? await rpc("bank_items", {
          ids: o,
          lang: e.contentLanguage,
          teacher: e.teacher,
        })
      : [];
  ((e.items = r), (e.chosen = new Set(r.map((l) => l.source.id))));
}
function mixDifficulty(e) {
  const E = ["normal", "hard", "easy"].map((t) =>
    e.filter((a) => a.difficulty === t),
  );
  return Array.from(
    {
      length: Math.max(...E.map((t) => t.length)),
    },
    (t, a) => E.flatMap((n) => (n[a] ? [n[a]] : [])),
  ).flat();
}
function catalogView(e) {
  const E = heading(e.teacher ? "library" : "practice");
  if (!e.ready)
    return (
      E + card(e.failed ? button("retry", "retry") : placeholder("loading"))
    );
  const t = e.data.filter((s) => s.subject === e.subject),
    a = t.filter((s) => ["official", "adapted"].includes(s.kind)),
    n = examArchive.filter((s) => s.subject === e.subject),
    o = uniqueSorted(
      a
        .filter((s) => String(s.year) === e.year)
        .map((s) => s.variant || "none"),
    ),
    r = uniqueSorted(
      t.filter((s) => String(s.grade) === e.grade).map((s) => s.topic),
    ),
    l = (s, k, i3, A8 = "select") =>
      select(
        s,
        k,
        [
          ...(A8 ? [option("", label(A8), e[k])] : []),
          ...i3.map(([r3, s3, l3]) => option(r3, s3, e[k], l3)),
        ],
        "data-filter",
      ),
    d = (s) => s.map((k) => [k, label(k)]),
    y = e.items
      .map(
        (
          s,
        ) => `<label class="catalog-item"><input type="checkbox" data-pick="${escapeHtml(s.source.id)}"
    ${e.chosen.has(s.source.id) ? "checked" : ""}><div>${mathText(s.text)}${sourceMarkup(s)}</div></label>`,
      )
      .join(""),
    $ = e.subject
      ? e.path === "years" && !e.year
        ? "chooseYear"
        : e.path === "level" && !e.grade
          ? "chooseGrade"
          : "empty"
      : "chooseSubject",
    b = e.path === "years" && n.filter((s) => String(s.year) === e.year),
    B = (s, k) =>
      `<a href="${escapeHtml(s)}" target="_blank" rel="noopener noreferrer">${label(k)}</a>`,
    e1 = ["az", "tr", "ka", "en"],
    f =
      n.length || t.length
        ? new Set(t.flatMap((s) => s.languages ?? [s.language]))
        : new Set(e1);
  return (
    e.contentLanguage !== "original" && f.add(e.contentLanguage),
    E +
      card(
        `
    <div class="segmented" role="group">
      ${button("levelPath", "catalog-level", e.path === "level" ? "selected" : "", `aria-pressed="${e.path === "level"}"`)}
      ${button("yearPath", "catalog-years", e.path === "years" ? "selected" : "", `aria-pressed="${e.path === "years"}"`)}
    </div><div class="form-grid">
      ${l("subject", "subject", d(["math", "georgian", "english"]))}
      ${
        e.path === "years" && e.subject
          ? l(
              "year",
              "year",
              uniqueSorted([
                "2024",
                "2025",
                "2026",
                ...p8(a.map((s) => s.year)),
              ]).map((s) => [
                s,
                s,
                !n.some((k) => String(k.year) === s) &&
                  !a.some((k) => String(k.year) === s),
              ]),
            )
          : ""
      }
      ${
        o.some((s) => s !== "none") && e.path === "years"
          ? l(
              "variant",
              "variant",
              o.map((s) => [s, s === "none" ? label("blank") : s]),
              "all",
            )
          : ""
      }
      ${
        e.path === "level" && e.subject
          ? l(
              "grade",
              "grade",
              p8(t.map((s) => s.grade)).map((s) => [s, s]),
            )
          : ""
      }
      ${e.path === "level" && e.grade ? l("topic", "topic", d(r), "all") + l("difficulty", "difficulty", d(["mixed", "easy", "normal", "hard"]), null) : ""}
      ${e.path === "level" || a.length ? l("language", "contentLanguage", [["original", label("originalLanguage")], ...e1.filter((s) => f.has(s)).map((s) => [s, label(s)])], null) : ""}
      ${!e.teacher && e.path === "level" && e.items.length ? l("questionCount", "questionCount", [["all", label("all")], ...[5, 10, 15, 20].filter((s) => s < e.items.length).map((s) => [String(s), String(s)]), ["manual", label("customCount"), !0]], null) : ""}
    </div>
    ${
      b?.length
        ? `<section class="naec-documents"><h2>${label("naecDocuments")}</h2>
      <p>${label("naecDocumentsOnly")}</p><ul class="entries">${b
        .map(
          (
            s,
          ) => `<li><strong>${label(s.session === "additional" ? "additionalSession" : "standardSession")}${s.variant ? " · " + escapeHtml(s.variant) : ""} · ${label(s.language)}</strong>
        <div class="source-links">${B(s.paper, "examPaper")}${s.scoring.map((k) => B(k, "examScoring")).join("")}
        ${s.audio.map((k) => B(k, "examAudio")).join("")}${s.rubrics.map((k) => B(k, "examRubric")).join("")}</div></li>`,
        )
        .join("")}</ul></section>`
        : ""
    }
    <div class="catalog-results">${
      y
        ? `<p class="source" role="status">${label("foundQuestions")} · ${e.count}
      <span class="selected-count">${label("selectedQuestions")} · <output data-catalog-picked>${e.chosen.size}</output></span></p>${y}`
        : b?.length
          ? ""
          : `<p class="muted" role="status">${label($)}</p>`
    }</div>
    ${e.items.length ? button("continue", "catalog-continue", "primary", e.chosen.size ? "" : "disabled") : ""}
    ${
      e.pages > 1
        ? `<div class="actions">
      ${button("previous", "catalog-prev", "", e.page === 0 ? "disabled" : "")}
      <span>${e.page + 1} / ${e.pages}</span>
      ${button("next", "catalog-next", "", e.page === e.pages - 1 ? "disabled" : "")}
    </div>`
        : ""
    }
  `,
        e.teacher ? "" : "practice-catalog",
      )
  );
}
function practiceScore(e, E) {
  const t = (o) => (o.bonus ? 2 : 1),
    a = e.reduce((o, r) => o + t(r), 0),
    n = E.reduce((o, r) => o + (r.correct === r.choice ? t(r.question) : 0), 0);
  return a ? (100 * n) / a : 0;
}
const googleIcon = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.2 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.23 5.48-4.75 7.18l7.73 6C44.42 38.04 46.98 31.87 46.98 24.55z"/>
  <path fill="#FBBC05" d="M10.53 28.59A14.41 14.41 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
</svg>`;
let feature = null;
function lineup() {
  const center =
    feature ||
    resolveKey(selected().avatar);
  const index = avatarKeys.indexOf(center);
  const side = (step) => {
    const key =
      avatarKeys[(index + step + avatarKeys.length) % avatarKeys.length];
    return `<button type="button" class="wing" data-side="${step}" aria-label="${label(step === 1 ? "nextAvatar" : "previousAvatar")} · ${label(key)}">${avatarMarkup(key,"plain","",undefined,true)}</button>`;
  };
  return `${side(-1)}<button type="button" class="lead-actor" aria-label="${label(center)}">${avatarMarkup(center, "plain", "select")}</button>${side(1)}
 <div class="cast-control"><button type="button" data-side="-1" aria-label="${label("previousAvatar")}">‹</button><b aria-live="polite">${label(center)}</b><button type="button" data-side="1" aria-label="${label("nextAvatar")}">›</button></div>`;
}
function homeView(e) {
  const [first, ...rest] = label("heroTitle").split(" ");
  return `<section class="classroom">
   <div class="intro"><h1>${first} <br><em>${rest.join(" ")}</em></h1><p>${label(practiceEnabled?"heroHint":"heroHintLive")}</p></div>
   <div class="theatre">
     <svg class="sky" viewBox="0 0 480 360" fill="none" aria-hidden="true">
       <circle cx="239" cy="181" r="150" fill="#dacfff" fill-opacity=".10"/>
       <circle cx="239" cy="181" r="167" stroke="white" stroke-opacity=".16" stroke-dasharray="4 10"/>
       <g stroke="#ece3ff" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
         <path stroke-dasharray="4 8" opacity=".65" d="M295 102q52-50 74-34c24 22-29 32-19 5q3-11 41-22"/>
         <path d="M382 40l65-22-32 52-10-20z" fill="#d8c7ff"/><path d="M404 51l43-33-47 25-18-3" fill="white"/>
         <path d="M55 99l18-19 26 28-37 7zM32 152l10-4m-9-8 6-3" opacity=".65"/>
       </g>
       <path fill="#ffe48a" d="M137 21q3 21 21 24-19 2-21 24-3-21-21-24 18-3 21-24M422 259q2 15 14 16-13 3-14 17-2-14-15-17 13-1 15-16"/>
       <path stroke="#9aefdb" stroke-width="5" stroke-linecap="round" d="M341 116l14-7m-10-3 6 14M58 272l-13-12m0 12 13-12"/>
     </svg>
     <div class="lineup">${lineup()}</div>
   </div>
   <form data-form="pin"><label for="room-pin">${label("join")}</label>
   ${lobbySceneEnabled&&signedIn()&&account.profile?roomNicknameInput()+roomNicknameNotice():""}<div class="pin-box"><input id="room-pin" name="pin" aria-label="${label("enterPin")}" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required autocomplete="off" placeholder="000000">
   <button type="submit">${label("continue")}</button></div></form>
  </section>
  <div class="paths${v3 && !practiceEnabled?" quiz-paths":""}">
  ${[
    ...(practiceEnabled ? [["practice", "practice", "practice", "practiceHint"]] : []),
    ["host", "create-room", "openRoom", "hostHint"],
    ...(v3 ? [["practice","create-quiz","newQuiz","createQuizHint"]] : []),
  ]
    .map(
      ([icon, url, titleKey, hint]) =>
        `<a class="path" href="#/${url}"><span class="path-icon">${pathIcons[icon]}</span><div><h2>${label(titleKey)}</h2><p>${label(hint)}</p></div><span class="go" aria-hidden="true">↗</span></a>`,
    )
    .join("")}
  </div>${quizStudioEnabled?link("quizStudio","quiz-studio/home","qs-home-link"):""}${e && !v3 ? link("panel", "panel", "button secondary panel-link") : ""}`;
}
function authView(e, E = "") {
  if (e === "otp-verify")
    return card(
      heading("verifyCode") +
        `<p>${label("codeEmailHint")} <strong>${escapeHtml(E)}</strong></p>
    <form data-form="otp-verify">
      ${input("emailCode", "code", "", 'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required')}
      ${submit("verifyCode")}
    </form><div class="auth-actions">${button("resendCode", "resend-code", "text-button")}${button("changeEmail", "show-otp", "text-button")}</div>`,
      "narrow auth-card",
    );
  const t = e === "signup",
    a = e === "login",
    n = {
      login: "login",
      signup: "signup",
      recovery: "forgotPassword",
      resend: "resendEmail",
      "otp-send": "codeLogin",
    }[e];
  return card(
    `<a class="auth-companion" href="#/profile" aria-label="${label("profile")}">${avatarMarkup(guestProfile().avatar)}</a>` +
      heading(n) +
      `
    ${a || t ? `<button type="button" class="google-button" data-action="google">${googleIcon}${label("google")}</button>` : ""}
    
    ${a && emailOtpEnabled ? button("codeLogin", "show-otp", "secondary") : ""}
    <form data-form="${e}">
      ${input("email", "email", E, 'type="email" required autocomplete="email"')}
      ${a || t ? input("password", "password", "", t ? 'type="password" minlength="8" required autocomplete="new-password" placeholder="' + label("signupHint") + '"' : 'type="password" required autocomplete="current-password"') : ""}
      ${submit(a || t ? n : e === "otp-send" ? "sendCode" : "sendEmail")}
    </form><div class="auth-actions">
      ${a ? button("signup", "show-signup", "text-button") + button("forgotPassword", "show-recovery", "text-button") + button("resendEmail", "show-resend", "text-button") : button("login", "show-login", "text-button")}
    </div>`,
    "narrow auth-card",
  );
}
function passwordView() {
  return card(
    heading("newPassword") +
      `<form data-form="new-password">
    ${input("newPassword", "password", "", 'type="password" minlength="8" required autocomplete="new-password"')}
    ${submit("save")}
  </form>`,
    "narrow auth-card",
  );
}
const competition = competitionViews({label,escapeHtml,button,select,option,card,
  rival:v3 && import.meta.env.VITE_RIVAL==="true"});
let previousRound=null;
const scorePicker=()=>timedEnabled ? select("scoreSystem","mode",[
  option("timed",label("timedMode"),"timed"),option("legacy",label("classicMode"))
]) : "";
function openRoom(quiz_id,room_title,mode,exam){
  if(examEnabled && exam==="on")return rpc("open_exam",{quiz_id,timed_mode:timedEnabled && mode==="timed"});
  const lang=preferences.language;
  if(timedEnabled && mode==="timed")return rpc("open_timed",{quiz_id,room_title,lang});
  return quiz_id ? rpc("open",{quiz_id}) : rpc("open_demo",{room_title,lang});
}
function modeButton(){
  return button(manual?"manualMode":"autoMode","auto-mode",manual?"subtle":"secondary",`aria-pressed="${!manual}"`);
}
function createRoomView(e) {
  const E = e.quizzes.length
    ? `<form data-form="room-saved">
    ${select(
      "chooseQuiz",
      "quiz",
      e.quizzes.map((t) => option(t.id, t.title)),
    )}
    ${scorePicker()}
    ${examEnabled?'<label class="exam-choice"><input type="checkbox" name="exam" aria-describedby="exam-note">'+label("examTitle")+'</label><small id="exam-note">'+label("examNote")+'</small>':""}
    ${submit("openRoom")}
  </form>`
    : placeholder("noQuizzes");
  if(v3) return `<div class="launch-room"><div class="launch-banner"><div>${heading("openRoom")}<p>${label("steps")}</p></div>${avatarMarkup(selected().avatar,"plain","",selected().look,true)}</div>
    <div class="actions">${link("rooms","host-tools","button secondary")}${button("newQuiz","new-quiz","secondary")}</div>
    ${draftsMenu()}
    ${E}
    </div>`;
  return (
    heading("openRoom") +
    (v3 ? `<p>${label("steps")}</p><div class="actions draft-actions">${link("rooms","host-tools","button secondary")}</div>` : "") +
    `<div class="host-grid">
    ${card(`<h2>${label("quizzes")}</h2>${E}${button("newQuiz", "new-quiz", v3 && !e.quizzes.length ? "primary" : "secondary")}`, "menu-card")}
    ${teacherRole() ? card(`<h2>${label("demoRoom")}</h2><p>${label("demoRoomHint")}</p>
      <form data-form="room-demo">${input("title", "title", label("demoRoom"), 'maxlength="100" required')}${scorePicker()}${submit("openDemo")}</form>`) : ""}
  </div>`
  );
}
function roomNicknameNotice(){
  return '<small class="lobby-name-consent">'+escapeHtml(label("roomNicknameConsent"))+'</small>';
}
function roomNicknameInput(){
  return input("roomNickname","roomNickname","",'required maxlength="60" autocomplete="nickname"');
}
function profileView(e = {}, E = false, t = null) {
  const identity=input("name","name",e.name,'required maxlength="60" autocomplete="nickname"')+(E?"":framePicker(e.frame))+(lobbySceneEnabled&&(E||pendingPin)?(E?"":roomNicknameInput())+roomNicknameNotice():"");
  return studioForm(E?guestProfile():e,label,E?"guest":"profile",identity)+
    `<div data-profile-history>${t?historyView(t):""}</div>`;
}
function historyView(e) {
  const E = new Intl.DateTimeFormat(preferences.language, {
    dateStyle: "medium",
  });
  return card(
    `<h2>${label("quizHistory")}</h2>${
      e.length
        ? `
    <div class="history-award"><span aria-hidden="true">✦</span><div><strong>${label("firstQuizBadge")}</strong><small>${label("recentResults")} · ${e.length}</small></div></div>
    <ul class="entries">${e
      .map(
        (t) => `<li>
      <span><strong>${escapeHtml(t.title)}</strong><small>${E.format(new Date(t.created_at))}</small></span>
      <strong class="history-score">${scoreText(t.score, t.scoreVersion)} / ${t.scoreVersion === 3 ? t.total*1000 : t.scoreVersion === 2 ? 100 : t.total}</strong>
    </li>`,
      )
      .join("")}</ul>`
        : `<div class="history-empty"><div aria-hidden="true">${pathIcons.practice}</div>
      <p>${label("historyEmpty")}</p>${practiceEnabled ? link("practice", "practice", "button subtle") : ""}</div>`
    }`,
    "history-card",
  );
}
function studentDashboard(e) {
  if (verifiedHosts) {
    const controls = canHost()
      ? link("openRoom","create-room","button primary") + link("quizzes","host-tools","button secondary") + (quizStudioEnabled?link("quizStudio","quiz-studio/home","button secondary"):"")
      : placeholder("verifyAccount");
    return `<section class="desk host-desk">
      <a class="desk-portrait" href="#/profile/avatar" aria-label="${label("studio")}">${avatarMarkup(e.profile.avatar,e.profile.frame)}</a>
      <div><h1>${escapeHtml(e.profile.name)}</h1><div class="actions">${controls}
      ${practiceEnabled ? link("practice","practice","button") : ""}</div></div></section>
      <div class="actions">${link("profile","profile","button secondary")}${button("logout","logout","subtle")}</div>`;
  }
  return (
    `<section class="desk"><a class="desk-portrait" href="#/profile/avatar" aria-label="${label("studio")}">${avatarMarkup(e.profile.avatar, e.profile.frame)}</a><div><h1>${escapeHtml(e.profile.name)}</h1><div class="actions">${practiceEnabled ? link("practice", "practice", "button primary") : ""}${link("profile", "profile", "button secondary")}</div></div></section>` +
    card(
      heading("teacherApply") +
        (e.application ? `<p class="pill">${label(e.application)}</p>` : "") +
        `
    <form data-form="apply">
      ${input("fullName", "name", "", 'required maxlength="100"')}
      ${input("school", "school", "", 'required maxlength="150"')}
      ${input("schoolEmail", "email", "", 'type="email" maxlength="254"')}
      ${submit("save")}
    </form>`,
      "narrow",
    ) +
    button("logout", "logout")
  );
}
function teacherDashboard(e) {
  return (
    `<section class="desk"><a class="desk-portrait" href="#/profile/avatar" aria-label="${label("studio")}">${avatarMarkup(account.profile.avatar, account.profile.frame)}</a><div><h1>${label("quizzes")}</h1><p>${escapeHtml(account.profile.name)}</p></div></section>` +
    draftsMenu() +
    card(`<div class="actions">${button("newQuiz", "new-quiz", "primary")}${link("openRoom", "create-room", "button secondary")}</div>
    ${
      e.quizzes.length
        ? `<ul class="entries">${e.quizzes
            .map(
              (E) => `<li><strong>${escapeHtml(E.title)}</strong>
      <div class="actions">${button("edit", "edit-quiz", "", `data-id="${E.id}"`)}
      ${button("openRoom", "open-room", "secondary", `data-id="${E.id}"`)}</div></li>`,
            )
            .join("")}</ul>`
        : placeholder()
    }`) +
    `<h2>${label("rooms")}</h2>` +
    card(
      e.rooms.length
        ? `<ul class="entries">${e.rooms
            .map(
              (
                E,
              ) => `<li><div><strong>${escapeHtml(E.title)}</strong><div class="source">PIN ${E.pin} · ${label(
                {
                  lobby: "participants",
                  question: "question",
                  finished: "results",
                  closed: "closed",
                }[E.phase],
              )}</div></div>
      ${link("open", "host/" + E.id, "button")}</li>`,
            )
            .join("")}</ul>`
        : placeholder(),
    ) +
    link("profile", "profile", "button") +
    button("logout", "logout")
  );
}
function adminDashboard(e) {
  return (
    heading("adminPanel") +
    `<div class="actions panel-actions">${link("openRoom", "create-room", "button primary")}${link("quizzes", "host-tools", "button secondary")}</div><div class="stats">${card(`<strong>${e.rooms}</strong><span>${label("activeRooms")}</span>`)}
    ${card(`<strong>${e.online}</strong><span>${label("online")}</span>`)}</div><h2>${label("applications")}</h2>` +
    card(
      e.applications.length
        ? `<ul class="entries">${e.applications
            .map(
              (E) => `
      <li><div><strong>${escapeHtml(E.name)}</strong><div>${escapeHtml(E.school)}</div>
      ${E.email ? `<small>${escapeHtml(E.email)}</small>` : ""}<p class="pill">${label(E.status)}</p></div>
      <div class="actions">${
        E.status === "pending"
          ? [
              ["approve", "approved"],
              ["reject", "rejected"],
            ]
              .map(([t, a]) =>
                button(
                  t,
                  "moderate",
                  "",
                  `data-id="${E.user_id}" data-status="${a}"`,
                ),
              )
              .join("")
          : E.status === "approved"
            ? button(
                "revoke",
                "moderate",
                "",
                `data-id="${E.user_id}" data-status="revoked"`,
              )
            : ""
      }</div></li>`,
            )
            .join("")}</ul>`
        : placeholder(),
    ) +
    button("logout", "logout")
  );
}
let timeline,previewState={};
let draftRef, draftOwner, removedQuestion, activeQuestion=0, draftNotice="";
function ownsEditor(){
  return v3 && page==="editor" && draft && signedIn() && canHost() && draftOwner===session.user.id;
}
function updateHistoryButtons(){
  for(const key of ["undo","redo"]){
    const el=view.querySelector(key==="undo"?"[data-wb=wbUndo]":"[data-wb=wbRedo]");
    if(el)el.disabled=!timeline?.[key];
  }
}
function moveTo(from,to){
  if(!ownsEditor() || previewing || !draft.questions[from] || !draft.questions[to] || from===to)return;
  draft.questions.splice(to,0,draft.questions.splice(from,1)[0]);
  activeQuestion=to;
  redrawQuestions();saveDraft();focusQuestion("nav");
}
function historyStep(redo){
  const next=timeline?.step(redo);
  if(!next)return;
  const field=document.activeElement?.name;
  draft=next.draft;
  activeQuestion=next.index;
  removedQuestion=null;
  saveDraft();
  render();
  const focus=field && view.querySelector(".workbench")?.elements.namedItem(field);
  if(focus?.focus){
    const details=focus.closest("details");
    if(details)details.open=true;
    focus.focus({preventScroll:true});
  }else focusQuestion("nav");
}
function editorTool(el){
  if(!ownsEditor() || busy)return;
  const kind=el.dataset.wb ?? el.dataset.action;
  const menu=view.querySelector(".wb-menu");
  if(menu?.open){menu.open=false;menu.querySelector("summary").focus();}
  if(previewing){
    if(kind==="wb-pick")previewState.picked=Number(el.dataset.id);
    else if(kind==="wbReveal")previewState.reveal=!previewState.reveal;
    else if(kind==="wbHost" || kind==="wbPlayer")previewState={host:kind==="wbHost"};
    else return;
    redrawQuestions();
    focusQuestion(kind==="wb-pick"?'[data-action=wb-pick][data-id="'+previewState.picked+'"]':'[data-wb="'+kind+'"]');
    return;
  }
  if(kind==="wbRedo" || kind==="wbUndo")return historyStep(kind==="wbRedo");
  if(kind==="wbMove")return moveTo(activeQuestion,Number(view.querySelector("#wb-place").value)-1);
  if(kind==="wbBackup")return backupQuiz(draft);
  if(kind==="wbCopy"){
    // Commit the new local revision first. Storage failure leaves the original open.
    try{
      const copy=copyQuiz(draft,label("wbSuffix"));
      const shelf=draftShelf(draftOwner);
      const ref=shelf.write(shelf.fresh(),copy);
      beginDraft(copy,ref);
      render();
      focusQuestion("[name=title]");
    }catch{notifyUser("draftError");}
    return;
  }
  if(kind==="wbApply"){
    const seconds=draft.questions[activeQuestion].seconds;
    const clock=view.querySelector(".wb-clock input");
    if(!clock.checkValidity()){clock.reportValidity();clock.focus();return;}
    if(draft.questions.every(q=>q.seconds===seconds))return;
    for(const q of draft.questions)q.seconds=seconds;
    redrawQuestions();saveDraft();
    if(draftNotice!=="draftError")notifyUser("wbDone");
  }
}
function rememberIndex(){
  try {sessionStorage.setItem("quiz-active:"+draftOwner+":"+draftRef.id,String(activeQuestion));}catch{}
}
function focusQuestion(focus){
  const item=view.querySelector('.wb-index[aria-current=step]');
  if(!item)return;
  const rail=item.parentElement;
  if(rail.scrollWidth>rail.clientWidth)rail.scrollLeft=item.offsetLeft-(rail.clientWidth-item.offsetWidth)/2;
  if(rail.scrollHeight>rail.clientHeight)rail.scrollTop=item.offsetTop-(rail.clientHeight-item.offsetHeight)/2;
  if(!focus)return;
  const target=focus==="nav"?item:view.querySelector(focus);
  target?.focus({preventScroll:true});
  if(target && target.getBoundingClientRect().top<0)target.scrollIntoView({block:"center"});
}
// Navigation and list edits have no effect on profile, header or mascot rendering.
function redrawQuestions(){
  const body=view.querySelector(".wb-body");
  if(!v3 || !body || !signedIn() || !canHost() || draftOwner!==session.user.id)return render();
  body.outerHTML=editorView(draft,previewing,true);
  view.querySelector(".editor-warning").hidden=true;
}
function jumpQuestion(index,focus="nav"){
  if(!draft?.questions[index])return;
  activeQuestion=index;
  previewState={host:previewState.host};
  timeline?.separate(index);
  rememberIndex();
  redrawQuestions();
  focusQuestion(focus);
}
function syncItem(q){
  const item=view.querySelector('.wb-index[aria-current=step]');
  if(!item)return;
  const done=!issue(q);
  item.querySelector("span").textContent=q.text.trim().slice(0,65)||label("question")+" "+(activeQuestion+1);
  item.querySelector("i").textContent=done?"✓":"…";
  item.setAttribute("aria-label",label("question")+" "+(activeQuestion+1)+" · "+label(done?"completeItem":"missingItem")+" · "+q.text.trim().slice(0,65));
}
function rememberEditor(){
  try {sessionStorage.setItem("quiz-editor:"+draftOwner,draftRef.id);} catch {}
}
function beginDraft(value,ref){
  previewState={};
  removedQuestion=null;
  draft=value;
  draftOwner=session.user.id;
  draftRef=ref ?? draftShelf(draftOwner).fresh();
  activeQuestion=0;
  previewing=false;
  draftNotice=ref?"localDraft":"";
  if(ref)try{
    const index=Number(sessionStorage.getItem("quiz-active:"+draftOwner+":"+ref.id));
    if(draft.questions[index])activeQuestion=index;
  }catch{}
  timeline=editHistory(draft,activeQuestion);
  rememberEditor();
}
function draftsMenu(){
  if(!v3 || !canHost()) return "";
  const {entries,error}=draftShelf(session.user.id).list();
  return (error ? `<p role="alert">${label("draftError")}</p>` : "") + entries.map(({id,data,time}) =>
    `<div class="saved-row"><div><strong>${escapeHtml(data.title || label("newQuiz"))}</strong>
    <small>${escapeHtml(new Date(time).toLocaleString())} · ${data.questions.length} ${label("question")}</small></div>
    ${button("recoverDraft","recover-draft","secondary",`data-id="${escapeHtml(id)}"`)}
    ${button("discardDraft","discard-draft","subtle",`data-id="${escapeHtml(id)}"`)}</div>`).join("");
}
function saveDraft(group=""){
  if(!v3 || !["library","editor"].includes(page) || !draft || !signedIn() || !canHost() || draftOwner!==session.user.id) return;
  if(message==="wbDone")notifyUser("");
  timeline?.record(draft,activeQuestion,group);
  updateHistoryButtons();
  const note=view.querySelector("[data-autosave]");
  try {
    const prior=draftRef.id;
    draftRef=draftShelf(draftOwner).write(draftRef,draft);
    if(prior!==draftRef.id){timeline=editHistory(draft,activeQuestion);updateHistoryButtons();}
    rememberEditor();
    rememberIndex();
    draftNotice="localDraft";
    if(note && note.textContent!==label(draftNotice))note.textContent=label(draftNotice);
  } catch { draftNotice="draftError"; if(note) note.textContent=label("draftError"); else notifyUser("draftError"); }
}
function editorView(e, E, bodyOnly=false) {
  if(v3){
    if(!e.questions.length)e.questions.push(emptyQuestion());
    activeQuestion=Math.min(activeQuestion,e.questions.length-1);
    if(!bodyOnly)queueMicrotask(()=>{ if(page==="editor")focusQuestion(); });
    return workbench(e,activeQuestion,E,draftNotice,{bodyOnly,history:timeline,previewState,undo:!!removedQuestion,label,escapeHtml,sourceMarkup,
      choices,mathText,input,textarea,letters,bonus:!legacy,timed:timedEnabled});
  }
  return (
    heading(e.id ? "edit" : "newQuiz") +
    `<form data-form="editor">
    ${card(
      input("title", "title", e.title, 'required maxlength="100"') +
        `<div class="actions">
      ${teacherRole()?button("library", "editor-library"):""}${button("add", "editor-add")}${button(E ? "edit" : "preview", "editor-preview")}
      ${E ? "" : submit("save")}</div>`,
    )}
    ${e.questions
      .map((t, a) =>
        card(`<div class="split"><h2><span class="drag-handle" draggable="true" data-drag-question="${a}" aria-hidden="true">⠿</span> ${label("question")} ${a + 1}</h2>
      <div class="actions">${[
        ["up", a === 0],
        ["down", a === e.questions.length - 1],
        ["duplicate", !1],
        ["remove", !1],
      ]
        .map(([n, o]) =>
          button(n, "editor-" + n, "", `data-id="${a}" ${o ? "disabled" : ""}`),
        )
        .join("")}</div></div>
      ${
        E
          ? promptMarkup(t) +
            choices(t, t.correct, "ignore", !0) +
            (t.explanation ? `<p>${mathText(t.explanation)}</p>` : "")
          : `
        <div data-question="${a}">${sourceMarkup(t)}
        ${textarea("question", "text", t.text, 'required maxlength="4000"')}
        ${letters.map((n, o) => textarea(n, "option-" + o, t.options[o], 'required maxlength="1000" rows="1"')).join("")}
        <div class="form-grid">${select(
          "correct",
          "correct",
          letters.map((n, o) => option(String(o), n, String(t.correct))),
        )}
          ${input("seconds", "seconds", t.seconds, 'required type="number" min="5" max="600"')}</div>
        ${v3 && legacy ? "" : `<label class="bonus-toggle"><input name="bonus" type="checkbox" ${t.bonus ? "checked" : ""}> ${label("bonus")}</label>`}
        ${input("image", "image", t.image ?? "", 'type="url" pattern="https://.+" maxlength="2000"')}
        ${textarea("explanation", "explanation", t.explanation ?? "", 'maxlength="2000"')}</div>`
      }
    `),
      )
      .join("")}</form>`
  );
}
function lessonHandoffMarkup(linkUrl) {
  const handoff = secureLessonHandoff(linkUrl, secureSezAcEnabled);
  return handoff.href
    ? `<a class="button secondary" href="${escapeHtml(handoff.href)}" referrerpolicy="no-referrer" rel="noreferrer noopener">${label("sezAcLesson")}</a>`
    : handoff.pending ? `<p class="muted" role="status">${label("sezAcPending")}</p>` : "";
}
function practiceView(e, E, t) {
  if (e.position >= e.items.length) {
    const o = e.review.flatMap((y, $) =>
        y.correct === y.choice
          ? []
          : [
              {
                ...y,
                position: $ + 1,
              },
            ],
      ),
      d = lessonHandoffMarkup(finalizedPracticeLessonLink(e, preferences.language, practiceEnabled));
    return (
      heading("results") +
      summaryView(
        practiceScore(e.items, e.review),
        100,
        e.review,
        e.items.length,
        t?.avatar ?? selected().avatar,
        t?.frame ?? "plain",
        null,
        !0,
      ) +
      reviewMarkup(o) +
      `<div class="actions">${button("practice", "practice-reset", "primary")}${d}</div>`
    );
  }
  const a = e.items[e.position],
    n = e.review[e.position];
  return (
    heading("practice") +
    card(
      `${questionHeader(e.position + 1, e.items.length, null, true, t?.avatar ?? selected().avatar, n ? (n.choice === n.correct ? "win" : "reflect") : E != null ? "sent" : "idle")}
    <div class="question-stage">${promptMarkup(a)}</div>
    ${choices(a, n?.choice ?? E, "practice-answer", !!n || E != null)}
    ${E != null ? feedbackMarkup("sending") : ""}
    ${
      n
        ? `${feedbackMarkup(n.choice === n.correct ? "correct" : "wrong", label(n.choice === n.correct ? "correct" : "wrong") + " · " + mathText(a.options[n.correct]))}
    ${n.explanation ? `<details class="explanation"><summary>${label("explanation")}</summary><div class="detail">${mathText(n.explanation)}</div></details>` : ""}
    ${button(e.position + 1 === e.items.length ? "finish" : "next", "practice-next", "primary")}`
        : ""
    }
  `,
      "quiz-card question-card practice-question",
    )
  );
}
function timerState(e, E) {
  const t = Date.now() + E,
    a = Math.ceil((Date.parse(e.starts) - t) / 1e3),
    n = Date.parse(e.ends) - t,
    o = Math.max(0, Math.ceil(n / 1e3)),
    r = Math.max(
      0,
      Math.min(1, n / (Date.parse(e.ends) - Date.parse(e.starts))),
    );
  return {
    count: a > 0 ? Math.min(3, a) : o,
    countdown: a > 0,
    countdownMs: Math.max(0,Date.parse(e.starts)-t),
    expired: o <= 0,
    fraction: r,
  };
}
const countdown = (e) =>
  `<div class="countdown" role="status" aria-label="${label("starting")}"><span>${e}</span></div>`;
function questionHeader(e, E, t, a = !1, avatar, cue) {
  const n = t
    ? `<div class="timer question-timer" aria-label="${label("time")}" data-urgent="${t.count <= 5}" style="--time-left:${t.fraction}">
    <svg viewBox="0 0 48 48" aria-hidden="true"><circle class="timer-track" cx="24" cy="24" r="20"/>
    <circle class="timer-arc" cx="24" cy="24" r="20" pathLength="1"/></svg><span class="timer-number">${t.count}</span></div>`
    : "";
  return `<div class="question-head">${avatarMarkup(avatar, "plain", cue)}<div class="question-progress">
    <strong ${a ? 'tabindex="-1"' : ""}>${label("question")} ${e} / ${E}</strong>
    <progress ${a ? 'class="sr-only"' : ""} max="${E}" value="${e}" aria-label="${label("question")}"></progress>
    ${
      a
        ? `<span class="practice-progress-track" aria-hidden="true"><span data-practice-progress="${e / E}"
      style="transform:scaleX(${e / E})"></span></span>`
        : ""
    }
    </div>${n}${a && e > 1 ? `<span class="practice-step-sticker" aria-hidden="true"><b>↗</b>${label("continuePractice")}</span>` : ""}</div>`;
}
const scoreText = (e, E) =>
  E === 2
    ? new Intl.NumberFormat(preferences.language, {
        maximumFractionDigits: 1,
      }).format(e)
    : e;
function summaryView(e, E, t, a, n, o, r, l = !1) {
  const d = t.filter((b) => b.choice != null && b.choice === b.correct).length,
    y = t.filter((b) => b.choice != null).length,
    $ = scoreText(e, E === 100 ? 2 : 1);
  return `<section class="card result-summary" tabindex="-1">
    <div class="result-top">
      <div class="result-ring" role="img" aria-label="${escapeHtml(label("score"))} · ${$} / ${E}"
        style="--result-fraction:${E ? Math.max(0, Math.min(1, e / E)) : 0}">
        <svg aria-hidden="true" viewBox="0 0 120 120"><circle class="result-ring-track" cx="60" cy="60" r="53"/>
          <circle class="result-ring-value" cx="60" cy="60" r="53" pathLength="1"/></svg>
        <div class="score" aria-hidden="true"><span data-count-score="${e}">${$}</span> / ${E}</div>
      </div>
      <div class="result-character">${avatarMarkup(n, o, d > 0 ? "win" : "reflect")} <strong>${r ? escapeHtml(r) : label(l ? "practiceFinished" : "results")}</strong></div>
    </div>
    ${t.length ? `<dl class="result-counts">${[
      ["correct", d],
      ["wrong", y - d],
      ["blank", a - y],
    ]
      .map(
        ([b, B]) =>
          `<div data-result-count="${b}"><dt>${label(b)}</dt><dd>${B}</dd></div>`,
      )
      .join("")}</dl>` : ""}
  </section>`;
}
function resultExtras(result) {
  if (!v3) return "";
  const { streak, gap } = finishedStats(result, {
    streak: import.meta.env.VITE_STREAK === "true",
    rival: import.meta.env.VITE_RIVAL === "true",
  });
  const stat = (key, value) => value == null ? "" :
    `<div data-stat="${key}"><dt>${label(key)}</dt><dd>${value}</dd></div>`;
  const items = stat("streakLabel", streak) + stat("gapLabel", gap);
  return items ? `<dl class="final-stats">${items}</dl>` : "";
}
function gameScreen(state,kind,body) {
  const key="quiz-hud:"+session.user.id+":"+routeId;
  let hud={};
  try {
    hud=JSON.parse(sessionStorage.getItem(key))||{};
    if(state.name)Object.assign(hud,{name:state.name,avatar:state.avatar,look:state.look,frame:state.frame});
    if(kind==="result" && Number.isInteger(state.totalPoints)){
      hud.score=state.totalPoints;
      hud.through=state.position;
    }
    if(kind==="final")sessionStorage.removeItem(key);
    else sessionStorage.setItem(key,JSON.stringify(hud));
  } catch {}
  return arena({...selected(),...hud,...state,previousScore:hud.through===state.position-1?hud.score:undefined},
    kind,{label,escapeHtml,avatarMarkup,body,rival:v3 && import.meta.env.VITE_RIVAL==="true"});
}
function roomQuestionBody(e,E,t,arenaMode=false){
  const header=questionHeader(e.position, e.total, E, false, e.avatar, e.choice != null || t != null ? "sent" : "idle");
  const content=`<div class="question-stage">${promptMarkup(e.question)}</div>
    ${choices(e.question, e.choice ?? t, "answer", e.choice != null || t != null || E.expired)}
    ${e.choice != null ? `<div class="answer-receipt">${feedbackMarkup("answered")}</div>` : t != null ? feedbackMarkup("sending") : E.expired ? `<p role="status">${label("expired")}</p>` : ""}`;
  return header+(arenaMode?`<div class="arena-question-content">${content}</div>`:content);
}
function studentRoom(e, E, t) {
  if(isExamLock(e))return lockedScene(e,label,escapeHtml,avatarMarkup);
  if(lobbySceneEnabled && (e.phase==="lobby" || (e.phase==="question" && e.position===1 && E?.countdown)))
    return lobbyRoom(e,E,{label,roomId:routeId,serverNow:Date.now()+clockOffset});
  if (e.phase==="intermission") return gameScreen(e,"result");
  if ((v3 || e.scoreVersion===3) && e.phase==="question" && e.choice!=null) return gameScreen(e,"waiting");
  if(v3 && e.phase==="question" && !E.countdown && e.question) {
    return gameScreen(e,"question",roomQuestionBody(e,E,t,true));
  }
  const review = Array.isArray(e.review) && e.review.length === e.total &&
    e.review.every(item => Array.isArray(item?.question?.options)) ? e.review : [];
  return e.phase === "lobby"
    ? card(
        `<div class="identity">${avatarMarkup(e.avatar, e.frame, "hello")}
    <strong>${escapeHtml(e.name)}</strong></div><h1>${label("lobby")}</h1>`,
        "lobby waiting-lobby",
      )
    : e.phase === "closed"
      ? card(heading("closed"))
      : e.phase === "finished"
        ? ((v3 || e.scoreVersion===3) ? gameScreen(e,"final") : "") + heading("results") +
          summaryView(
            e.score,
            e.scoreVersion === 3 ? e.total*1000 : e.scoreVersion === 2 ? 100 : e.total,
            review,
            e.total,
            e.avatar,
            e.frame,
            e.name,
          ) +
          resultExtras(e) + competition.standings(e) + reviewMarkup(review) +
           lessonHandoffMarkup(finalizedLiveLessonLink(e, preferences.language, v3))
        : E.countdown
          ? card(
              `${avatarMarkup(e.avatar, e.frame, "idle")}<h1>${label("starting")}</h1>${countdown(E.count)}`,
              "lobby countdown-card",
            )
          : e.question
            ? card(
                roomQuestionBody(e,E,t),
                "quiz-card question-card",
              )
            : card(
                `<p class="loading-state" role="status">${label("questionLoading")}</p>`,
                "lobby countdown-card",
              );
}
function podium(e, E) {
  return e.length
    ? card(
        `<h1>${label("podium")}</h1>
    <div class="celebration" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <ol class="podium">${e
      .slice(0, 3)
      .map(
        (t) => `<li data-place="${Number(t.rank)}">
      ${avatarMarkup(t.avatar, t.frame, "win", t.look || {})}<div class="step"><span class="podium-rank">${label("rank")} ${t.rank}</span>
      <strong>${escapeHtml(t.name)}</strong><span>${label("score")} ${scoreText(t.score, E)}</span></div>
    </li>`,
      )
      .join("")}</ol>
    <div class="actions">${button("skipPodium", "skip-podium", "text-button")}${button("showRankings", "show-rankings", "secondary")}</div>`,
        "podium-card",
      )
    : "";
}
function analysisView(e, E) {
  const t = e.roster.length
      ? e.roster.reduce((o, r) => o + Number(r.score), 0) / e.roster.length
      : null,
    a = new Map(E.people.map((o) => [o.id, o])),
    n = (o) =>
      new Intl.NumberFormat(preferences.language, {
        maximumFractionDigits: 1,
      }).format(o);
  return card(
    `<h2>${label("roomAnalysis")}</h2>
    <p>${label("averageScore")} · ${t == null ? "–" : n(t)}${e.scoreVersion === 2 ? " / 100" : ""}</p>
    ${E.questions
      .map((o) => {
        const r = o.correct + o.wrong,
          l = r ? (o.correct * 100) / r : null;
        return `<details data-report="analysis-${o.position}"><summary>${o.position}. ${mathText(o.text)} · ${label("accuracy")} ${l == null ? "–" : n(l) + "%"}</summary>
        <div class="detail"><p>✓ ${o.correct} · × ${o.wrong} · – ${o.blank}</p>
        <p>${label("averageTime")} · ${o.averageMs == null ? "–" : n(o.averageMs / 1e3) + " " + label("seconds")}</p>
        <div class="distribution">${o.choices.map((d, y) => `<label>${letters[y]} · ${d}<meter min="0" max="${Math.max(1, r)}" value="${d}"></meter></label>`).join("")}</div>
        </div></details>`;
      })
      .join("")}
    <details data-report="people"><summary>${label("averageTime")} · ${label("participants")}</summary>
      <ul class="entries">${e.roster
        .map((o) => {
          const r = a.get(o.id)?.averageMs;
          return `<li><span>${escapeHtml(o.name)}</span><strong>${r == null ? "–" : n(r / 1e3) + " " + label("seconds")}</strong></li>`;
        })
        .join("")}</ul></details>`,
    "analysis-card",
  );
}
function hostRoom(e, E, t, a = "") {
  const showLivingLobby=lobbySceneEnabled&&["lobby","question","finished"].includes(e.phase);
  if(e.phase==="intermission")return competition.pause(e,manual,timerState(e,clockOffset).expired,modeButton(),e.question ? promptMarkup(e.question) : "",lobbySceneEnabled?hostTelevision(e,E,label,routeId):"");
  const n = ["lobby", "question"].includes(e.phase),
    o = e.phase === "finished",
    r = o
      ? card(
          `<h2>${label("topWrong")}</h2>${e.report
            .map(
              (
                f,
              ) => `<details data-report="${f.position}"><summary>${f.position}. ${mathText(f.text)} · ${label("wrong")} ${f.wrong}</summary>
    <div class="detail"><p>${label("correct")} · ${letters[f.correct]}</p>
      <ul>${f.options.map((s, k) => `<li>${letters[k]} · ${mathText(s)} · ${f.counts[k]}</li>`).join("")}</ul>
      <p>${label("blank")} · ${f.blank}</p></div></details>`,
            )
            .join("")}`,
        )
      : "",
    l = e.roster.filter((f) => f.connected).length,
    // A projected teacher screen must not give away the current answer.
    B =
      !v3 && e.phase === "question" && !E.countdown && e.scoreVersion === 2
        ? `<div class="distribution">${letters
            .map((letter, index) => {
              const count = e.roster.filter(
                (row) => row.currentChoice === index,
              ).length;
              return `<label>${letter} · ${count}<meter min="0" max="${Math.max(1, e.roster.length)}" value="${count}"></meter></label>`;
            })
            .join("")}</div>`
        : "",
    e1 =
      e.phase === "lobby"
        ? "start"
        : e.position === e.total
          ? "finish"
          : "next";
  return (
    (o ? podium(e.roster, e.scoreVersion) : "") +
    r +
    `<div class="${n ? "host-room-layout" : ""}">` +
    card(
      `${n && !showLivingLobby && (e.phase === "lobby" || E.countdown) ? avatarMarkup(selected().avatar, "plain", "", undefined, true) : ""}<h1>${escapeHtml(e.title)}</h1>
    ${
      n
        ? `<div class="split"><div><small>PIN</small><div class="pin-display">${e.pin}</div>${v3?button("copyPin","copy-pin","secondary"):""}</div>
      ${e.phase === "question" && !(showLivingLobby && E.countdown) ? (E.countdown ? countdown(E.count) : `<div class="timer" aria-label="${label("time")}">${E.count}</div>`) : ""}</div>
      ${v3 && e.phase==="question" ? `<div class="host-progress"><strong>${label("question")} ${e.position} / ${e.total}</strong><progress max="${e.total}" value="${e.position}" aria-label="${label("question")}"></progress>${showLivingLobby?"":`<span class="reply-total">${label("answered")} · ${e.answeredCount ?? e.roster.filter(f=>f.answered).length} / ${e.roster.length}</span>`}</div>` : ""}
      ${v3 && e.phase==="question" && !E.countdown && e.question ? `<div class="question-stage">${promptMarkup(e.question)}</div>` : ""}
      <div class="actions">${button(e1, "advance", "primary", e.phase === "lobby" || (E.expired && e.scoreVersion!==3) ? "" : "disabled")}
      ${v3 ? modeButton() : ""}
      ${button("cancelRoom", "close-room", "subtle")}</div>`
        : `<p>${label(o ? "results" : "closed")}</p>`
    }
    ${e.phase === "question" && !E.countdown && e.question ? (v3 ? "" : promptMarkup(e.question)) + B : ""}`,
      "host-controls",
    ) +
    card(
      `${showLivingLobby?hostTelevision(e,E,label,routeId):""}<div class="split" ${showLivingLobby&&e.phase==="question"?'hidden':""}><h2 data-rankings tabindex="-1">${label("participants")} · ${e.roster.length}</h2>
      ${o && e.roster.length ? button("exportResults", "export-results", "secondary") : ""}
      ${o && studioReportHandoffEnabled && /^[0-9a-f-]{36}$/i.test(routeId)?`<a class="button secondary" href="https://studio.quizoo.sezarlabs.com/#/studio-report/${routeId}" target="_blank" rel="noopener noreferrer">${escapeHtml(label("roomStudioReport"))}</a>`:""}
      ${n && e.scoreVersion === 2 ? `<span>${label("connected")} · ${l} / ${label("disconnected")} · ${e.roster.length - l}</span>` : ""}
      ${!v3 && e.phase === "question" ? `<span>${label("answered")} · ${e.answeredCount ?? e.roster.filter((f) => f.answered).length}</span>` : ""}</div>
      ${
        (showLivingLobby&&e.phase==="question")?"":e.roster.length
          ? input(
              "searchPlayers",
              "roster-search",
              a,
              'type="search" class="roster-search"',
            ) +
            `<ul class="entries">${e.roster
              .map(
                (
                  f,
                ) => `<li ${showLivingLobby?'class="lobby-roster-entry"':""} data-player="${escapeHtml(f.id)}" data-name="${escapeHtml(f.name)}" ${f.name.toLowerCase().includes(a.trim().toLowerCase()) ? "" : "hidden"}><div class="identity">${showLivingLobby?"":avatarMarkup(f.avatar, f.frame, "", f.look || {})}
        <div><strong>${escapeHtml(f.name)}</strong>${f.guest ? `<small>${label("guest")}</small>` : ""}</div></div>
        ${
          e.phase === "lobby" || (!o && (v3 || e.answeredCount!=null))
            ? ""
            : `<div class="player-status">${o ? label("rank") + " " + f.rank + " · " + label("score") + " " + scoreText(f.score, e.scoreVersion) : ""}
          ${
            !o && f.answered
              ? `<small>${label("answered")}${
                  f.responseMs == null
                    ? ""
                    : " · " +
                      new Intl.NumberFormat(preferences.language, {
                        maximumFractionDigits: 2,
                      }).format(f.responseMs / 1e3) +
                      " " +
                      label("seconds")
                }</small>`
              : ""
          }
          ${!o && !f.answered ? `<small>… ${label("waitingAnswer")}</small>` : ""}
          ${f.connected === !1 && !o ? `<small>${label("disconnected")}</small>` : ""}</div>`
        }</li>`,
              )
              .join("")}</ul>`
          : placeholder()
      }`,
      "host-roster",
    ) +
    "</div>" +
    (!v3 || o ? competition.history(e,previousRound) : "") + (t ? analysisView(e, t) : "")
  );
}
const volume = (e) => {
    const E = Number(localStorage.getItem("quizoo-volume-" + e));
    return Number.isFinite(E) ? Math.max(0, Math.min(1, E)) : 0;
  },
  levels = {
    effects: volume("effects"),
    music: volume("music"),
  };
let audioContext, musicTimer;
const tones = {
  countdown: [392],
  tick: [294],
  answer: [523, 659],
  bonus: [523, 659, 784, 1047],
  victory: [392, 523, 659, 784],
  page: [330, 392],
};
function note(e, E, t, a, n = "sine") {
  if (!audioContext || audioContext.state !== "running" || a <= 0) return;
  const o = audioContext.createOscillator(),
    r = audioContext.createGain();
  ((o.type = n),
    (o.frequency.value = e),
    r.gain.setValueAtTime(0, E),
    r.gain.linearRampToValueAtTime(a, E + 0.02),
    r.gain.exponentialRampToValueAtTime(1e-4, E + t),
    o.connect(r).connect(audioContext.destination),
    o.start(E),
    o.stop(E + t));
}
async function initAudio() {
  if (!(!Object.values(levels).some(Boolean) || !window.AudioContext))
    try {
      ((audioContext ??= new AudioContext()),
        audioContext.state === "suspended" && (await audioContext.resume()));
    } catch {}
}
document.addEventListener("pointerdown", initAudio);
document.addEventListener("keydown", initAudio);
async function setVolume(e, E) {
  Object.hasOwn(levels, e) &&
    ((levels[e] = E),
    localStorage.setItem("quizoo-volume-" + e, String(E)),
    await initAudio());
}
function playEffect(e) {
  if (!audioContext || document.hidden || !levels.effects) return;
  tones[e].forEach((t, a) =>
    note(
      t,
      audioContext.currentTime + a * 0.075,
      0.17,
      levels.effects * 0.065,
      "triangle",
    ),
  );
}
function playMusic(e) {
  if (!e || !levels.music || document.hidden) {
    (clearInterval(musicTimer), (musicTimer = null));
    return;
  }
  if (musicTimer) return;
  const E = [196, 247, 294, 247, 174.6, 220, 261.6, 220];
  let t = 0;
  musicTimer = setInterval(() => {
    audioContext &&
      (note(
        E[t % E.length],
        audioContext.currentTime,
        0.55,
        levels.music * 0.019,
      ),
      t++);
  }, 480);
}
function chooseFrame(e, E) {
  const t = e.closest("form").querySelector('input[name="frame"]');
  (t && (t.value = E),
    (e.dataset.frame = E),
    e
      .closest("form")
      .querySelectorAll("[data-frame-choice]")
      .forEach((a) =>
        a.setAttribute("aria-pressed", String(a.dataset.frameChoice === E)),
      ));
}
function animateProgress(e, E) {
  const t = e.querySelector("[data-practice-progress]");
  t &&
    (t.animate(
      [
        {
          transform: "scaleX(" + E + ")",
        },
        {
          transform: t.style.transform,
        },
      ],
      {
        duration: 270,
        easing: "cubic-bezier(.2,.75,.25,1)",
      },
    ),
    e.querySelector(".practice-step-sticker")?.animate(
      [
        {
          opacity: 0,
          transform: "translateY(4px) scale(.96)",
        },
        {
          opacity: 1,
          transform: "none",
          offset: 0.3,
        },
        {
          opacity: 1,
          transform: "none",
          offset: 0.72,
        },
        {
          opacity: 0,
          transform: "translateY(-3px)",
        },
      ],
      {
        duration: 430,
      },
    ));
}
function animateResults(e, E, t) {
  const a = e.querySelector(".result-summary");
  if (!a) return;
  (a.animate(
    [
      {
        opacity: 0.55,
        transform: "translateY(6px)",
      },
      {
        opacity: 1,
        transform: "none",
      },
    ],
    220,
  ),
    a.querySelector(".result-ring-value").animate(
      [
        {
          strokeDashoffset: 1,
        },
        {},
      ],
      {
        duration: 555,
        easing: "cubic-bezier(.2,.75,.25,1)",
      },
    ),
    a.querySelector(".result-character .avatar-body")?.animate(
      [
        {
          transform: "none",
        },
        {
          transform: "translateY(-3px) scale(1.03)",
          offset: 0.45,
        },
        {
          transform: "none",
        },
      ],
      {
        duration: 490,
        easing: "ease-out",
      },
    ),
    [...e.querySelectorAll(".result-review")].slice(0, 8).forEach((b, B) =>
      b.animate(
        [
          {
            opacity: 0.55,
            transform: "translateY(5px)",
          },
          {
            opacity: 1,
            transform: "none",
          },
        ],
        {
          duration: 230,
          delay: B * 42,
          fill: "backwards",
        },
      ),
    ));
  const n = a.querySelector("[data-count-score]"),
    o = Number(n.dataset.countScore);
  if (!o) return;
  const r = n.textContent,
    l = new Intl.NumberFormat(E, {
      maximumFractionDigits: 1,
    }),
    d = performance.now(),
    y = 490;
  n.textContent = l.format(0);
  const $ = (b) => {
    if (!n.isConnected) return;
    const B = Math.min(1, (b - d) / y);
    t.matches || B >= 1
      ? (n.textContent = r)
      : ((n.textContent = l.format((1 - (1 - B) ** 3) * o)),
        requestAnimationFrame($));
  };
  requestAnimationFrame($);
}
const te = matchMedia("(prefers-reduced-motion: reduce)");
function X8(e) {
  te.matches ||
    e?.animate(
      [
        {
          transform: "scale(.91)",
        },
        {
          transform: "scale(1.1)",
          offset: 0.45,
        },
        {
          transform: "none",
        },
      ],
      {
        duration: 195,
        easing: "ease-out",
      },
    );
}
function languageMenu(e) {
  return `<details name="quizoo-preferences" class="preferences-menu language-menu"><summary aria-label="${escapeHtml(e.toUpperCase())} · ${escapeHtml(label("language"))} · ${escapeHtml(languages[e])}">
    <svg class="language-globe" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.2"/><path d="M3 12h18"/></svg>
    <span class="language-label">${escapeHtml(languages[e])}</span><span class="short-lang">${escapeHtml(e.toUpperCase())}</span><span class="menu-chevron" aria-hidden="true"></span></summary>
    <div class="preferences-panel language-options" role="menu" aria-label="${escapeHtml(label("language"))}">${Object.entries(
      languages,
    )
      .map(
        ([
          E,
          t,
        ]) => `<button role="menuitemradio" type="button" aria-checked="${E === e}" data-language="${E}">
        <span lang="${E}">${escapeHtml(t)}</span>${E===e?'<svg class="lang-tick" aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"><path d="M3 10l5 5 9-10" stroke="currentColor" stroke-width="2" fill="none"/></svg>':""}</button>`,
      )
      .join("")}</div></details>`;
}
function soundMenu(e) {
  const E = !e.music && !e.effects;
  return `<details name="quizoo-preferences" class="preferences-menu sound-menu" data-muted="${E}"><summary aria-label="${escapeHtml(label("sound"))}"><span>${label("sound")}</span><span class="menu-chevron" aria-hidden="true"></span></summary>
    <div class="preferences-panel sound-options">
      ${["music", "effects"]
        .map((t) => {
          const a = Math.round(e[t] * 100);
          return `<label class="volume-option"><span>${label(t)}</span><output aria-hidden="true">${a}%</output>
          <input type="range" name="quiz-volume-${t}" min="0" max="100" value="${a}" style="--level:${a}%" aria-label="${escapeHtml(label(t))}"></label>`;
        })
        .join("")}
      <div class="sound-footer"><span role="status">${label(E ? "soundMuted" : "soundActive")}</span>
        <button type="button" class="subtle" data-action="mute-sound" ${E ? "disabled" : ""}>${label("mute")}</button></div>
    </div>
  </details>`;
}
function s8(e) {
  (e.style.setProperty("--level", e.value + "%"),
    (e.closest("label").querySelector("output").value = e.value + "%"));
}
function E3(e, E) {
  const t = !E.music && !E.effects;
  ((e.dataset.muted = String(t)),
    (e.querySelector('[role="status"]').textContent = label(
      t ? "soundMuted" : "soundActive",
    )),
    (e.querySelector('[data-action="mute-sound"]').disabled = t));
}
function bindMenus(e, E) {
  const t = () => e.querySelector(".preferences-menu[open]");
  (document.addEventListener("pointerdown", (a) => {
    const n = t();
    n && !n.contains(a.target) && (n.open = !1);
  }),
    document.addEventListener("keydown", (a) => {
      const n = t();
      !n ||
        a.key !== "Escape" ||
        (a.preventDefault(), (n.open = !1), n.querySelector("summary").focus());
    }),
    e.addEventListener("click", (a) => {
      const n = a.target.closest("[data-language]");
      n && E(n.dataset.language);
    }),
    e.addEventListener("keydown", (a) => {
      const n = a.target.closest(".language-menu");
      if (!n) return;
      const o = [...n.querySelectorAll("[data-language]")],
        r = o.indexOf(a.target);
      if (r === -1 && !["ArrowDown", "ArrowUp"].includes(a.key)) return;
      const l = {
        ArrowDown: (r + 1) % o.length,
        ArrowUp: ((r === -1 ? 0 : r) - 1 + o.length) % o.length,
        Home: 0,
        End: o.length - 1,
      };
      if (!Object.hasOwn(l, a.key)) return;
      a.preventDefault();
      const d = o[l[a.key]];
      n.open
        ? d.focus()
        : ((n.open = !0),
          requestAnimationFrame(() => {
            n.open && d.focus();
          }));
    }));
}
const app = document.querySelector("#app");
app.innerHTML =
  '<header></header><main id="main"><div id="notice" role="status" aria-live="polite"></div><div id="view"></div></main><footer></footer>';
const header = app.querySelector("header"),
  footer = app.querySelector("footer"),
  view = app.querySelector("#view"),
  noticeRegion = app.querySelector("#notice");
app.addEventListener("click",event=>{
  const frame=event.target.closest("[data-frame-choice]");
  if(frame)chooseFrame(frame.closest("form").querySelector(".v3-stage"),frame.dataset.frameChoice);
});
bindMenus(header, changeLanguage);
app.addEventListener("click", (event) => {
  const control = event.target.closest("[data-side]");
  if (!control) return;
  const row = control.closest(".lineup");
  const current = row.querySelector(".lead-actor .avatar").dataset.character;
  feature =
    avatarKeys[
      (avatarKeys.indexOf(current) +
        Number(control.dataset.side) +
        avatarKeys.length) %
        avatarKeys.length
    ];
  row.innerHTML = lineup();
  row
    .querySelector('.cast-control [data-side="' + control.dataset.side + '"]')
    .focus({
      preventScroll: true,
    });
  refreshCast(view);
});
document.title = appName;
let session,
  account = {},
  page = "",
  routeId = "",
  revision = 0,
  message = "",
  busy = !1,
  authMode = "login",
  authEmail = "",
  dashboard = null,
  studioReport = null,
  studioReportFailure = false,
  studioReportTab = "summary",
  studioReportWrongOnly = false,
  studioReportRequest = 0,
  draft = null,
  previewing = !1,
  catalog = null,
  practice = null,
  roomState = null,
  clockOffset = 0,
  analysis,
  searchText = "",
  timerKey = "",
  pendingChoice,
  historyRows,
  a1,
  b8,
  seenPlayers = new Set(),
  roomSyncGate = createRoomSyncGate(),
  pollJitter = 0,
  lastSync = 0,
  unsubscribe = () => {},
  pollTimer,
  pendingPin = sessionStorage.getItem("quiz-pending-pin");
const signedIn = () => session?.user && !session.user.is_anonymous,
  canHost = () => teacherRole() || (verifiedHosts && signedIn() && account.canHost === true),
  navigate = (e) => {
    location.hash = "#/" + e;
  },
  apiErrors = {
    forbidden: "forbidden",
    invalid_quiz: "invalidQuiz",
    invalid_email: "invalidEmail",
    invalid_choice: "invalidChoice",
    answer_closed: "expired",
    room_changed: "roomChanged",
    profile_required: "profile",
    question_missing: "empty",
    email_not_confirmed: "emailUnconfirmed",
    over_email_send_rate_limit: "emailRateLimit",
    over_request_rate_limit: "emailRateLimit",
    email_address_not_authorized: "emailDeliveryError",
    email_address_invalid: "emailDeliveryError",
    googleUnavailable: "googleUnavailable",
    otp_expired: "invalidEmailCode",
  },
  notifyUser = (e) => {
    ((message = e), (noticeRegion.textContent = e ? label(e) : ""));
    if (e) notice(noticeRegion, e === "saved" || e === "emailSent");
  },
  errorKey = (e, E = "network") =>
    apiErrors[e.code] ??
    apiErrors[e.message] ??
    (e.message === "missingConfig" ? "missingConfig" : E);
function renderNav() {
  const e = currentTheme(),
    E = brandAssets(e);
  ((header.innerHTML = `<nav aria-label="${label("home")}"><a class="brand" ${quizStudioStandalone?`aria-label="${escapeHtml(appName)}" `:""}href="${quizStudioStandalone?"#/quiz-studio/home":"#/"}" ${!quizStudioStandalone&&page==="room"?'data-room-exit':""} ${!page||quizStudioStandalone&&page==="quiz-studio"&&routeId==="home"?'aria-current="page"':""}><img class="brand-icon" alt="" width="28" height="28" src="${E.quizoo}">${quizStudioStandalone?'<span class="qs-brand-text">Quizoo <span>Studio</span></span>':`<span data-brand-label>${escapeHtml(page==="room"?label("roomExit"):appName)}</span>`}</a>
    <div class="nav-actions">${languageMenu(preferences.language)}${soundMenu(levels)}
    <button type="button" data-action="theme" class="theme-button" title="${label(e === "dark" ? "light" : "dark")}"
      aria-label="${label(e === "dark" ? "light" : "dark")}">${e === "dark" ? "☼" : "☾"}</button><span class="profile-slot"></span></div>
  </nav>`),
    renderProfileLink());
  const t = `<img width="26" height="26" src="${E.labs}" alt="">Designed &amp; Developed by Sezar Labs`;
  footer.innerHTML = `<span class="labs-credit">${t}</span>`;
}
function renderProfileLink() {
  const e = header.querySelector(".profile-slot");
  if (!e) return;
  if(quizStudioStandalone&&!signedIn()){e.replaceChildren();delete e.dataset.state;return}
  const E = signedIn() ? account.profile : null,
    t = signedIn()
      ? "profile"
      : page === "room" && session?.user?.is_anonymous
        ? ""
        : "login",
    a = JSON.stringify([t, E?.avatar, E?.frame, E?.look, page === t]);
  e.dataset.state !== a &&
    ((e.dataset.state = a),
    (e.innerHTML = t
      ? `<a class="profile-shortcut" href="#/${t}" aria-label="${escapeHtml(label(t === "login" ? "accountLogin" : t))}"
    ${page === t ? 'aria-current="page"' : ""}>
    ${E?.avatar ? avatarMarkup(E.avatar, E.frame) : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="8" r="3.3"/><path d="M5 20v-1a7 7 0 0 1 14 0v1" stroke-linecap="round"/></svg>'}
    <span class="profile-shortcut-text">${label(t)}</span></a>`
      : ""));
}
let $8, X1, e8, C8;
const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
function fitPlayerQuestion(scene,previousScroll){
  if(!scene?.isConnected)return;
  const content=scene.querySelector('.arena-question-content');
  if(!content)return;
  const scroll=previousScroll??content.scrollTop;
  scene.removeAttribute('data-scroll-assist');
  scene.toggleAttribute('data-scroll-assist',scene.scrollHeight>innerHeight+8);
  if(scene.hasAttribute('data-scroll-assist'))content.scrollTop=scroll;
}
window.addEventListener('resize',()=>fitPlayerQuestion(view.querySelector('.scene-question')));
function setView(e, E = "") {
  const oldQuestion=view.querySelector('.scene-question');
  const oldQuestionScroll=oldQuestion?.querySelector('.arena-question-content')?.scrollTop??0;
  const oldLobbyScene=view.querySelector("[data-lobby-room]");
  const oldReactionFocus=oldLobbyScene?.querySelector("[data-lobby-reactions]")?.contains(document.activeElement)?document.activeElement.dataset.id||"summary":null;
  const activeElement=document.activeElement;
  const oldEditFocus=oldLobbyScene?.querySelector("[data-lobby-edit][open]")?.contains(activeElement)?activeElement:null;
  const oldEditSelection=oldEditFocus instanceof HTMLInputElement&&oldEditFocus.type==="text"&&oldEditFocus.selectionStart!==null?[oldEditFocus.selectionStart,oldEditFocus.selectionEnd,oldEditFocus.selectionDirection]:null;
  const oldNamesFocus=oldLobbyScene?.querySelector(".lobby-names")?.contains(activeElement)?activeElement.dataset.lobbyFocus||"summary":null;
  const oldQualityFocus=oldLobbyScene?.querySelector("[data-lobby-quality]")===activeElement;
  const oldTv=view.querySelector("[data-host-room]"),oldTvBoard=oldTv?.querySelector(".lobby-tv-board"),oldTvScroll=oldTvBoard?.scrollTop??0,oldTvKey=$8;
  const oldTvAtBottom=!!oldTvBoard&&oldTvBoard.scrollHeight>oldTvBoard.clientHeight+2&&oldTvBoard.scrollHeight-oldTvBoard.clientHeight-oldTvScroll<=3;
  const t = view.contains(document.activeElement)
      ? document.activeElement
      : null,
    a = Number(
      view.querySelector("[data-practice-progress]")?.dataset
        .practiceProgress ?? 0,
    ),
    n = view.querySelector('.question-card .choice[aria-pressed="true"]')
      ?.dataset.id;
  view.toggleAttribute("data-competition", v3);
  app.toggleAttribute("data-quiz-studio-view",quizStudioEnabled&&["quiz-studio","studio-report"].includes(page));
  app.toggleAttribute("data-quiz-studio-standalone",quizStudioStandalone);
  ((view.dataset.page = page || "home"), renderProfileLink());
  const o = header.querySelector(".brand");
  const roomExit=page==="room",brandLabel=o.querySelector("[data-brand-label]");
  o.toggleAttribute("data-room-exit",roomExit);
  if(brandLabel&&brandLabel.textContent!==(roomExit?label("roomExit"):appName))brandLabel.textContent=roomExit?label("roomExit"):appName;
  (page
    ? o.removeAttribute("aria-current")
    : o.setAttribute("aria-current", "page"),
    (view.innerHTML = e),
    maintainLobbyScene(view,oldLobbyScene),
    mountStudio(view.querySelector("form.v3"),label));
  const restoredLobby=view.querySelector("[data-lobby-room]");
  if(restoredLobby?.dataset.lobbyRoom===oldLobbyScene?.dataset.lobbyRoom&&restoredLobby?.dataset.lobbyPhase==="waiting"){
    if(oldEditFocus?.isConnected&&restoredLobby.contains(oldEditFocus)&&oldEditFocus.closest("[data-lobby-edit]")?.open&&!oldEditFocus.disabled){
      oldEditFocus.focus({preventScroll:true});
      if(oldEditSelection)oldEditFocus.setSelectionRange(...oldEditSelection);
    }else if(oldNamesFocus){
      const names=restoredLobby.querySelector(".lobby-names");
      const target=oldNamesFocus==="summary"?names?.querySelector("summary"):names?.querySelector('[data-lobby-focus="'+CSS.escape(oldNamesFocus)+'"]');
      (target||names?.querySelector("summary"))?.focus({preventScroll:true});
    }else if(oldQualityFocus){
      restoredLobby.querySelector("[data-lobby-quality]:not(:disabled)")?.focus({preventScroll:true});
    }
  }
  if(oldReactionFocus){const next=view.querySelector("[data-lobby-room]");if(next?.dataset.lobbyRoom===oldLobbyScene?.dataset.lobbyRoom&&next.dataset.lobbyPhase==="waiting"){const panel=next.querySelector("[data-lobby-reactions]");const target=oldReactionFocus==="summary"?panel?.querySelector("summary"):panel?.querySelector("[data-id=\""+CSS.escape(oldReactionFocus)+"\"]:not(:disabled)");(target||panel?.querySelector("summary"))?.focus({preventScroll:true});}}
  // Long questions scroll in their own region; the timer and exit remain separate.
  const playerScene=view.querySelector('.scene-question');
  if(playerScene){playerScene.dataset.questionKey=[routeId,roomState?.position].join(':');requestAnimationFrame(()=>fitPlayerQuestion(playerScene,oldQuestion?.dataset.questionKey===playerScene.dataset.questionKey?oldQuestionScroll:0))}
  if (!view.querySelector("form.v3")) refreshCast(view);
  feedback(view);
  const r = [page, routeId, E].join(":");
  if(page==="host"&&r===oldTvKey){const nextTv=view.querySelector("[data-host-room]");if(nextTv?.dataset.hostRoom===oldTv?.dataset.hostRoom){const board=nextTv?.querySelector(".lobby-tv-board");if(board)board.scrollTop=oldTvAtBottom?board.scrollHeight:oldTvScroll;}}
  r !== $8
    ? (["room", "host", "practice"].includes(page) || playEffect("page"),
      ($8 = r),
      motionQuery.matches ||
        (reveal(view),
        view
          .querySelectorAll(
            ".path,.profile-heading,.v3,.auth-card,.quiz-card,.podium-card,.desk",
          )
          .forEach((y, $) =>
            y.animate(
              [
                {
                  opacity: 0.6,
                  transform: "translateY(9px)",
                },
                {
                  opacity: 1,
                  transform: "none",
                },
              ],
              {
                duration: 300,
                delay: Math.min($, 3) * 42,
                easing: "cubic-bezier(.2,.75,.25,1)",
              },
            ),
          ),
        view.querySelectorAll(".question-card .choice").forEach((y, $) =>
          y.animate(
            [
              {
                opacity: 0.48,
                transform: "translateY(7px)",
              },
              {
                opacity: 1,
                transform: "none",
              },
            ],
            {
              duration: 245,
              delay: $ * 34,
              easing: "cubic-bezier(.2,.75,.25,1)",
              fill: "backwards",
            },
          ),
        ),
        animateProgress(view, a),
        animateResults(view, preferences.language, motionQuery),
        view.querySelector(".question-stage .bonus-sticker")?.animate(
          [
            {
              opacity: 0.28,
              transform: "translateY(5px) scale(.77) rotate(-13deg)",
            },
            {
              opacity: 1,
              transform: "rotate(-5deg)",
            },
          ],
          {
            duration: 540,
            easing: "cubic-bezier(.23,1.55,.35,1)",
          },
        )))
    : t?.name === "roster-search"
      ? view.querySelector('[name="roster-search"]')?.focus({
          preventScroll: !0,
        })
      : t?.dataset.action &&
        [...view.querySelectorAll("button[data-action]:enabled")]
          .find(
            (d) =>
              d.dataset.action === t.dataset.action &&
              d.dataset.id === t.dataset.id,
          )
          ?.focus({
            preventScroll: !0,
          });
  const l = view.querySelector('.question-card .choice[aria-pressed="true"]');
  l &&
    n !== l.dataset.id &&
    !motionQuery.matches &&
    l.animate(
      [
        {
          transform: "scale(.982)",
        },
        {
          transform: "scale(1.008)",
          offset: 0.55,
        },
        {
          transform: "none",
        },
      ],
      {
        duration: 285,
        easing: "ease-out",
      },
    );
}
document.addEventListener("visibilitychange",()=>view.querySelector("[data-lobby-room]")?.toggleAttribute("data-hidden",document.hidden));
motionQuery.addEventListener("change", () => {
  motionQuery.matches &&
    view
      .getAnimations({
        subtree: !0,
      })
      .forEach((e) => e.cancel());
});
function onRosterChange() {
  if (page !== "host" || !roomState) return;
  if (roomState.phase === "lobby") {
    b8 !== routeId &&
      ((b8 = routeId),
      (seenPlayers = new Set(roomState.roster.map((t) => t.id))));
    for (const t of view.querySelectorAll("[data-player]")) {
      const a = t.dataset.player;
      seenPlayers.has(a) ||
        (seenPlayers.add(a),
        t.querySelector(".avatar")?.classList.add("avatar-arrived"));
    }
  }
  const e = "quiz-celebrated:" + routeId,
    E = view.querySelector(".podium-card");
  E &&
    !sessionStorage.getItem(e) &&
    (sessionStorage.setItem(e, "1"),
    E.classList.add("celebrated"),
    playEffect("victory"));
}
function render() {
  let e;
  switch (page) {
    case "login":
      e = authView(authMode, authEmail);
      break;
    case "reset-password":
      e = signedIn() ? passwordView() : authView("recovery", authEmail);
      break;
    case "profile":
      e = signedIn()
        ? profileView(account.profile ?? {}, !1, historyRows)
        : studioForm(guestProfile(), label, "localAvatar", "");
      break;
    case "join":
      e = profileView({}, !0);
      break;
    case "management":
      e = !canManage() ? placeholder("forbidden") : dashboard ?
        managementView(dashboard,{label,link,button,escapeHtml,language:preferences.language}) :
        message ? button("retry","retry") : placeholder("loading");
      break;
    case "panel":
      e = signedIn()
        ? account.profile
          ? account.role === "teacher" && dashboard
            ? teacherDashboard(dashboard)
            : account.role === "admin" && dashboard
              ? adminDashboard(dashboard)
              : account.role
                ? placeholder("loading")
                : studentDashboard(account)
          : profileView()
        : authView(authMode, authEmail);
      if(canManage())e='<div class="actions">'+link("management","management/rooms-0","button secondary")+'</div>'+e;
      break;
    case "quiz-studio":
      e = signedIn()
        ? account.profile
          ? canHost()
            ? dashboard
              ? quizStudioView(dashboard,draftShelf(session.user.id).list(),routeId,{label,escapeHtml,button,link,backHref:quizStudioStandalone?mainQuizooUrl:"#/",reportsEnabled:studioReportsEnabled})
              : card(placeholder(message ? "retry" : "loading")+(message?button("retry","retry"):""))
            : card(heading("quizStudio")+placeholder("verifyAccount"),"narrow")
          : profileView()
        : quizStudioStandalone
          ? quizStudioGate({label,escapeHtml,button,authMirror:studioAuthMirror,authPending:studioAuthPending,studioCanonicalUrl,mainQuizooUrl})
          : card(heading("quizStudio")+placeholder("qsLogin")+button("login","host-login","primary"),"narrow");
      break;
    case "studio-report":
      e = !studioReportsEnabled || !validStudioRoomId(routeId)
        ? card(heading("srTitle")+placeholder("srUnavailable"),"narrow")
        : !signedIn()
          ? card(heading("srTitle")+placeholder("srAccess")+button("login","host-login","primary"),"narrow")
          : !account.profile ? profileView()
          : !canHost()||studioReportFailure
            ? card(heading("srTitle")+placeholder("srUnavailable")+link("qsSessions","quiz-studio/sessions","button secondary"),"narrow")
            : studioReport
              ? studioReportView(studioReport,{label,escapeHtml,tab:studioReportTab,locale:preferences.language,wrongOnly:studioReportWrongOnly,roomId:routeId})
              : card(heading("srTitle")+placeholder("loading"),"narrow");
      break;
    case "create-quiz":
    case "create-room":
    case "host-tools":
      e = signedIn()
        ? account.profile
          ? canHost()
            ? dashboard
              ? page === "create-room"
                ? createRoomView(dashboard)
                : teacherDashboard(dashboard)
              : card(
                  placeholder(message ? "retry" : "loading") +
                    (message ? button("retry", "retry") : ""),
                )
            : card(
                heading("openRoom") +
                  (verifiedHosts ? placeholder("verifyAccount") : placeholder("hostPermission") +
                  link("teacherApply", "panel", "button primary")),
                "narrow",
              )
          : profileView()
        : card(
            heading(page==="create-quiz"?"newQuiz":"openRoom") +
              placeholder("hostLogin") +
              button("login", "host-login", "primary"),
            "narrow",
          );
      break;
    case "editor":
      e = draft && (!v3 || draftOwner===session?.user?.id)
        ? (quizStudioEnabled?link("quizStudio","quiz-studio/home","qs-editor-back"):"")+editorView(draft, previewing)
        : link("panel", "panel", "button");
      break;
    case "library":
    case "practice":
      ((e =
        page === "practice" && practice
          ? practiceView(practice, pendingChoice?.choice, account.profile)
          : catalog
            ? catalogView(catalog)
            : placeholder("loading")),
        page === "library" && (e += link("edit", "editor", "button")));
      break;
    case "room":
    case "host": {
      const E = new Map(
          [...view.querySelectorAll("[data-player]")].map((r) => [
            r.dataset.player,
            r.getBoundingClientRect().top,
          ]),
        ),
        t = new Map(
          [...view.querySelectorAll("[data-room-metric]")].map((r) => [
            r.dataset.roomMetric,
            r.textContent,
          ]),
        ),
        a = [...view.querySelectorAll("details[open][data-report]")].map(
          (r) => r.dataset.report,
        ),
        n =
          roomState?.phase === "question"
            ? timerState(roomState, clockOffset)
            : null;
      timerKey = n ? [n.countdown, n.expired].join(":") : "";
      const o =
        roomState?.position === pendingChoice?.position
          ? pendingChoice?.choice
          : null;
      if (
        ((e = roomState
          ? page === "host"
            ? hostRoom(roomState, n, analysis, searchText)
            : studentRoom(roomState, n, o)
          : card(
              placeholder(message ? "retry" : "loading") +
                button("retry", "retry"),
            )),
        setView(
          (examEnabled ? examStatus(roomState,page==="host",label,escapeHtml) : "")+e,
          roomState
            ? [
                roomState.phase,
                roomState.position,
                n?.countdown,
                page==="room" && v3 && roomState.phase==="question" ? "live" : !!roomState.question,
              ].join(":")
            : "loading",
        ),
        onRosterChange(),
        roomState?.phase === "question" && roomState.question && !n.countdown)
      ) {
        const r = routeId + ":" + roomState.position;
        r !== X1 && ((X1 = r), !(v3 && legacy) && roomState.question.bonus && playEffect("bonus"));
      }
      if (
        (playMusic(
          page === "room" &&
            roomState?.phase === "question" &&
            !n.countdown &&
            !n.expired,
        ),
        roomState?.phase === "question" &&
          page === "host" &&
          !motionQuery.matches)
      ) {
        for (const r of view.querySelectorAll("[data-room-metric]"))
          t.has(r.dataset.roomMetric) &&
            t.get(r.dataset.roomMetric) !== r.textContent &&
            r.querySelector("b").animate(
              [
                {
                  opacity: 0.42,
                  transform: "translateY(3px)",
                },
                {
                  opacity: 1,
                  transform: "none",
                },
              ],
              230,
            );
        for (const r of view.querySelectorAll("[data-player]")) {
          const l =
            (E.get(r.dataset.player) ?? r.getBoundingClientRect().top) -
            r.getBoundingClientRect().top;
          l &&
            r.animate(
              [
                {
                  transform: `translateY(${l}px)`,
                },
                {
                  transform: "none",
                },
              ],
              {
                duration: 240,
                easing: "ease-out",
              },
            );
        }
      }
      view.querySelectorAll("details[data-report]").forEach((r) => {
        r.open = a.includes(r.dataset.report);
      });
      return;
    }
    default:
      e = homeView(signedIn(), appName);
  }
  setView(
    e,
    page === "practice"
      ? (practice?.position ?? "")
      : page === "login"
        ? authMode
        : "",
  );
}
async function loadAccount() {
  account = signedIn() ? await rpc("me") : {};
  feature = null;
  if (account.profile && account.profile.look == null)
    account.profile = decorate(session.user.id, account.profile);
  renderProfileLink();
}
async function loadDashboard(e) {
  if (!canHost()) return;
  const E =
    page === "panel" && account.role === "admin"
      ? await rpc("admin")
      : await rpc("teacher");
  e === revision &&
    JSON.stringify(E) !== JSON.stringify(dashboard) &&
    ((dashboard = E), render());
}
async function loadStudioReport(e = revision, offset=0, participant=null, tab="summary") {
  if(!studioReportsEnabled||page!=="studio-report"||!signedIn()||!canHost()||!validStudioRoomId(routeId))return;
  const request=++studioReportRequest,owner=session.user.id,room=routeId;
  const current=()=>e===revision&&request===studioReportRequest&&routeId===room&&page==="studio-report"&&session?.user?.id===owner&&signedIn()&&canHost();
  try {
    const data=validateStudioReport(await rpc("studio_report",{room,player_offset:offset,participant}));
    if(!current())return;
    if(data.playerOffset!==offset||(participant===null ? data.detail!==null : data.detail?.id!==participant))throw Error("report mismatch");
    studioReport=data;studioReportFailure=false;studioReportTab=tab;studioReportWrongOnly=false;render();
    if(tab==="detail")view.querySelector("[data-report-detail]")?.focus();
  } catch {
    if(!current())return;
    studioReport=null;studioReportFailure=true;render();
  }
}
async function syncRoom(e = revision, urgent = false) {
  if (e !== revision || !["room", "host"].includes(page)) return;
  const gate = roomSyncGate;
  if (!gate.begin(urgent)) return;
  lastSync = Date.now();
  const E = lastSync;
  try {
    const t = examEnabled ? await rpc("exam_snapshot",{room:routeId,as_host:page==="host"}) :
      await rpc(page === "room" ? "student_room" : "host_room", {
      room: routeId,
    });
    if (e !== revision) return;
    clockOffset = Date.parse(t.serverTime) - (E + Date.now()) / 2;
    const { serverTime: a, ...n } = t;
    // A room poll issued before our confirmed reaction can return an older CAS
    // revision. Keep the confirmed self event only, never peers or disabled flag.
    const prevLobby=roomState?.lobbyScene,nextLobby=n.lobbyScene;
    if(page==="room"&&n.phase==="lobby"&&roomState?.phase==="lobby"&&prevLobby?.reactionsEnabled===true&&nextLobby?.reactionsEnabled===true&&Number.isSafeInteger(prevLobby.reactionRevision)&&Number.isSafeInteger(nextLobby.reactionRevision)&&nextLobby.reactionRevision<prevLobby.reactionRevision){
      const own=prevLobby.actors?.find(a=>a.self)?.reaction;
      n.lobbyScene={...nextLobby,reactionRevision:prevLobby.reactionRevision,actors:(nextLobby.actors??[]).map(a=>a.self?{...a,reaction:own}:a)};
    }

    page === "room" &&
      n.phase === "question" &&
      n.position === roomState?.position &&
      roomState.choice != null &&
      (n.choice ??= roomState.choice);
    if(page==="room" && n.phase==="intermission" && roomState?.name)
      Object.assign(n,{name:roomState.name,avatar:roomState.avatar,look:roomState.look,frame:roomState.frame});
    if(page==="host" && n.phase==="intermission" && n.position===roomState?.position){n.question ??= roomState.question;n.pin ??= roomState.pin;n.title ??= roomState.title;}
    const o = JSON.stringify(n) !== JSON.stringify(roomState);
    if(n.phase==="intermission" && roomState?.phase!=="intermission")previousRound=null;
    if (
      ((roomState = n),
      message === "network" && notifyUser(""),
      o && render(),
      !legacy && page === "host" && roomState.scoreVersion!==3 && roomState.phase === "finished" && !analysis)
    ) {
      const r = await rpc("room_analysis", {
        room: routeId,
      });
      e === revision &&
        ((analysis = r),
        view.insertAdjacentHTML(
          "beforeend",
          analysisView(roomState, analysis),
        ));
    }
  } catch (t) {
    e === revision && notifyUser(errorKey(t));
  } finally {
    const followUp = gate.finish();
    if (e === revision && gate === roomSyncGate && followUp) await syncRoom(e);
  }
}
async function route() {
  examWatch?.reset();
  const e = ++revision;
  studioReport=null;studioReportFailure=false;studioReportTab="summary";studioReportWrongOnly=false;++studioReportRequest;
  if (
    (app.querySelector("dialog[open]")?.close(),
    C8?.skipTransition(),
    unsubscribe(),
    (unsubscribe = () => {}),
    clearInterval(pollTimer),
    ([page, routeId] = (
      location.hash.startsWith("#/") ? location.hash.slice(2) : ""
    ).split("/")),
    (roomState = dashboard = historyRows = analysis = null),
    (searchText = ""),
    playMusic(!1),
    (X1 = e8 = null),
    (pendingChoice = null),
    (roomSyncGate = createRoomSyncGate()),
    (pollJitter = Math.floor(Math.random() * 1000)),
    (lastSync = 0),
    notifyUser(""),
    page === "login" && signedIn())
  ) {
    navigate("panel");
    return;
  }
  if (
    page === "join" &&
    (!/^\d{6}$/.test(routeId ?? "") || !session?.user?.is_anonymous)
  ) {
    navigate("");
    return;
  }
  if(studioAuthBlocked && (page!=="quiz-studio"||routeId!=="home")){
    location.replace("#/quiz-studio/home");return;
  }
  if(lobbySceneEnabled&&page==="room"&&session?.user&&/^[a-f0-9-]{36}$/i.test(routeId??""))preloadLobbyAvatar(selected().avatar);
  previousRound=null;
  manual=false;
  if(v3 && page==="host") try { manual=sessionStorage.getItem("quiz-manual:"+routeId)==="true"; } catch {}
  // The independent authoring host is never a player-join surface. Keep the
  // existing same-origin workspace intact for fallback or migration.
  if(quizStudioStandalone && ["","join","room","practice"].includes(page)){
    location.replace("#/quiz-studio/home");return;
  }
  if(page==="quiz-studio"){
    if(!quizStudioEnabled)return navigate("");
    if(routeId!==normalizeStudioTab(routeId))return navigate("quiz-studio/"+normalizeStudioTab(routeId));
    if(signedIn() && !account.profile)sessionStorage.setItem("quiz-create-after-login","studio");
  }
  if(page==="studio-report"){
    if(!studioReportsEnabled||!validStudioRoomId(routeId))return navigate("quiz-studio/sessions");
    if(signedIn()&&!account.profile)sessionStorage.setItem("quiz-create-after-login","report:"+routeId);
  }
  if(!v3 && page==="create-quiz")return navigate("");
  if (v3 && page==="create-quiz" && signedIn()) {
    if (account.profile && canHost()) {actions["new-quiz"]();return;}
    if (!account.profile) sessionStorage.setItem("quiz-create-after-login","quiz");
  }
  if (page === "practice" && !practiceEnabled) return navigate("");
  if (page === "library" && (v3 || !teacherRole())) return navigate("editor");
  if (["editor", "library"].includes(page) && !canHost()) {
    navigate("panel");
    return;
  }
  if(v3 && ["editor","library"].includes(page) && (!draft || draftOwner!==session.user.id)){
    draft=null;
    try {
      const id=sessionStorage.getItem("quiz-editor:"+session.user.id);
      const ref=id && draftShelf(session.user.id).read(id);
      if(ref) beginDraft(ref.data,ref);
    } catch {notifyUser("draftError");}
    if(!draft) return navigate("create-room");
  }
  if (page === "library" && !draft) {
    navigate("panel");
    return;
  }
  (["practice", "library"].includes(page) &&
    (catalog = newCatalog(page === "library")),
    page !== "practice" && (practice = null));
  // A previously displayed operator link is not authorization. Recheck on
  // panel entry, hiding the link until the server confirms the current account.
  const recheckDeveloper = developerEnabled && page === "panel" &&
    signedIn();
  if (recheckDeveloper) account.canDevelop = false;
  const E = ["home", "login", "create-room", "profile"];
  if (
    E.includes(view.dataset.page) &&
    E.includes(page || "home") &&
    view.dataset.page !== (page || "home") &&
    document.startViewTransition &&
    !motionQuery.matches
  ) {
    const t = document.startViewTransition(() => {
      e === revision && render();
    });
    if (((C8 = t), await t.updateCallbackDone, e !== revision)) return;
  } else render();
  try {
    if (recheckDeveloper) {
      const userId = session.user.id;
      try {
        const current = await rpc("me");
        if (e !== revision || session?.user?.id !== userId) return;
        account.canDevelop = current?.canDevelop === true;
        render();
      } catch {
        // Network/authorization uncertainty leaves the operator link hidden.
        if (e !== revision || session?.user?.id !== userId) return;
      }
    }
    if(page==="studio-report"){await loadStudioReport(e);return;}
    if(page==="management"){
      if(!canManage())return;
      const [,section,index]=/^(rooms|quizzes)-(\d{1,5})$/.exec(routeId)||[];
      if(!section || Number(index)>10000)return navigate("management/rooms-0");
      const userId = session.user.id;
      let data;
      try {
        data = await rpc("management_v1",{section,page_index:Number(index)});
      } catch (error) {
        // A delayed forbidden response must invalidate the same account even
        // if the user has already navigated to another page.
        if (error?.message === "forbidden" && session?.user?.id === userId) {
          account.canDevelop = false;
          if (page === "management" || page === "panel") render();
        }
        throw error;
      }
      if(e===revision && canManage()){dashboard=data;render()}
      return;
    }
    if (!legacy && page === "profile" && signedIn()) {
      const t = await rpc("my_history");
      if (e === revision) {
        historyRows = t;
        const a = view.querySelector("[data-profile-history]");
        a && (a.innerHTML = historyView(t));
      }
    }
    if (
      (page === "panel" &&
        signedIn() &&
        (await loadDashboard(e),
        account.role === "admin" &&
          e === revision &&
          (pollTimer = setInterval(() => {
            busy || loadDashboard(e).catch((t) => notifyUser(errorKey(t)));
          }, 4e3))),
      ["create-room", "host-tools","quiz-studio"].includes(page) &&
        signedIn() &&
        (page!=="quiz-studio" || account.profile) &&
        canHost() &&
        (await loadDashboard(e)),
      ["practice", "library"].includes(page))
    ) {
      const t = catalog;
      try {
        await loadCatalog(t);
      } catch (a) {
        throw ((t.failed = !0), a);
      } finally {
        e === revision && render();
      }
    }
    if (["room", "host"].includes(page)) {
      if (
        !session ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          routeId ?? "",
        )
      ) {
        notifyUser("forbidden");
        return;
      }
      let t = !1;
      ((unsubscribe = subscribeToRoom(
        routeId,
        () => {
          e === revision && syncRoom(e, true);
        },
        (a) => {
          t = a;
        },
      )),
        await syncRoom(e),
        e === revision &&
          (pollTimer = setInterval(() => {
            if (busy || ["finished", "closed"].includes(roomState?.phase))
              return;
            const a = roomPollDelay({
              host: page === "host", phase: roomState?.phase,
              hasQuestion: !!roomState?.question || roomState?.choice!=null, connected: t, jitter: pollJitter,
            });
            if (shouldPollRoom({ now: Date.now(), lastSync, delay: a,
              ends: roomState?.ends, offset: clockOffset, jitter: pollJitter,
              host: page === "host", phase: roomState?.phase,
            })) syncRoom(e);
          }, 250)));
    }
  } catch (t) {
    e === revision &&
      (notifyUser(errorKey(t)),
      page==="management" && t.message==="forbidden" && (account.canDevelop=false),
      ["create-room", "host-tools","management","quiz-studio"].includes(page) && render());
  }
}
function clearPending() {
  ((pendingPin = null), sessionStorage.removeItem("quiz-pending-pin"));
}
function saveGuest(e){
  localStorage.setItem(guestKey,JSON.stringify({avatar:e.avatar,look:clean(e.avatar,JSON.parse(e.look))}));
  feature=null;
}
async function joinRoom(e, E = null, t = null, customization = null) {
  if(lobbySceneEnabled&&(!E?.trim()||Array.from(E.trim()).length>60))throw new Error("roomNickname");
  // Explicit Join discloses only the chosen room nickname and sanitized public
  // cosmetic choices. Never forward account labels or profile metadata.
  if(lobbySceneEnabled && t===null && signedIn() && account.profile){
    t=resolveKey(account.profile.avatar);
    customization=clean(t,account.profile.look);
  }
  if(lobbySceneEnabled)preloadLobbyAvatar(t??account.profile?.avatar);
  const a = await rpc(lobbySceneEnabled?"join_lobby":customization ? "join_avatar" : "join", {
    ...(lobbySceneEnabled?{disclose_nickname:true,customization:customization??null}:{}),
    ...(customization ? {customization} : {}),
    room_pin: e,
    display_name: E,
    icon: t,
  });
  if (!a) {
    notifyUser("pinError");
    return;
  }
  (clearPending(), navigate("room/" + a));
}
async function checkPin(e,nickname=null) {
  if (!session) {
    try {
      ({ session: session } = await unwrap(supabase?.auth.signInAnonymously()));
    } catch (error) {
      if (isGuestSignInRateLimited(error)) {
        notifyUser("guestRateLimit");
        return;
      }
      throw error;
    }
  }
  if (!(await rpc("pin", { room_pin: e }))) {
    notifyUser("pinError");
    return;
  }
  if(lobbySceneEnabled)preloadLobbyRoom();
  signedIn()
    ? account.profile
      ? await joinRoom(e,lobbySceneEnabled?nickname:null)
      : ((pendingPin = e),
        sessionStorage.setItem("quiz-pending-pin", e),
        navigate("profile"))
    : navigate("join/" + e);
}
async function afterSignIn(e) {
  ((session = e), await loadAccount(), navigate(landingPage()));
}
function landingPage() {
  return account.profile
    ? sessionStorage.getItem("quiz-create-after-login")
      ? (()=>{const target=sessionStorage.getItem("quiz-create-after-login");sessionStorage.removeItem("quiz-create-after-login");return studioReportsEnabled&&target.startsWith("report:")&&validStudioRoomId(target.slice(7))?"studio-report/"+target.slice(7):target==="quiz"?"create-quiz":target==="studio"&&quizStudioEnabled?"quiz-studio/home":"create-room"})()
      : quizStudioStandalone ? "quiz-studio/home" : "panel"
    : "profile";
}
const forms = {
    "otp-send": async ({ email: e }) => sendEmailCode(e),
    "otp-verify": async ({ code: e }) => {
      if (!/^[0-9]{6}$/.test(e)) throw new Error("invalidEmailCode");
      const E = await unwrap(
        supabase?.auth.verifyOtp({
          email: authEmail,
          token: e,
          type: "email",
        }),
      );
      await afterSignIn(E.session);
    },
    pin: async (e) => checkPin(e.pin,e.roomNickname??null),
    localAvatar: async e=>{
      saveGuest(e);
      navigate("");
    },
    "lobby-customize": async e=>{
      if(page!=="room"||roomState?.phase!=="lobby")throw new Error("roomEditLocked");
      const room=routeId,token=revision,nickname=String(e.nickname??"").trim(),icon=resolveKey(e.avatar);
      if(!nickname||Array.from(nickname).length>60)throw new Error("roomNickname");
      const customization=clean(icon,{fur:e.fur,eye:e.eye,gear:e.gear});
      try{
        await rpc("lobby_customize",{room,nickname,icon,customization});
        if(token===revision&&routeId===room){const panel=view.querySelector('[data-lobby-edit]');if(panel)panel.open=false;await syncRoom(token,true)}
      }catch(error){
        if(token===revision&&routeId===room)await syncRoom(token,true);
        throw error;
      }
    },
    guest: async e=>{
      saveGuest(e);
      await joinRoom(routeId,e.name,e.avatar,guestProfile().look);
    },
    profile: async (e) => {
      (await rpc("save_avatar", {
        customization: clean(e.avatar,JSON.parse(e.look)),
        display_name: e.name,
        icon: e.avatar,
        avatar_frame: e.frame,
      }),
        await loadAccount(),
        pendingPin ? await joinRoom(pendingPin,lobbySceneEnabled?e.roomNickname:null) : navigate(landingPage()));
    },
    login: async (e) => {
      const E = await unwrap(supabase?.auth.signInWithPassword(e));
      await afterSignIn(E.session);
    },
    signup: async (e) => {
      const E = await unwrap(
        supabase?.auth.signUp({
          ...e,
          options: {
            emailRedirectTo: authRedirect,
          },
        }),
      );
      E.session ? await afterSignIn(E.session) : notifyUser("emailSent");
    },
    resend: async ({ email: e }) => {
      (await unwrap(
        supabase?.auth.resend({
          type: "signup",
          email: e,
          options: {
            emailRedirectTo: authRedirect,
          },
        }),
      ),
        notifyUser("emailSent"));
    },
    recovery: async ({ email: e }) => {
      (await unwrap(
        supabase?.auth.resetPasswordForEmail(e, {
          redirectTo: authRedirect,
        }),
      ),
        notifyUser("recoverySent"));
    },
    "new-password": async ({ password: e }) => {
      (await unwrap(
        supabase?.auth.updateUser({
          password: e,
        }),
      ),
        await afterSignIn(session));
    },
    "question-results": async ({position})=>{
      const rev=revision;
      const rows=await rpc("question_results",{room:routeId,question_position:Number(position)});
      if(rev===revision){previousRound={position:Number(position),rows};render();}
    },
    "room-saved": async ({quiz,mode,exam})=>navigate("host/"+await openRoom(quiz,null,mode,exam)),
    "room-demo": async ({title,mode})=>navigate("host/"+await openRoom(null,title,mode)),
    apply: async (e) => {
      (await rpc("apply", {
        full_name: e.name,
        school_name: e.school,
        school_email: e.email,
      }),
        await loadAccount(),
        render(),
        notifyUser("saved"));
    },
    editor: async () => {
      if(v3 && draftOwner!==session?.user?.id) return;
      const savedDraft = v3 ? draftRef : null;
      const owner = draftOwner;
      const sent = JSON.stringify(draft);
      const e = await rpc("save", {
        quiz_id: draft.id ?? null,
        quiz_title: draft.title,
        items: draft.questions,
      });
      if(savedDraft) {
        if(owner!==session?.user?.id || draftRef!==savedDraft || JSON.stringify(draft)!==sent) return;
        draft.id=e;
        try {draftShelf(owner).remove(savedDraft);} catch {notifyUser("draftError");}
        draftRef=draftShelf(owner).fresh();
        timeline=editHistory(draft,activeQuestion);
        removedQuestion=null;
        draftNotice="saved";
        rememberEditor();
        render();
        notifyUser("saved");
        return;
      }
      ((draft = (await rpc("teacher")).quizzes.find((t) => t.id === e)),
        render(),
        notifyUser("saved"));
    },
  },
  emptyQuestion = () => ({
    text: "",
    options: ["", "", "", ""],
    correct: 0,
    seconds: 20,
    image: "",
    explanation: "",
  }),
  editorActions = {
    "editor-add": () => {
      draft.questions.length < 100
        ? draft.questions.push(emptyQuestion())
        : notifyUser("invalidQuiz");
    },
    "editor-preview": () => {
      previewing = !previewing;
    },
    "editor-duplicate": (e) => {
      draft.questions.length < 100
        ? draft.questions.splice(e + 1, 0, structuredClone(draft.questions[e]))
        : notifyUser("invalidQuiz");
    },
    "editor-remove": (e) => {
      const q=draft.questions[e];
      if(v3 && (q.text || q.options.some(Boolean) || q.image || q.explanation || q.source ||
        q.seconds!==20 || q.correct || q.bonus) && !confirm(label("removeQuestion")))return;
      if(v3)removedQuestion={index:e,value:q};
      draft.questions.splice(e, 1);
    },
    "editor-up": (e) => S8(e, e - 1),
    "editor-down": (e) => S8(e, e + 1),
  };
function editQuestion(action,index){
  if(v3 && (!ownsEditor() || busy || (previewing && action!=="editor-preview")))return;
  const wasPreview=previewing;
  const before=draft.questions.length;
  editorActions[action](index);
  if(v3){
    if(action==="editor-remove" && before===draft.questions.length)return;
    if(action==="editor-preview"){
      if(message==="wbDone")notifyUser("");
      previewState={};
      timeline?.separate(activeQuestion);
      render();
      focusQuestion('[data-action=editor-preview]');
      return;
    }
    if(action==="editor-add"){previewing=false;activeQuestion=draft.questions.length-1;}
    if(action==="editor-duplicate" && before<draft.questions.length)activeQuestion=index+1;
    if(action==="editor-up")activeQuestion=index-1;
    if(action==="editor-down")activeQuestion=index+1;
    if(action==="editor-remove")activeQuestion=Math.min(index,draft.questions.length-1);
  }
  if(wasPreview)render();else redrawQuestions();
  saveDraft();
  if(v3)focusQuestion(before<draft.questions.length?"[name=text]":"nav");
}
function S8(e, E) {
  [draft.questions[e], draft.questions[E]] = [
    draft.questions[E],
    draft.questions[e],
  ];
}
const actions = {
  "management-close":async element=>{
    const room=element.dataset.id;
    if(page!=="management" || !canManage() ||
      !dashboard?.items.some(item=>item.id===room && item.phase==="lobby") ||
      !confirm(label("manageConfirm")+" #"+room.slice(-8)))return;
    const token=revision;
    try{await rpc("management_close_v1",{room,confirmation:"close_lobby:"+room})}
    finally{if(token===revision)await route()}
  },
  retry: () => route(),
  "export-results": () => {
    const e = (o) => {
        const r = String(o ?? "");
        return (
          '"' + (/^\s*[=+@-]/.test(r) ? "'" + r : r).replaceAll('"', '""') + '"'
        );
      },
      E = [
        [label("rank"), label("name"), label("score"), label("scoreSystem")],
        ...roomState.roster.map((o) => [
          o.rank,
          o.name,
          o.score,
          roomState.scoreVersion ?? 1,
        ]),
      ],
      t = new Blob(
        [
          "\uFEFF",
          E.map((o) => o.map(e).join(",")).join(`\r
`),
        ],
        {
          type: "text/csv;charset=utf-8",
        },
      ),
      a = URL.createObjectURL(t),
      n = document.createElement("a");
    ((n.href = a),
      (n.download = "quizoo-" + routeId + ".csv"),
      n.click(),
      setTimeout(() => URL.revokeObjectURL(a), 1e3));
  },
  "mute-sound": async () => {
    await Promise.all([setVolume("effects", 0), setVolume("music", 0)]);
    const e = header.querySelector(".sound-menu");
    (e.querySelectorAll('[name^="quiz-volume-"]').forEach((E) => {
      ((E.value = 0), s8(E));
    }),
      E3(e, levels),
      e.querySelector("summary").focus(),
      playMusic(!1));
  },
  "skip-podium": () => {
    stopCelebration()(
      view.querySelector(".podium-card")?.classList.remove("celebrated"),
      view.querySelector('[data-action="show-rankings"]')?.focus(),
    );
  },
  "show-rankings": () => {
    stopCelebration()(
      view.querySelector(".podium-card")?.classList.remove("celebrated"),
      view.querySelector("[data-rankings]")?.focus(),
    );
  },
  "host-login": () => {
    (sessionStorage.setItem("quiz-create-after-login", page==="studio-report"&&studioReportsEnabled&&validStudioRoomId(routeId)?"report:"+routeId:page==="create-quiz"?"quiz":page==="quiz-studio"?"studio":"1"),
      (authMode = "login"),
      navigate("login"));
  },
  "show-login": () => showAuth("login"),
  "show-otp": () => {
    if (emailOtpEnabled) showAuth("otp-send");
  },
  "resend-code": () => sendEmailCode(authEmail),
  "show-signup": () => showAuth("signup"),
  "show-recovery": () => showAuth("recovery"),
  "show-resend": () => showAuth("resend"),
  google: async () => {
    (await checkGoogle(),
      session?.user?.is_anonymous &&
        (await unwrap(
          supabase.auth.signOut({
            scope: "local",
          }),
        )));
    const { url: e } = await unwrap(
      supabase?.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: authRedirect,
          skipBrowserRedirect: !0,
        },
      }),
    );
    (sessionStorage.setItem("quiz-google-pending", "1"), location.assign(e));
  },
  logout: async () => {
    timeline=draftRef=draftOwner=removedQuestion=undefined;
    (await unwrap(
      supabase?.auth.signOut({
        scope: "local",
      }),
    ),
      (session = null),
      (account = {}), (feature = null),
      (draft = null),
      (authEmail = ""),
      (authMode = "login"),
      sessionStorage.removeItem("quiz-create-after-login"),
      clearPending(),
      navigate(""));
  },
  "studio-report-tab": el => {
    if(!studioReportsEnabled||page!=="studio-report"||!signedIn()||!canHost()||!studioReport)return;
    const tab=el.dataset.id;
    if(!["summary","players","questions",...(studioReport.detail?["detail"]:[])].includes(tab))return;
    studioReportTab=tab;render();view.querySelector('[data-action="studio-report-tab"][data-id="'+tab+'"]')?.focus();
  },
  "studio-report-filter": el => {
    if(!studioReportsEnabled||page!=="studio-report"||studioReportTab!=="detail"||!studioReport?.detail||!["all","wrong"].includes(el.dataset.id))return;
    studioReportWrongOnly=el.dataset.id==="wrong";render();view.querySelector('[data-action="studio-report-filter"][data-id="'+el.dataset.id+'"]')?.focus();
  },
  "studio-report-player": async el => {
    if(!studioReportsEnabled||page!=="studio-report"||!studioReport?.players.some(p=>p.id===el.dataset.id))return;
    await loadStudioReport(revision,studioReport.playerOffset,el.dataset.id,"detail");
  },
  "studio-report-page": async el => {
    if(!studioReportsEnabled||page!=="studio-report"||!studioReport)return;
    const offset=Number(el.dataset.id);
    if(!Number.isSafeInteger(offset)||Math.abs(offset-studioReport.playerOffset)!==100||offset<0||offset>=studioReport.summary.participants)return;
    await loadStudioReport(revision,offset,null,"players");
  },
  "recover-draft": (el) => {
    if(!v3 || !canHost()) return;
    try {
      const ref=draftShelf(session.user.id).read(el.dataset.id);
      if(!ref) return render();
      beginDraft(ref.data,ref); previewing=false; navigate("editor");
    } catch {notifyUser("draftError");}
  },
  "discard-draft": (el) => {
    if(!v3 || !canHost() || !confirm(label("discardDraft")+"?")) return;
    try {
      const shelf=draftShelf(session.user.id);
      const ref=shelf.read(el.dataset.id);
      if(ref) shelf.remove(ref);
      if(draftRef?.id===el.dataset.id) draft=null;
      render();
    } catch {notifyUser("draftError");}
  },
  "new-quiz": () => {
    draft={title:"",questions:[emptyQuestion()]};
    if(v3) beginDraft(draft);
    previewing=false;
    if(page==="create-quiz") location.replace("#/editor");
    else navigate("editor");
  },
  "edit-quiz": (e) => {
    draft=structuredClone(dashboard.quizzes.find(q=>q.id===e.dataset.id));
    if(v3) beginDraft(draft);
    previewing=false;
    navigate("editor");
  },
  "open-room": async (e) =>
    navigate(
      "host/" +
        (await openRoom(e.dataset.id,null,timedEnabled?"timed":"legacy")),
    ),
  "editor-library": () => navigate("library"),
  "catalog-level": () => changeFilter("path", "level"),
  "catalog-years": () => changeFilter("path", "years"),
  "catalog-prev": () => changeFilter("page", catalog.page - 1),
  "catalog-next": () => changeFilter("page", catalog.page + 1),
  "catalog-continue": () => {
    const e = catalog.items.filter((E) => catalog.chosen.has(E.source.id));
    if (catalog.teacher) {
      if (
        (draft.questions.length === 1 &&
          !draft.questions[0].text &&
          !draft.questions[0].options.some(Boolean) &&
          (draft.questions = []),
        draft.questions.length + e.length > 100)
      ) {
        notifyUser("invalidQuiz");
        return;
      }
      if(v3 && e.length)activeQuestion=draft.questions.length;
      (draft.questions.push(...e), (previewing = !1), navigate("editor"), saveDraft());
    } else
      ((practice = {
        position: 0,
        items: e,
        review: [],
        language: catalog.contentLanguage,
      }),
        renderPractice());
  },
  "practice-answer": async (e) => {
    const E = practice,
      t = E.items[E.position],
      a = Number(e.dataset.id);
    (await sendAnswer(a, async () => {
      const n = await rpc("practice_answer", {
        item_id: t.source.id,
        lang: E.language,
        choice: a,
      });
      E.review[E.position] = {
        question: t,
        choice: a,
        ...n,
      };
    }),
      practice === E &&
        E.review[E.position] &&
        view.querySelector('[data-action="practice-next"]')?.focus({
          preventScroll: !0,
        }));
  },
  "practice-next": () => {
    (practice.position++, renderPractice());
  },
  "practice-reset": () => {
    ((practice = null), render());
  },
  "game-review": () => {
    const summary=view.querySelector(".result-summary");
    summary?.focus({preventScroll:true});
    summary?.scrollIntoView({block:"start",behavior:motionQuery.matches?"instant":"smooth"});
  },
  "copy-pin": async () => {
    try {await navigator.clipboard.writeText(roomState.pin); notifyUser("copiedPin");}
    catch {notifyUser("copyHelp");}
  },
  "auto-mode": () => {
    manual = !manual;
    try { sessionStorage.setItem("quiz-manual:"+routeId,String(manual)); } catch {}
    render();
    view.querySelector('[data-action="auto-mode"]')?.focus();
  },
  advance: async () => {
    if (advancing) return;
    (await rpc("advance", {
      room: routeId,
      expected: roomState.position,
    }),
      await syncRoom(revision, true));
  },
  "close-room": async (e) => {
    const E = routeId;
    !(await confirmClose(e)) ||
      page !== "host" ||
      routeId !== E ||
      (await rpc("close", {
        room: E,
      }),
      await syncRoom(revision, true));
  },
  answer: async (e) => {
    const E = roomState.position,
      t = revision;
    (await sendAnswer(Number(e.dataset.id), async (a) => {
      let n;
      try { n=await rpc("answer",{room:routeId,question_position:E,selected:a}); }
      catch(error){
        if(error.message!=="exam_question_locked")throw error;
        await syncRoom(t,true);
        return;
      }
      t === revision &&
        roomState?.position === E &&
        roomState.phase === "question" &&
        (roomState.choice = n);
    }),
      t === revision && (await syncRoom(t, true)));
  },
  moderate: async (e) => {
    (await rpc("review", {
      applicant: e.dataset.id,
      decision: e.dataset.status,
    }),
      await loadDashboard(revision));
  },
};
function confirmClose(e) {
  const E = document.createElement("dialog");
  return (
    (E.className = "room-dialog"),
    E.setAttribute("aria-labelledby", "close-room-title"),
    (E.innerHTML = `<form method="dialog"><h2 id="close-room-title">${label("confirmClose")}</h2>
    <div class="actions"><button value="cancel" autofocus>${label("cancel")}</button>
      <button class="primary" value="close">${label("cancelRoom")}</button></div></form>`),
    E.querySelector("form").addEventListener("submit", (t) =>
      t.stopPropagation(),
    ),
    app.append(E),
    new Promise((t) => {
      (E.addEventListener(
        "close",
        () => {
          (E.remove(),
            e.isConnected
              ? e.focus({
                  preventScroll: !0,
                })
              : view.querySelector('[data-action="close-room"]')?.focus({
                  preventScroll: !0,
                }),
            t(E.returnValue === "close"));
        },
        {
          once: !0,
        },
      ),
        E.showModal());
    })
  );
}
async function sendAnswer(e, E) {
  const t = {
    choice: e,
    position: roomState?.position,
    token: revision,
  };
  ((pendingChoice = t), render());
  try {
    (await E(e), revision === t.token && playEffect("answer"));
  } finally {
    pendingChoice === t &&
      revision === t.token &&
      ((pendingChoice = null), render());
  }
}
function showAuth(
  e,
  E = view.querySelector('input[name="email"]')?.value ?? authEmail,
) {
  ((authEmail = E),
    (authMode = e),
    render(),
    view.querySelector('input[name="email"], input[name="code"]')?.focus());
}
async function sendEmailCode(email) {
  if (!emailOtpEnabled) throw new Error("forbidden");
  await unwrap(
    supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: authRedirect },
    }),
  );
  showAuth("otp-verify", email);
  notifyUser("emailCodeSent");
}
async function runAction(e, E) {
  if (busy) return;
  busy = !0;
  const t = revision;
  (view.setAttribute("aria-busy", "true"), notifyUser(""));
  try {
    await e();
  } catch (a) {
    t === revision && notifyUser(errorKey(a, E));
  } finally {
    ((busy = !1), view.removeAttribute("aria-busy"));
  }
}
function renderPractice() {
  render();
  const e = view.querySelector(
    ".practice-question .question-progress strong, .result-summary",
  );
  (e?.focus({
    preventScroll: !0,
  }),
    e &&
      e.getBoundingClientRect().top < header.offsetHeight &&
      window.scrollTo({
        top: 0,
        behavior: "instant",
      }));
}
async function changeFilter(e, E) {
  const t = catalog,
    a = revision,
    n = {
      ...t,
    };
  if (e === "questionCount") {
    if ((await filterCatalog(n, e, E), catalog !== t || a !== revision)) return;
    ((catalog = n),
      view.querySelectorAll("[data-pick]").forEach((d) => {
        d.checked = catalog.chosen.has(d.dataset.pick);
      }),
      (view.querySelector('[data-action="catalog-continue"]').disabled =
        !catalog.chosen.size),
      (view.querySelector("[data-catalog-picked]").value = catalog.chosen.size),
      X8(view.querySelector("[data-catalog-picked]")));
    return;
  }
  const o = document.activeElement?.hasAttribute("data-filter")
      ? document.activeElement.name
      : null,
    r = [...view.querySelectorAll("select, button, input")].filter(
      (d) => !d.disabled,
    );
  r.forEach((d) => {
    d.disabled = !0;
  });
  const l = view.querySelector(".catalog-results");
  l && (l.innerHTML = placeholder("loading"));
  try {
    (await filterCatalog(n, e, E),
      catalog === t &&
        a === revision &&
        ((catalog = n),
        render(),
        page === "practice" &&
          !motionQuery.matches &&
          view.querySelector(".catalog-results")?.animate(
            [
              {
                opacity: 0.53,
                transform: "translateY(3px)",
              },
              {
                opacity: 1,
                transform: "none",
              },
            ],
            200,
          ),
        o &&
          view.querySelector(`select[name="${o}"]`)?.focus({
            preventScroll: !0,
          })));
  } catch (d) {
    throw (a === revision && render(), d);
  } finally {
    r.forEach((d) => {
      d.disabled = !1;
    });
  }
}
function editorWarning(field){
  const form=field.closest('[data-form="editor"]');
  if(!v3 || !form)return;
  const details=field.closest("details");
  if(details)details.open=true;
  const message=form.querySelector(".editor-warning");
  const section=field.closest("[data-question]");
  const prefix=section?label("question")+" "+(Number(section.dataset.question)+1):label("title");
  message.hidden=false;
  message.textContent=prefix+" · "+(field.validationMessage || label("invalidQuiz"));
  field.setAttribute("aria-invalid","true");
}
app.addEventListener("invalid",e=>{
  if(e.target===e.target.form?.querySelector(":invalid"))editorWarning(e.target);
},true);
app.addEventListener("click",e=>{
  const command=e.target.closest("[data-wb],[data-action=wb-pick]");
  if(command)return editorTool(command);
  const menu=view.querySelector(".wb-menu[open]");
  if(menu && !menu.contains(e.target))menu.open=false;
  if(v3 && !busy && removedQuestion && e.target.closest("[data-undo-remove]") && draft.questions.length<100){
    const index=Math.min(removedQuestion.index,draft.questions.length);
    draft.questions.splice(index,0,removedQuestion.value);
    removedQuestion=null;
    jumpQuestion(index,"[name=text]");
    saveDraft();
    return;
  }
  const item=e.target.closest(".wb-index");
  if(v3 && item && !busy)jumpQuestion(Number(item.dataset.index));
});
app.addEventListener("keydown",e=>{
  if(ownsEditor() && !busy && !previewing && !e.isComposing && e.target.closest(".workbench")){
    const key=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey) && !e.altKey && (key==="z" || key==="y")){
      e.preventDefault();historyStep(key==="y" || e.shiftKey);return;
    }
    if(key==="escape"){
      const menu=view.querySelector(".wb-menu[open]");
      if(menu){menu.open=false;menu.querySelector("summary").focus();}
    }
  }
  if(v3 && !busy && e.target.closest(".workbench") && e.altKey && ["ArrowUp","ArrowDown"].includes(e.key)){
    e.preventDefault();
    const step=e.key==="ArrowUp"?-1:1;
    if(e.shiftKey && !previewing && draft.questions[activeQuestion+step]){
      editQuestion(step===1?"editor-down":"editor-up",activeQuestion);
    }else if(!e.shiftKey)jumpQuestion(activeQuestion+step);
    return;
  }
  if(v3 && !previewing && !busy && !e.repeat && (e.ctrlKey||e.metaKey) && e.key==="Enter"
    && e.target.closest('[data-form="editor"]')){
    e.preventDefault();
    view.querySelector('[data-action="editor-add"]')?.click();
  }
});
app.addEventListener("submit", (e) => {
  e.preventDefault();
  const { form: E } = e.target.dataset;
  if (!forms[E]) return;
  if(v3 && E==="editor"){
    if(previewing || !ownsEditor())return;
    const blank=e.target.elements.title.value.trim()?null:e.target.elements.title;
    const index=draft.questions.findIndex(q=>issue(q));
    if(!blank && index>=0){
      const name=issue(draft.questions[index]);
      jumpQuestion(index);
      const field=view.querySelector(`[name="${name}"]`);
      field.setCustomValidity(label("invalidQuiz"));
      editorWarning(field);
      field.focus();
      return;
    }
    if(blank){blank.setCustomValidity(label("invalidQuiz"));blank.reportValidity();return;}
  }
  const t = Object.fromEntries(new FormData(e.target));
  t.email &&
    ["login", "signup", "resend", "recovery", "otp-send"].includes(E) &&
    (t.email = authEmail = t.email.trim().toLowerCase());
  const a =
    E === "login"
      ? "authError"
      : E === "otp-verify"
        ? "invalidEmailCode"
        : ["signup", "resend", "recovery", "otp-send"].includes(E)
          ? "emailDeliveryError"
          : "network";
  runAction(() => forms[E](t), a);
});
// Reactions never use the main action busy lock: a slow reaction request
// must not delay a phase change or the student's first answer.
let pendingLobbyReaction=null;
async function sendLobbyReaction(code){
 const scene=roomState?.lobbyScene,room=routeId,token=revision,expected=scene?.reactionRevision;
 if(page!=='room'||roomState?.phase!=='lobby'||scene?.reactionsEnabled!==true||!Object.hasOwn(lobbyReactions,code)||!Number.isSafeInteger(expected)||expected<0||pendingLobbyReaction?.room===room)return;
 const req={room,token};pendingLobbyReaction=req;let reactionTimeout;
 const picker=view.querySelector('[data-lobby-reactions]');picker?.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{
  const result=await Promise.race([rpc('lobby_react',{room,code,expected_revision:expected}),new Promise((_,reject)=>{reactionTimeout=setTimeout(()=>reject(new Error('reaction_timeout')),5000)})]);
  if(token!==revision||routeId!==room||roomState?.phase!=='lobby')return;
  const latest=roomState.lobbyScene;
  if(latest?.reactionsEnabled===true&&Number.isSafeInteger(result?.revision)&&result.revision>=(latest.reactionRevision??0)&&result.code===code&&typeof result.expiresAt==='string'){
   roomState={...roomState,lobbyScene:{...latest,reactionRevision:result.revision,actors:(latest.actors??[]).map(a=>a.self?{...a,reaction:{code:result.code,expiresAt:result.expiresAt}}:a)}};
   if(picker)picker.open=false;render();
   for(const status of view.querySelectorAll('[data-reaction-status],[data-reaction-live]'))status.textContent=label('roomReactionSent');
  }
  await syncRoom(token,true).catch(()=>{});
 }catch{
  if(token===revision&&routeId===room&&roomState?.phase==='lobby'){await syncRoom(token,true).catch(()=>{});for(const status of view.querySelectorAll('[data-reaction-status],[data-reaction-live]'))status.textContent=label('roomReactionFailed');}
 }finally{
  clearTimeout(reactionTimeout);if(pendingLobbyReaction===req)pendingLobbyReaction=null;
  if(token===revision&&routeId===room&&roomState?.phase==='lobby'){
   const own=roomState.lobbyScene?.actors?.find(a=>a.self)?.reaction;
   const locked=own&&Date.parse(own.expiresAt)>Date.now()+clockOffset;
   view.querySelectorAll('[data-lobby-reactions] button').forEach(b=>b.disabled=!!locked);
  }
 }
}
app.addEventListener("click", (e) => {
  const E = e.target.closest("button[data-action]");
  if (!E) return;
  const { action: t } = E.dataset;
  if(t==="lobby-react"){void sendLobbyReaction(E.dataset.id);return;}
  t === "theme"
    ? ((preferences.theme = currentTheme() === "dark" ? "light" : "dark"),
      localStorage.setItem("quiz-theme", preferences.theme),
      applyPreferences(),
      renderNav(),
      header.querySelector(".theme-button").focus(),
      motionQuery.matches ||
        view.animate(
          [
            {
              opacity: 0.8,
            },
            {
              opacity: 1,
            },
          ],
          {
            duration: 175,
          },
        ))
    : Object.hasOwn(editorActions, t)
      ? editQuestion(t,Number(E.dataset.id))
      : Object.hasOwn(actions, t) &&
        runAction(
          () => actions[t](E),
          t === "google"
            ? "oauthError"
            : t === "resend-code"
              ? "emailDeliveryError"
              : "network",
        );
});
function changeLanguage(e) {
  const openStudio = !!view.querySelector(".v3-shell.expanded");
  const E = [...view.querySelectorAll("input, textarea, select")].map((t) => [
    t.value,
    t.checked,
  ]);
  ((preferences.language = e),
    localStorage.setItem("quiz-language", e),
    applyPreferences(),
    renderNav(),
    render(),
    notifyUser(message),
    [...view.querySelectorAll("input, textarea, select")].forEach((t, a) => {
      E[a] && ([t.value, t.checked] = E[a]);
    }),
    view.querySelector("form.v3")?.dispatchEvent(new CustomEvent("restore",{detail:openStudio})),
    header.querySelector(".language-menu summary").focus(),
    motionQuery.matches ||
      view.animate(
        [
          {
            opacity: 0.7,
          },
          {
            opacity: 1,
          },
        ],
        {
          duration: 165,
        },
      ));
}
app.addEventListener("change", (e) => {
  const E = e.target;
  if(page==="quiz-studio" && E.hasAttribute("data-qs-import")){
    const file=E.files?.[0],owner=session?.user?.id,rev=revision;
    E.value="";
    if(!file||!signedIn()||!canHost()||!owner||busy)return;
    void runAction(async()=>{
      try{
        if(!navigator.locks?.request||!crypto.subtle){notifyUser("qsImportUnsupported");return;}
        if(file.size>studioImportLimit)throw Error("size");
        const items=parseStudioBackup(await file.text());
        const fingerprint=await studioImportFingerprint(items);
        const current=()=>revision===rev&&session?.user?.id===owner&&signedIn()&&canHost()&&page==="quiz-studio";
        if(!current())return;
        if(!confirm(items.length+" · "+label("qsImportConfirm")))return;
        const result=await navigator.locks.request("quizoo-studio-import:"+owner,{mode:"exclusive",ifAvailable:true},lock=>{
          if(!lock)return null;
          return draftShelf(owner).importBatch(items,{fingerprint,isCurrent:current,
            yieldControl:()=>new Promise(resolve=>setTimeout(resolve,0))});
        });
        if(!current())return;
        render();notifyUser(!result?"qsImportBusy":result.duplicate?"qsAlreadyImported":"qsImported");
      }catch{if(revision===rev)notifyUser("qsImportError")}
    });
    return;
  }
  if (E.name?.startsWith("quiz-volume-")) {
    const t = setVolume(E.name.slice(12), Number(E.value) / 100);
    (s8(E),
      E3(E.closest(".sound-menu"), levels),
      t.then(() =>
        playMusic(
          page === "room" &&
            roomState?.phase === "question" &&
            !timerState(roomState, clockOffset).countdown &&
            !timerState(roomState, clockOffset).expired,
        ),
      ));
  } else if (E.hasAttribute("data-filter"))
    runAction(() => changeFilter(E.name, E.value));
  else if (E.dataset.pick) {
    (E.checked
      ? catalog.chosen.add(E.dataset.pick)
      : catalog.chosen.delete(E.dataset.pick),
      (view.querySelector('[data-action="catalog-continue"]').disabled =
        !catalog.chosen.size),
      (view.querySelector("[data-catalog-picked]").value =
        catalog.chosen.size));
    const t = view.querySelector('[name="questionCount"]');
    (t && (t.value = catalog.questionCount = "manual"),
      X8(view.querySelector("[data-catalog-picked]")));
  }
});
app.addEventListener("dragstart", (e) => {
  const E = e.target.closest("[data-drag-question]");
  !E ||
    page !== "editor" || (v3 && (previewing || busy)) ||
    ((a1 = Number(E.dataset.dragQuestion)),
    e.dataTransfer.setData("text/plain", String(a1)));
});
app.addEventListener("dragover", (e) => {
  a1 != null && e.target.closest(v3?".wb-index":"[data-question]") && e.preventDefault();
});
app.addEventListener("drop", (e) => {
  const E = e.target.closest(v3?".wb-index":"[data-question]");
  if (!E || page !== "editor" || a1 == null) return;
  e.preventDefault();
  const from=a1;
  a1=null;
  if(v3){if(!busy)moveTo(from,Number(E.dataset.index));return;}
  const [t]=draft.questions.splice(from,1);
  draft.questions.splice(Number(E.dataset.question),0,t);
  redrawQuestions();saveDraft();
});
app.addEventListener("dragend", () => {
  a1 = null;
});
app.addEventListener("input", (e) => {
  const E = e.target;
  if(page==="quiz-studio" && E.name==="qs-search"){
    const query=E.value.trim().toLocaleLowerCase(preferences.language);
    const items=[...view.querySelectorAll("[data-qs-item]")];
    for(const item of items)item.hidden=!item.dataset.qsTitle.toLocaleLowerCase(preferences.language).includes(query);
    const note=view.querySelector("[data-qs-search-empty]");
    if(note)note.hidden=!items.length||items.some(item=>!item.hidden);
    return;
  }
  if (
    (E.name?.startsWith("quiz-volume-") && s8(E), E.name === "roster-search")
  ) {
    searchText = E.value;
    for (const n of view.querySelectorAll("[data-player]"))
      n.hidden = !n.dataset.name
        .toLowerCase()
        .includes(searchText.trim().toLowerCase());
    return;
  }
  if (page !== "editor" || !draft) return;
  if(v3){
    if(previewing || !ownsEditor() || !E.name)return;
    E.setCustomValidity?.("");
    E.removeAttribute("aria-invalid");
    const msg=view.querySelector(".editor-warning");
    if(msg)msg.hidden=true;
  }
  if (E.name === "title") {
    draft.title = E.value; saveDraft("title");
    return;
  }
  const t = E.closest("[data-question]");
  if (!t) return;
  const a = draft.questions[Number(t.dataset.question)];
  E.name === "bonus"
    ? (a.bonus = E.checked)
    : E.name.startsWith("option-")
      ? (a.options[Number(E.name.at(-1))] = E.value)
      : (a[E.name] = ["correct", "seconds"].includes(E.name)
          ? (v3 && E.value==="" ? "" : Number(E.value))
          : E.value);
  if(v3)syncItem(a);
  saveDraft(["correct","bonus"].includes(E.name)?"":activeQuestion+":"+E.name);
});
let manual=false, advancing=false, retryAt=0;
async function autoAdvance(){
  const rev=revision;
  advancing=true;
  try {
    await rpc("advance",{room:routeId,expected:roomState.position});
  } catch(err) {
    if(rev===revision && err.message!=="room_changed") notifyUser(errorKey(err));
  } finally {
    retryAt=Date.now()+2000;
    advancing=false;
    if(rev===revision) syncRoom(rev,true).catch(()=>{});
  }
}
setInterval(() => {
  if (!["question","intermission"].includes(roomState?.phase)) return;
  const e = timerState(roomState, clockOffset);
  const pause=roomState.phase==="intermission";
  if (pause) {
    const output=view.querySelector(".pause-time");
    if(output)output.textContent=String(e.count);
    if(e.expired && page==="host"){
      const next=view.querySelector('[data-action="advance"]');
      if(next && !busy)next.disabled=false;
    }
  }
  if(roomState.scoreVersion===3 && e.expired && !busy && Date.now()-lastSync>=(pause ? 1400+pollJitter : 500+pollJitter/3) &&
     ((!pause) || page==="room")) syncRoom();
  if(!pause && roomState.scoreVersion===3 && e.expired){
    if(timerKey !== [e.countdown,e.expired].join(":"))render();
    return;
  }
  if(v3 && page==="host" && e.expired && !manual && !advancing && !busy &&
      Date.now()>=retryAt && !app.querySelector("dialog[open]")) void autoAdvance();
  if(pause)return;
  timerKey !== [e.countdown, e.expired].join(":") &&
    (page === "room" &&
      !e.countdown &&
      !roomState.question &&
      !busy &&
      syncRoom(),
    render());
  const E = view.querySelector(".question-timer");
  E &&
    (E.style.setProperty("--time-left", e.fraction),
    E.dataset.urgent !== String(e.count <= 5) &&
      (E.dataset.urgent = String(e.count <= 5)));
  const t =
    E?.querySelector(".timer-number") ??
    view.querySelector(".timer,.countdown span");
  if (!t) return;
  const a = [page, routeId, roomState.position, e.countdown, e.count].join(":");
  (a !== e8 &&
    ((e8 = a),
    e.countdown
      ? playEffect("countdown")
      : e.count > 0 && e.count <= 5 && playEffect("tick")),
    t.textContent !== String(e.count) &&
      ((t.textContent = e.count),
      (e.countdown || E) &&
        !motionQuery.matches &&
        t.animate(
          [
            {
              transform: "scale(.85)",
              opacity: 0.65,
            },
            {
              transform: "scale(1)",
              opacity: 1,
            },
          ],
          {
            duration: 220,
            easing: "ease-out",
          },
        )));
}, 150);
addEventListener("pageshow", (e) => {
  e.persisted &&
    sessionStorage.getItem("quiz-google-pending") &&
    (sessionStorage.removeItem("quiz-google-pending"),
    notifyUser("oauthError"));
});
addEventListener("online", () => {
  ["host", "room"].includes(page) && syncRoom(revision, true);
});
const examWatch=examEnabled ? examMonitor({
  send:args=>rpc("exam_event",args), refresh:token=>syncRoom(token,true),
  context:()=>{
    if(!navigator.onLine || page!=="room" || !roomState?.exam || roomState.phase!=="question" || roomState.strikes>=3)return;
    const timer=timerState(roomState,clockOffset);
    if(!timer.countdown && !timer.expired)return {room:routeId,position:roomState.position,revision};
  }
}) : null;
if(examWatch){
  addEventListener("offline",examWatch.reset);
  addEventListener("pagehide",examWatch.reset);
}
document.addEventListener("visibilitychange", () => {
  examWatch?.visibility(document.hidden);
});
addEventListener("visibilitychange", () => {
  if (document.hidden) playMusic(!1);
  else if (page === "room" && roomState?.phase === "question") {
    const e = timerState(roomState, clockOffset);
    playMusic(!e.countdown && !e.expired);
  }
  !document.hidden && ["host", "room"].includes(page) && syncRoom(revision, true);
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  preferences.theme || renderNav();
});
// A production mirror must not restore or exchange stale callback credentials.
if(studioAuthBlocked)history.replaceState(null,"",location.pathname+"#/quiz-studio/home");
applyPreferences();
renderNav();
ready(1, label("loading"));
try {
  const e = await restoreSession();
  ready(2, label("loading"));
  ((session = e.session),
    await loadAccount(),
    ready(3, label("loading")),
    supabase?.auth.onAuthStateChange((E, t) => {
      const changedAccount = ["SIGNED_IN","SIGNED_OUT","TOKEN_REFRESHED"].includes(E)
        && session?.user?.id !== t?.user?.id;
      if(quizStudioEnabled && changedAccount && ["quiz-studio","studio-report","editor","library"].includes(page)){
        // Cross-tab sign-out / account switch must immediately hide private cards.
        session=t;dashboard=draft=studioReport=null;studioReportFailure=false;++studioReportRequest;draftOwner=draftRef=timeline=null;account={};feature=null;
        ++revision;notifyUser("");render();
        if(t)setTimeout(()=>location.reload(),0);
        return;
      }
      (E === "TOKEN_REFRESHED" || E === "SIGNED_OUT") && (session = t);
    }),
    addEventListener("hashchange", route),
    e.callback &&
      history.replaceState(
        null,
        "",
        "#/" +
          (e.error ? "login" : e.recovery ? "reset-password" : landingPage()),
      ),
    await route(),
    e.error ? notifyUser(e.error) : supabase || studioAuthBlocked || notifyUser("missingConfig"));
} catch (e) {
  ready(3, label("loading"));
  (addEventListener("hashchange", route),
    await route(),
    notifyUser(errorKey(e)));
}
