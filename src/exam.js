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
    'Sual zamanı səhifə 3 saniyə və ya daha çox gizlənsə, əvvəl xəbərdarlıq edilir. İkinci dəfə cari cavabsız sual kilidlənir, üçüncü dəfə aparıcıya bildiriş gedir. Zənglər və əlçatanlıq alətləri də buna səbəb ola bilər. Bu, köçürmə sübutu deyil.',
    'Soru sırasında sayfa en az 3 saniye gizlenirse ilkinde uyarı alırsın. İkincide o anki yanıtsız soru kilitlenir, üçüncüde oda sahibine bildirilir. Telefon aramaları ve erişilebilirlik araçları da bunu tetikleyebilir. Bu, kopya kanıtı değildir.',
    'თუ კითხვის დროს გვერდი მინიმუმ 3 წამით დაიმალება, პირველად მიიღებ გაფრთხილებას. მეორედ დაიბლოკება მიმდინარე უპასუხო კითხვა, მესამედ წამყვანი მიიღებს შეტყობინებას. მიზეზი შეიძლება იყოს ზარი ან დამხმარე ტექნოლოგია. ეს გადაწერის მტკიცებულება არ არის.'
  ],
  examWarn:['Xəbərdarlıq · Səhifə gizləndi','Uyarı · Sayfa gizlendi','გაფრთხილება · გვერდი დაიმალა'],
  examLocked:['Bu sual kilidləndi. Növbəti sualı gözlə.','Bu soru kilitlendi. Sonraki soruyu bekle.','კითხვა დაიბლოკა. დაელოდე შემდეგ კითხვას.'],
  examNotified:['Aparıcıya bildiriş göndərildi','Oda sahibine bildirildi','წამყვანს ეცნობა'],
  examIncident:['Səhifə üç dəfə gizləndi','Sayfa üç kez gizlendi','გვერდი სამჯერ დაიმალა']
}
export function examStatus(state,host,label,escapeHtml){
  if(!state?.exam)return ''
  const note=state.phase==='lobby'?'<p>'+label('examNote')+'</p>':''
  const status=host?(state.incidents||[]).map(i=>
    '<p>'+label('examIncident')+' · '+escapeHtml(i.name)+' · '+label('question')+' '+Number(i.position)+'</p>').join(''):
    state.strikes===3?label('examNotified'):state.strikes?label('examWarn')+' · '+state.strikes+'/3':''
  return '<aside class="exam-note" role="status"><strong>'+label('examTitle')+'</strong> '+status+note+'</aside>'
}
