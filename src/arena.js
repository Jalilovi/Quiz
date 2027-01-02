// The arena only presents server-confirmed state. In particular, waiting never reads the choice.
const marks={
 correct:'<path d="M23 52 42 71 79 31"/>',
 wrong:'<path d="m30 30 40 40m0-40L30 70"/>',
 blank:'<circle cx="50" cy="50" r="32"/><path d="M50 30v21l15 9"/>',
 waiting:'<path d="M12 44 88 14 62 87 45 57 12 44Zm33 13 43-43"/>'
}
const fire='<svg aria-hidden="true" viewBox="0 0 32 40"><path fill="#ff702d" d="M16 0C18 12 4 14 5 24L1 20C-4 48 41 45 30 16L26 22Q26 8 16 0"/><path fill="#ffe378" d="M16 16C19 22 5 30 15 37Q31 36 16 16"/></svg>'
const sparks=Array.from({length:30},(_,i)=>`<i style="--x:${(i*37)%100}%;--y:${(i*19)%75}%;--r:${i*73}deg;--d:${i%7*70}ms"></i>`).join('')
const glyph=k=>`<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="${k==='waiting'?7:11}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${marks[k]}</svg>`

export function arena(s,kind,{label:L,escapeHtml:esc,avatarMarkup:art,rival,body}){
 const end=kind==='final', waiting=kind==='waiting', question=kind==='question', own=s.personal
 const key=end?'final':waiting?'waiting':question?'question':own.status==='correct'?'correct':own.status==='wrong'?'wrong':'blank'
 const place=!waiting && !question && Number.isSafeInteger(s.place) && s.place>0?s.place:null
 const win=place===1
 const title=question?'':end?L(win?'bestScore':place && place<=3?'podiumFinish':'roundDone'):L(waiting?'answered':key)
 const avatar=s.avatar ? art(s.avatar,s.frame,end?(place && place<=3?'win':'idle'):'',s.look,end):''
 const total=end?s.score:waiting||question?s.previousScore:s.totalPoints
 const name=esc(s.name||L('guest'))
 const progress=end?s.total:s.position
 const rank=place?`<strong>${win?L('leading'):place<=3?L('podiumFinish'):L('rank')} · #${place}</strong>`:''
 const movement=Number.isInteger(s.movement)?`<span>${L('rankChange')} ${s.movement>0?'+':''}${s.movement}</span>`:''
 const gap=s.nextGap>0?`<span>${L('gapLabel')} · ${Number(s.nextGap)}</span>`:''
 const line=place?`<div class="standings">${rank}${rival?movement+gap:''}</div>`:''
 const streak=key==='correct'&&own.streak>0?`<div class="live-streak"><span>${fire}</span>${L('currentStreak')} <b>${Number(own.streak)}</b></div>`:''
 const medal=place && place<=3?`<b class="arena-medal" data-rank="${place}" aria-label="${L('rank')} ${place}">${place}</b>`:''
 const hero=question?'':end?`<div class="arena-winner">${avatar}${medal}</div>`:
   `<div class="arena-mark">${glyph(key)}</div>${streak}`
 return `<section class="game-scene scene-${key}" data-game="${key}">
   <div class="arena-top"><a href="#/" class="arena-exit" data-room-exit>${esc(L("roomExit"))}</a><div class="arena-track"><i style="width:${Math.min(100,100*progress/s.total)||0}%"></i></div><strong>${Number(progress)} / ${Number(s.total)}</strong></div>
   <div class="arena-field">
    ${import.meta.env.VITE_SIMPLE_ARENA==="true"?"":`<div class="arena-pattern${import.meta.env.VITE_ARENA_C==="true"?" sparse":""}" aria-hidden="true"></div>`}
    ${end&&win?`<div class="arena-sparks" aria-hidden="true">${sparks}</div>`:''}
    ${question?`<div class="arena-question quiz-card question-card">${body}</div>`:`<div class="arena-core ${waiting?'answer-receipt':''}" role="status">
     <h1>${title}</h1>${hero}
     ${waiting?`<p>${L('waitResult')}</p><div class="arena-dots" aria-hidden="true"><i></i><i></i><i></i></div>`:
       `<strong class="earned">${end?Number(s.score):'+'+Number(own.points)} <small>${L('score')}</small></strong>${line}`}
     ${end?`<button type="button" class="arena-details" data-action="game-review">${L('showRound')}</button>`:''}
    </div>`}
   </div>
   <div class="arena-bottom">${end?'':avatar}<b>${name}</b>${Number.isFinite(total)?`<span>${L('totalPoints')} <strong>${total}</strong></span>`:''}</div>
 </section>`
}
