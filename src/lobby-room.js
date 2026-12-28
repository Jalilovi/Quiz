import { registry, resolveKey } from './avatars.js';

export const lobbyWords = {
  livingRoom:['Oyun otağı','Oyun odası','თამაშის ოთახი'],
  roomWaiting:['Televizor hazırdır · Başlamağı gözləyirik','Televizyon hazır · Başlamayı bekliyoruz','ტელევიზორი მზადაა · დაწყებას ველოდებით'],
  roomOnAir:['Oyun başlayır','Oyun başlıyor','თამაში იწყება'],
  roomPlayers:['oyunçu qoşulub','oyuncu katıldı','მოთამაშე შემოვიდა'],
  roomMore:['digər oyunçu','diğer oyuncu','სხვა მოთამაშე'],
  roomYou:['Sən','Sen','შენ'],
  roomEmpty:['İlk oyunçunu gözləyirik','İlk oyuncuyu bekliyoruz','პირველ მოთამაშეს ველოდებით'],
  roomCountUnavailable:['Oyunçu sayı yüklənir','Oyuncu sayısı yükleniyor','მოთამაშეთა რაოდენობა იტვირთება'],
  roomScreen:['Oyun ekranı','Oyun ekranı','თამაშის ეკრანი'],
  roomScoreboard:['Canlı sıralama','Canlı sıralama','პირდაპირი რეიტინგი'],
  roomWaitingAnswer:['Gözləyir','Bekliyor','ელოდება'],
  roomAnswered:['Cavab verdi','Cevapladı','უპასუხა'],
  roomPending:['Cavab gözlənilir','Cevap bekleniyor','პასუხს ველოდებით'],
  roomAccuracy:['Dəqiqlik','Doğruluk','სიზუსტე'],
  roomResponse:['Cavab vaxtı','Cevap süresi','პასუხის დრო'],
  roomScoreUnknown:['Məlumat yoxdur','Veri yok','მონაცემები არ არის'],
  roomSelfSeat:['Sənin avatarın divanın ortasındadır','Avatarın kanepenin ortasında','შენი ავატარი დივნის შუაშია'],
  roomStudioReport:['Studio hesabatını aç','Studio raporunu aç','Studio-ს ანგარიშის გახსნა']
};

const cap=40;
const validId=id=>typeof id==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
const actorsOf=rows=>{
  const unique=new Map();
  for(const row of Array.isArray(rows)?rows:[]){
    if(validId(row?.id) && !unique.has(row.id)) unique.set(row.id,{id:row.id,avatar:resolveKey(row.avatar),self:row.self===true});
  }
  return [...unique.values()].sort((a,b)=>a.id.localeCompare(b.id));
};
const safeTotal=n=>Number.isSafeInteger(n)&&n>=0 ? n : null;
export function lobbyModel(state,host=false){
  let actors=actorsOf(host?state.roster:state.lobbyScene?.actors);
  let total=host?actors.length:safeTotal(state.lobbyScene?.total);
  if(!host && !actors.some(a=>a.self)){
    // An older backend exposes only the player's own avatar. Never invent peers or a total.
    const self={id:'self',avatar:resolveKey(state.avatar),self:true};
    actors=[self,...actors.filter(a=>a.id!==self.id)];
    total=null;
  }
  const center=actors.find(a=>a.self)??actors[0];
  const others=actors.filter(a=>a!==center);
  const ordered=center?[center,...others]:[];
  const visible=ordered.slice(0,cap);
  if(total!==null)total=Math.max(total,visible.length);
  return {visible,total,overflow:total===null?0:Math.max(0,total-visible.length)};
}
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seated=['middle','left','right'];
function actorMarkup(actor,index,label,count,now=Date.now()){
  const seat=seated[index];
  const key=index-3;
  const sparse=count<=12;
  const columns=sparse?Math.min(5,Math.max(1,count-3)):8;
  const col=key%columns,row=Math.floor(key/columns);
  const rowCount=Math.min(columns,count-3-row*columns);
  const x=sparse?50+(col-(rowCount-1)/2)*17:Math.max(9.2,Math.min(90.8,9.2+col*11.65+(row%2===0?-2.1:2.1)+((index*17)%7-3)*.65));
  const y=sparse?65+row*15:57+row*7.6+((index*7)%5-2)*1.1;
  const period=6200+(index%5)*460,lag=-((now+(index*947))%period);
  const stride=(index%2?1:-1)*(sparse?9+index%4:3+index%3);
  const scale=sparse?1:0.86+row*.042;
  const style=seat?'':`style="--actor-x:${x}%;--actor-y:${y}%;--period:${period}ms;--phase:${lag}ms;--stride:${stride}px;--depth:${row+10};--actor-scale:${scale}"`;
  return `<div class="lobby-actor ${seat?'lobby-seated seat-'+seat:'lobby-walker'+(count<=12?' lobby-walker-sparse':'')}" data-lobby-actor="${escape(actor.id)}" ${actor.self?'data-self="true"':''} ${style}>
    <div class="lobby-character"><img src="${registry[actor.avatar].poster}" alt="" draggable="false" decoding="async" width="512" height="512"></div>
    ${actor.self?`<i class="lobby-remote" aria-hidden="true"></i><span class="lobby-self">${escape(label('roomYou'))}</span>`:''}
  </div>`;
}
export function lobbyRoom(state,timer,{host=false,label,roomId=''}={}){
  const {visible,total,overflow}=lobbyModel(state,host);
  const counting=state.phase==='question' && timer?.countdown===true;
  const status=label(counting?'roomOnAir':'roomWaiting');
  const count=total===null?label('roomCountUnavailable'):`${total} ${label('roomPlayers')}`;
  return `<section class="living-lobby" data-lobby-room="${escape(roomId)}" data-lobby-phase="${counting?'countdown':'waiting'}" aria-label="${escape(label('livingRoom'))}">
    <div class="lobby-scene-head"><div><span class="lobby-kicker"><i aria-hidden="true"></i>${escape(label('livingRoom'))}</span><h2>${escape(host?label('livingRoom'):state.name||label('livingRoom'))}</h2></div><span class="lobby-online" role="status" data-lobby-total="${total===null?'unknown':total}">${escape(count)}</span></div>
    <div class="lobby-set" aria-label="${escape(label('roomScreen'))}">
      <div class="lobby-wall" aria-hidden="true"><div class="lobby-window"><i></i><i></i><i></i></div><i class="lobby-wall-art"></i><div class="lobby-lamp"><i></i></div></div>
      <div class="lobby-tv"><div class="lobby-tv-top"><span>QUIZOO</span><i aria-hidden="true"></i></div><div class="lobby-tv-screen">
      ${counting?`<div class="countdown lobby-tv-count" role="status" aria-label="${escape(label('roomOnAir'))}"><span>${Number(timer.count)||3}</span></div>`:`<div class="lobby-snow" aria-hidden="true"></div><div class="lobby-signal" aria-hidden="true"><b>Q</b><span>QUIZOO LIVE</span></div>`}
      </div><div class="lobby-tv-bottom" aria-hidden="true"><i></i><i></i><i></i></div></div>
      <div class="lobby-floor" aria-hidden="true"><i class="lobby-rug"></i></div>
      <div class="lobby-sofa" aria-hidden="true"><div class="lobby-back"><i></i><i></i><i></i></div><div class="lobby-seat"></div><i class="lobby-arm left"></i><i class="lobby-arm right"></i><i class="lobby-sofa-base"></i></div>
      ${!host&&visible.some(p=>p.self)?`<span class="sr-only">${escape(label("roomSelfSeat"))}</span>`:""}<div class="lobby-actor-layer" aria-hidden="true">${visible.map((p,i)=>actorMarkup(p,i,label,visible.length)).join('')}</div>
      ${visible.length===0?`<div class="lobby-empty">${escape(label('roomEmpty'))}</div>`:''}
    </div>
    <div class="lobby-scene-foot"><span><i aria-hidden="true"></i>${escape(status)}</span>${overflow?`<span class="lobby-overflow" data-lobby-overflow="${overflow}">+${overflow} ${escape(label('roomMore'))}</span>`:''}</div>
  </section>`;
}
export function maintainLobbyScene(root,previous){
  const current=root.querySelector('[data-lobby-room]');
  if(!current)return;
  if(previous?.dataset.lobbyRoom===current.dataset.lobbyRoom){
    // Preserve unchanged actor nodes (identity is room-scoped, not a name).
    const old=new Map([...previous.querySelectorAll('[data-lobby-actor]')].map(n=>[n.dataset.lobbyActor,n]));
    for(const next of current.querySelectorAll('[data-lobby-actor]')){
      const before=old.get(next.dataset.lobbyActor);
      if(before && before.className===next.className && before.dataset.self===next.dataset.self && before.querySelector('img')?.getAttribute('src')===next.querySelector('img')?.getAttribute('src') && before.getAttribute('style')?.split(';').slice(0,2).join(';')===next.getAttribute('style')?.split(';').slice(0,2).join(';'))next.replaceWith(before);
    }
    current.dataset.powered='true';
  }
  current.toggleAttribute('data-hidden',typeof document!=='undefined' && document.hidden);
  current.toggleAttribute('data-save-data',navigator.connection?.saveData===true);
}

export function hostTelevision(state,timer,label){
  const counting=state.phase==='question'&&timer?.countdown===true;
  const waiting=state.phase==='lobby'||counting;
  const closed=state.phase==='intermission';
  const source=Array.isArray(state.scoreboard)?state.scoreboard:closed?state.results:state.roster;
  const rows=Array.isArray(source)?source:[];
  const sorted=[...rows].sort((a,b)=>(Number.isFinite(b.totalPoints)?b.totalPoints:Number.isFinite(b.score)?b.score:-1)-(Number.isFinite(a.totalPoints)?a.totalPoints:Number.isFinite(a.score)?a.score:-1)||String(a.id??a.name).localeCompare(String(b.id??b.name)));
  const known=n=>Number.isFinite(n)?Math.max(0,n):null;
  const fmt=n=>known(n)===null?'—':String(n);
  const totals=closed?['correct','wrong','blank'].map(key=>`<span data-room-metric="${key}"><i aria-hidden="true"></i>${escape(label(key))}<b>${rows.filter(r=>r.status===key).length}</b></span>`).join(''):'';
  const answered=known(state.answeredCount);
  const summary=closed?`<div class="lobby-tv-metrics">${totals}</div>`:answered===null?'':`<div class="lobby-tv-metrics"><span>${escape(label('roomAnswered'))}<b>${answered}</b></span><span>${escape(label('roomPending'))}<b>${Math.max(0,rows.length-answered)}</b></span></div>`;
  let lastScore,lastRank;
  const rowHtml=sorted.map((r,i)=>{
    const score=known(r.totalPoints)??known(r.score);
    const rank=score===null?"—":score===lastScore?lastRank:i+1;lastScore=score;lastRank=rank;
    const closedStatus=closed&&['correct','wrong','blank'].includes(r.status)?r.status:null;
    const correctness=closedStatus?`<small data-status="${closedStatus}">${escape(label(closedStatus))} · +${fmt(r.points)}${known(r.responseMs)===null?'':` · ${(r.responseMs/1000).toFixed(2)} s`}</small>`:!closed&&typeof r.answered==='boolean'?`<small>${escape(label(r.answered?'roomAnswered':'roomWaitingAnswer'))}</small>`:'';
    return `<li data-tv-rank="${rank}"><b>${rank}</b><div><strong>${escape(r.name)}</strong>${correctness}</div><b>${score===null?'—':score}</b></li>`;
  }).join('');
  return `<div class="host-lobby-tv" data-host-tv="${waiting?'waiting':'scoreboard'}"><div class="lobby-tv host-screen"><div class="lobby-tv-top"><span>QUIZOO</span><i aria-hidden="true"></i></div>
    <div class="lobby-tv-screen ${waiting?'':'lobby-score-screen'}">${counting?`<div class="countdown lobby-tv-count" role="status" aria-label="${escape(label('roomOnAir'))}"><span>${Number(timer.count)||3}</span></div>`:waiting?`<div class="lobby-snow" aria-hidden="true"></div><div class="lobby-signal" aria-hidden="true"><b>Q</b><span>QUIZOO LIVE</span></div>`:`<div class="lobby-screen-score"><div class="lobby-score-head"><h2>${escape(label('roomScoreboard'))}</h2><span>${rows.length} ${escape(label('roomPlayers'))}</span></div>${summary}<ol class="lobby-tv-board">${rowHtml}</ol></div>`}
    </div><div class="lobby-tv-bottom" aria-hidden="true"><i></i><i></i><i></i></div></div></div>`;
}
