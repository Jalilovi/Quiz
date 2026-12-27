// Episodes are intentionally in memory. Lost acknowledgements, navigation and
// offline transitions abandon an episode. The database alone measures eligibility.
export function examMonitor({send,refresh,context,uuid=()=>crypto.randomUUID(),now=()=>performance.now()}){
  let pending
  function reset(){pending=undefined}
  async function visibility(hidden){
    const current=context()
    if(!current){reset();return}
    const {room,position,revision}=current
    if(hidden){
      if(pending)return
      const entry={room,position,revision,at:now(),id:uuid()}
      pending=entry
      try{entry.accepted=await send({room,question_position:position,episode_id:entry.id,event_kind:'hidden_start'})}
      catch{if(pending===entry)reset()}
      return
    }
    const entry=pending
    reset()
    if(!entry?.accepted || entry.room!==room || entry.position!==position ||
      entry.revision!==revision || now()-entry.at<3000)return
    try{
      await send({room,question_position:position,episode_id:entry.id,event_kind:'visible_confirm'})
      refresh(revision)
    }catch{/* No deferred reports across a lost connection. */}
  }
  return {reset,visibility}
}

export const examWords={
  examTitle:['İmtahan rejimi','Sınav modu','გამოცდის რეჟიმი'],
  examNote:[
    'Cavab verilməmiş sual zamanı səhifə ən azı 3 saniyə gizlənib yenidən açılsa, ilk dəfə xəbərdarlıq edilir. İkinci dəfə cari cavabsız sual kilidlənir, üçüncü dəfə adın və sual nömrəsi aparıcıya bildirilir. Zənglər və əlçatanlıq alətləri də buna səbəb ola bilər. Bu, köçürmə sübutu deyil.',
    'Yanıtlanmamış soru sırasında sayfa en az 3 saniye gizlenip yeniden açılırsa ilkinde uyarı alırsın. İkincide o anki yanıtsız soru kilitlenir, üçüncüde adın ve soru numarası oda sahibine bildirilir. Telefon aramaları ve erişilebilirlik araçları da bunu tetikleyebilir. Bu, kopya kanıtı değildir.',
    'თუ უპასუხო კითხვის დროს გვერდი მინიმუმ 3 წამით დაიმალება და კვლავ გაიხსნება, პირველად მიიღებ გაფრთხილებას. მეორედ დაიბლოკება მიმდინარე უპასუხო კითხვა, მესამედ წამყვანს ეცნობება შენი სახელი და კითხვის ნომერი. მიზეზი შეიძლება იყოს ზარი ან დამხმარე ტექნოლოგია. ეს გადაწერის მტკიცებულება არ არის.'
  ],
  examPrivacyDetails:[
    'Ekran məzmunu, digər səhifə və tətbiqlər, mikrofon və kamera qeydə alınmır. İmtahan hadisələri otaq bitəndə və ya bağlananda silinir. Davam etmək bu qaydanı oxuduğunu bildirir; istəmirsənsə, qoşulma.',
    'Ekran içeriği, başka sayfa veya uygulamalar, mikrofon ve kamera kaydedilmez. Sınav olayları oda bitince veya kapatılınca silinir. Devam etmek bu kuralı okuduğunu belirtir; istemezsen katılma.',
    'ეკრანის შიგთავსი, სხვა გვერდები და აპლიკაციები, მიკროფონი და კამერა არ ჩაიწერება. გამოცდის მოვლენები ოთახის დასრულებისას ან დახურვისას წაიშლება. გაგრძელება ნიშნავს, რომ წაიკითხე წესი; თუ არ გინდა, არ შეუერთდე.'
  ],
  examNoticeRequired:[
    'İmtahan qaydalarını göstərmək üçün səhifəni yenilə və PIN-i yenidən daxil et.',
    'Sınav kurallarını görmek için sayfayı yenile ve PIN’i tekrar gir.',
    'გამოცდის წესების სანახავად განაახლე გვერდი და ხელახლა შეიყვანე PIN.'
  ],
  examWarn:['Xəbərdarlıq · Səhifə gizləndi','Uyarı · Sayfa gizlendi','გაფრთხილება · გვერდი დაიმალა'],
  examLocked:['Sual kilidləndi','Soru kilitlendi','კითხვა დაიბლოკა'],
  examWait:['Növbəti sualı gözlə.','Sonraki soruyu bekle.','დაელოდე შემდეგ კითხვას.'],
  examNotified:['Aparıcıya bildiriş göndərildi','Oda sahibine bildirildi','წამყვანს ეცნობა'],
  examIncident:['Səhifə üç dəfə gizləndi','Sayfa üç kez gizlendi','გვერდი სამჯერ დაიმალა']
}
export function examStatus(state,host,label,escapeHtml){
  if(!state?.exam || (!host && isExamLock(state)))return ''
  const note=state.phase==='lobby'?'<p>'+label('examNote')+'</p>':''
  const status=host?(state.incidents||[]).map(i=>
    '<p>'+label('examIncident')+' · '+escapeHtml(i.name)+' · '+label('question')+' '+Number(i.position)+'</p>').join(''):
    state.strikes===3?label('examNotified'):state.strikes?label('examWarn')+' · '+state.strikes+'/3':''
  return '<aside class="exam-note" role="status"><strong>'+label('examTitle')+'</strong> '+status+note+'</aside>'
}
// Read only the public HUD fields. The lock never renders answer or score data.
export const isExamLock=s=>s?.exam && s.locked && s.phase==='question' && s.choice==null
export function lockedScene({position,total,name,avatar,frame,look,strikes},L,escapeHtml,art){
 const pattern=import.meta.env.VITE_SIMPLE_ARENA==='true'?'':`<div class="arena-pattern${import.meta.env.VITE_ARENA_C==='true'?' sparse':''}" aria-hidden="true"></div>`
 return `<section class="game-scene scene-locked" data-game="locked" aria-labelledby="lock-title">
  <div class="arena-top"><b>Quizoo</b><div class="arena-track"><i style="width:${Math.min(100,100*position/total)||0}%"></i></div><strong>${Number(position)} / ${Number(total)}</strong></div>
  <div class="arena-field">${pattern}
   <div class="arena-core" role="status" aria-atomic="true">
    <h1 id="lock-title">${L('examLocked')}</h1>
    <svg class="lock-sticker" viewBox="0 0 240 220" aria-hidden="true" focusable="false">
     <path fill="#ffe58a" d="m27 48 5 14 14 5-14 5-5 14-5-14-14-5 14-5zm195 78 4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/>
     <g transform="rotate(-7 120 114)" stroke-linejoin="round" stroke-linecap="round">
      <path fill="#fff" stroke="#fff" stroke-width="15" fill-rule="evenodd" d="M63 92V70a57 57 0 0 1 114 0v22q18 3 18 25v53q0 30-30 30H75q-30 0-30-30v-53q0-22 18-25Zm32-2h50V70a25 25 0 0 0-50 0Z"/>
      <path fill="#aeafff" stroke="#341766" stroke-width="6" fill-rule="evenodd" d="M65 108V70a55 55 0 0 1 110 0v38h-27V70a28 28 0 0 0-56 0v38Z"/>
      <path d="M75 83V70a45 45 0 0 1 81-27" fill="none" stroke="white" stroke-width="8"/>
      <rect x="46" y="89" width="148" height="110" rx="27" fill="#f5892d" stroke="#341766" stroke-width="6"/>
      <rect x="49" y="92" width="142" height="91" rx="24" fill="#ffd150"/>
      <path d="M61 118q1-14 17-15h27" fill="none" stroke="#fff2a6" stroke-width="8"/>
      <g fill="#351852">
       <path d="M114 155a10 10 0 1 1 12 0l3 15h-18Z"/>
       <rect x="80" y="129" width="12" height="20" rx="6"/><rect x="148" y="129" width="12" height="20" rx="6"/>
      </g>
      <path stroke="#351852" stroke-width="7" d="m74 119 22 8m48 0 22-8"/>
      <path stroke="#ff9462" stroke-width="8" d="M69 155h12m78 0h12"/>
     </g>
     <path d="m185 42 9-15m4 31 18-7" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    </svg>
    <p>${L('examWait')}</p>${strikes===3?'<small>'+L('examNotified')+'</small>':''}
   </div>
  </div>
  <div class="arena-bottom">${avatar?art(avatar,frame,'',look,false):''}<b>${escapeHtml(name||L('guest'))}</b></div>
 </section>`
}
