import { registry, resolveKey, clean } from './avatars.js';
import { reactionIconMarkup } from './lobby-reaction-icons.js';
import {liteLobbyMarkup,activateLiteLobby} from './lobby-lite.js';

export const lobbyWords = {
  livingRoom:['Oyun otağı','Oyun odası','თამაშის ოთახი'],
  roomExit:['Çıxış','Çıkış','გასვლა'],
  roomSceneLoading:['3D otaq hazırlanır…','3D oda hazırlanıyor…','3D ოთახი მზადდება…'],
  roomAvatarPartial:['Bəzi obrazlar görünmür','Bazı karakterler görünmüyor','ზოგი პერსონაჟი არ ჩანს'],
  roomSceneUnavailable:['3D görünüş açılmadı. Oyuna davam edə bilərsən.','3D görünüm açılamadı. Oyuna devam edebilirsin.','3D ხედი ვერ გაიხსნა. თამაშის გაგრძელება შეგიძლია.'],
  roomScenePerformance:['Sürətli oyun üçün yüngül görünüş.','Akıcı oyun için hafif görünüm.','თამაშის შეუფერხებლად გასაგრძელებლად მსუბუქი ხედი.'],
  roomWaiting:['Başlamağı gözləyirik','Başlamayı bekliyoruz','დაწყებას ველოდებით'],
  roomOnAir:['Oyun başlayır','Oyun başlıyor','თამაში იწყება'],
  roomPlayers:['oyunçu','oyuncu','მოთამაშე'],
  roomMore:['digər oyunçu','oyuncu daha','სხვა მოთამაშე'],
  roomEdit:['Avatar və ləqəb','Avatar ve takma ad','ავატარი და მეტსახელი'],
  roomEditNotice:['Dəyişdirdiyin ləqəb və görünüş bu otaqdakı oyunçulara görünəcək.','Değiştirdiğin takma ad ve görünüm bu odadaki oyunculara görünür.','შეცვლილი მეტსახელი და გარეგნობა ამ ოთახის მოთამაშეებს გამოუჩნდებათ.'],
  roomMotion:['Hərəkəti azalt','Hareketi azalt','მოძრაობის შემცირება'],
  roomPeople:['Oyunçular','Oyuncular','მოთამაშეები'],
  roomEditLocked:['Oyun artıq başlayıb.','Oyun başladı.','თამაში უკვე დაიწყო.'],
  roomNickname:['Otaq üçün ləqəb','Oda takma adı','ოთახის მეტსახელი'],
  roomNicknameConsent:['Qoşulanda digər oyunçular otaq ləqəbini və seçdiyin avatarın görünüşünü görəcəklər. Şəxsi məlumat yazma.','Katıldığında diğer oyuncular oda takma adını ve seçtiğin avatarın görünümünü görecek. Kişisel bilgi yazma.','შეერთებისას სხვა მოთამაშეები დაინახავენ ოთახის მეტსახელსა და შერჩეული ავატარის გარეგნობას. არ მიუთითო პირადი ინფორმაცია.'],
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
  roomReactions:['Reaksiyalar','Tepkiler','რეაქციები'],
  roomReactionWave:['Salam','Selam','გამარჯობა'],roomReactionHeart:['Ürək','Kalp','გული'],
  roomReactionLaugh:['Gülüş','Kahkaha','სიცილი'],roomReactionWow:['Təəccüb','Şaşkınlık','გაოცება'],
  roomReactionClap:['Alqış','Alkış','ტაში'],roomReactionFire:['Alov','Ateş','ცეცხლი'],
  roomReactionWait:['Bir az gözlə','Biraz bekle','ცოტა მოიცადე'],
  roomReactionSent:['Reaksiya göndərildi','Tepki gönderildi','რეაქცია გაიგზავნა'],
  roomReactionFailed:['Reaksiya göndərilmədi, yenidən yoxla','Tepki gönderilemedi, tekrar dene','რეაქცია ვერ გაიგზავნა, სცადე ხელახლა'],
  roomStudioReport:['Studio hesabatını aç','Studio raporunu aç','Studio-ს ანგარიშის გახსნა']
};

export const lobbyReactions=Object.freeze({wave:{label:'roomReactionWave'},heart:{label:'roomReactionHeart'},laugh:{label:'roomReactionLaugh'},wow:{label:'roomReactionWow'},clap:{label:'roomReactionClap'},fire:{label:'roomReactionFire'}});
export function safeLobbyReaction(value,serverNow=Date.now()){
 if(!value||!Object.hasOwn(lobbyReactions,value.code)||typeof value.expiresAt!=='string')return null;
 const eventExpiry=Date.parse(value.expiresAt),remaining=eventExpiry-serverNow;
 return Number.isFinite(remaining)&&remaining>0&&remaining<=3500?{code:value.code,eventExpiry,deadline:performance.now()+Math.min(remaining,3000)}:null;
}
const cap=50;
const validId=id=>typeof id==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
const actorsOf=(rows,serverNow,allowReactions=false)=>{
  const unique=new Map();
  for(const row of Array.isArray(rows)?rows:[]){
    if(validId(row?.id) && !unique.has(row.id)) unique.set(row.id,{id:row.id,avatar:resolveKey(row.avatar),self:row.self===true,name:typeof row.name==='string'?Array.from(row.name.trim()).slice(0,60).join(''):'',look:clean(resolveKey(row.avatar),row.look),reaction:allowReactions?safeLobbyReaction(row.reaction,serverNow):null});
  }
  return [...unique.values()].sort((a,b)=>a.id.localeCompare(b.id));
};
const safeTotal=n=>Number.isSafeInteger(n)&&n>=0 ? n : null;
export function lobbyModel(state,host=false,serverNow=Date.now()){
  let actors=actorsOf(host?state.roster:state.lobbyScene?.actors,serverNow,!host&&state.phase==='lobby'&&state.lobbyScene?.reactionsEnabled===true);
  let total=host?actors.length:safeTotal(state.lobbyScene?.total);
  if(!host && !actors.some(a=>a.self)){
    // An older backend exposes only the player's own avatar. Never invent peers or a total.
    const self={id:'self',avatar:resolveKey(state.avatar),self:true,name:typeof state.name==='string'?Array.from(state.name.trim()).slice(0,60).join(''):'',look:clean(resolveKey(state.avatar),state.look)};
    actors=[self,...actors.filter(a=>a.id!==self.id)];
    total=null;
  }
  const center=actors.find(a=>a.self)??actors[0];
  if(center?.self){center.look=clean(center.avatar,state.look??center.look);if(!center.name&&typeof state.name==='string')center.name=Array.from(state.name.trim()).slice(0,60).join('');}
  const others=actors.filter(a=>a!==center);
  const ordered=center?[center,...others]:[];
  const visible=ordered.slice(0,cap);
  if(total!==null)total=Math.max(total,visible.length);
  return {visible,total,overflow:total===null?0:Math.max(0,total-visible.length)};
}
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seated=['middle','left','right'];
function actorMarkup(actor,index,label){
  const seat=seated[index];
  return `<span class="lobby-actor ${seat?'lobby-seated seat-'+seat:'lobby-walker'}" data-lobby-actor="${escape(actor.id)}" data-model="${escape(registry[actor.avatar].name)}" data-nickname="${escape(actor.name)}" data-look="${escape(JSON.stringify(actor.look??{}))}" ${actor.reaction?'data-reaction-code="'+escape(actor.reaction.code)+'" data-reaction-deadline="'+actor.reaction.deadline+'" data-reaction-expiry="'+actor.reaction.eventExpiry+'"':''} ${actor.self?'data-self="true"':''}></span>`;
}
const paletteList={fur:['#e5c5a8','#e9d6ed','#c8d2e7','#8a6eb6','#4c677e','#ba7770'],eye:['#7f4b2e','#3f9289','#167ab5','#7751bd','#c69b31','#4a804b']};
function editMarkup(state,label,visible){
 const self=visible.find(p=>p.self);
 if(!self||state.phase!=='lobby')return '';
 const current=clean(self.avatar,state.look??self.look);
 const name=escape(self.name||state.name||'');
 const chosen=self.avatar;
 const swatches=(key)=>{
   const values=['',...paletteList[key],...(current[key]&&!paletteList[key].includes(current[key])?[current[key]]:[])];
   return '<fieldset class="lobby-palette"><legend>'+escape(label(key))+'</legend>'+values.map(c=>'<label class="lobby-swatch" style="--swatch:'+(c||'transparent')+'"><input type="radio" name="'+key+'" value="'+escape(c)+'" '+((current[key]??'')===c?'checked':'')+'><span aria-hidden="true">'+(c?'':'•')+'</span><span class="sr-only">'+escape(c||label("original"))+'</span></label>').join('')+'</fieldset>';
 };
 const gear=['','Headphones','Glasses','Sunglasses','Cap','Beanie','Beret','Crown','Tiara'];
 return '<details class="lobby-edit" data-lobby-edit><summary>'+escape(label('roomEdit'))+'</summary><form data-form="lobby-customize" class="lobby-edit-form"><label>'+escape(label('roomNickname'))+'<input name="nickname" required maxlength="60" autocomplete="nickname" value="'+name+'"></label><fieldset class="lobby-avatar-options"><legend>'+escape(label('avatar'))+'</legend>'+Object.entries(registry).map(([id,r])=>'<label class="lobby-avatar-choice"><input type="radio" name="avatar" required value="'+id+'" '+(id===chosen?'checked':'')+'><img alt="" src="'+r.image+'" width="52" height="52"><span>'+escape(label(id))+'</span></label>').join('')+'</fieldset>'+swatches('fur')+swatches('eye')+'<label>'+escape(label('gear'))+'<select name="gear">'+gear.map(key=>'<option value="'+key+'" '+((current.gear??'')===key?'selected':'')+'>'+escape(key||label('original'))+'</option>').join('')+'</select></label><small>'+escape(label('roomEditNotice'))+'</small><button type="submit" class="button primary">'+escape(label('save'))+'</button></form></details>';
}
const reactionDockIcon='<svg class="lobby-reaction-icon" viewBox="0 0 28 28" aria-hidden="true" focusable="false"><path class="lobby-reaction-icon-shadow" d="M9 5h10a6 6 0 0 1 6 6v3.5a6 6 0 0 1-6 6h-7l-5 3v-4a6 6 0 0 1-4-5.5V11a6 6 0 0 1 6-6Z" transform="translate(0 1)"/><path class="lobby-reaction-icon-face" d="M9 5h10a6 6 0 0 1 6 6v3.5a6 6 0 0 1-6 6h-7l-5 3v-4a6 6 0 0 1-4-5.5V11a6 6 0 0 1 6-6Z"/><path class="lobby-reaction-icon-rim" d="M7 9.5A3.4 3.4 0 0 1 10 7.4h8"/><g class="lobby-reaction-icon-dots"><circle cx="9.5" cy="13" r="1.45"/><circle cx="14" cy="13" r="1.45"/><circle cx="18.5" cy="13" r="1.45"/></g></svg>';
function namesMarkup(actors,label){
 const named=actors.filter(p=>p.name);
 if(!named.length)return '';
 const reacting=named.filter(p=>p.reaction);
 const count=reacting.length?'<span data-roster-reactions class="lobby-roster-reaction-count" aria-label="'+escape(label('roomReactions'))+'">'+reactionDockIcon+'<span data-roster-reaction-number>'+reacting.length+'</span></span>':'';
 return '<details class="lobby-names"><summary>'+escape(label("roomPeople"))+' · '+named.length+count+'</summary><ul>'+named.map(p=>'<li><button type="button" data-lobby-focus="'+escape(p.id)+'"><span>'+escape(p.name)+'</span>'+(p.reaction?'<span class="lobby-roster-reaction" role="img" aria-label="'+escape(label(lobbyReactions[p.reaction.code].label))+'" data-roster-reaction-deadline="'+p.reaction.deadline+'">'+reactionIconMarkup(p.reaction.code)+'</span>':'')+'</button></li>').join('')+'</ul></details>';
}

function reactionMarkup(state,label,visible){
 const self=visible.find(a=>a.self),revision=state.lobbyScene?.reactionRevision;
 if(state.phase!=='lobby'||state.lobbyScene?.reactionsEnabled!==true||!self||self.id==='self'||!Number.isSafeInteger(revision)||revision<0)return '';
 const locked=!!self.reaction;
 return '<details class="lobby-reactions" data-lobby-reactions><summary aria-label="'+escape(label('roomReactions'))+'" title="'+escape(label('roomReactions'))+'">' + reactionDockIcon + '</summary><div class="lobby-reaction-picker"><strong>'+escape(label('roomReactions'))+'</strong><div class="lobby-reaction-grid">'+Object.entries(lobbyReactions).map(([code,r])=>'<button type="button" data-action="lobby-react" data-id="'+code+'" aria-label="'+escape(label(r.label))+'" title="'+escape(label(r.label))+'" '+(locked?'disabled':'')+'>'+reactionIconMarkup(code)+'</button>').join('')+'</div><span data-reaction-status role="status" class="lobby-reaction-status">'+escape(locked?label('roomReactionWait'):'')+'</span></div></details><span class="sr-only" data-reaction-live role="status"></span>';
}
export function lobbyRoom(state,timer,{host=false,label,roomId='',serverNow=Date.now()}={}){
  const {visible,total,overflow}=lobbyModel(state,host,serverNow);
  const counting=state.phase==='question' && timer?.countdown===true;
  const status=label(counting?'roomOnAir':'roomWaiting');
  const count=total===null?label('roomCountUnavailable'):`${total} ${label('roomPlayers')}`;
  return `<section class="living-lobby" data-lobby-room="${escape(roomId)}" data-lobby-phase="${counting?'countdown':'waiting'}" data-lobby-deadline="${counting?performance.now()+Math.max(0,Number(timer.countdownMs)||0):0}" aria-label="${escape(label('livingRoom'))}">
    <div class="lobby-scene-head"><div><span class="lobby-kicker">${escape(label('livingRoom'))}</span><h2>${escape(host?label('livingRoom'):state.name||label('livingRoom'))}</h2></div><span class="lobby-online" role="status" data-lobby-total="${total===null?'unknown':total}">${escape(count)}</span></div>
    <div class="lobby-set" aria-label="${escape(label('roomScreen'))}">
      <div class="lobby-room-viewport" data-room-viewport data-scene-status="loading">
        ${liteLobbyMarkup(visible,counting)}
        <div class="lobby-room-fallback" role="status">
          <strong>${escape(label('livingRoom'))}</strong>
          <span class="lobby-scene-loading">${escape(label('roomSceneLoading'))}</span>
          <span class="lobby-scene-unavailable">${escape(label('roomSceneUnavailable'))}</span>
          <span class="lobby-scene-performance">${escape(label('roomScenePerformance'))}</span>
        </div>
      </div>
      ${counting?`<div class="countdown lobby-tv-count sr-only" role="status" aria-label="${escape(label('roomOnAir'))}"><span>${Number(timer.count)||3}</span></div>`:`<span class="lobby-snow sr-only" aria-hidden="true"></span>`}
      ${!host&&visible.some(p=>p.self)?`<span class="sr-only">${escape(label("roomSelfSeat"))}</span>`:""}
      <div class="lobby-actor-layer" aria-hidden="true" hidden>${visible.map((p,i)=>actorMarkup(p,i,label)).join('')}</div>
      ${visible.length===0?`<div class="lobby-empty">${escape(label('roomEmpty'))}</div>`:''}
    </div>
    ${!host?reactionMarkup(state,label,visible):''}
    <div class="lobby-scene-foot"><span class="lobby-phase-status"><i aria-hidden="true"></i>${escape(status)}</span><span class="lobby-avatar-partial" role="status">${escape(label('roomAvatarPartial'))}</span>${overflow?`<span class="lobby-overflow" data-lobby-overflow="${overflow}">+${overflow} ${escape(label('roomMore'))}</span>`:''}</div>
    <div class="lobby-tools" aria-label="${escape(label('livingRoom'))}">
      ${namesMarkup(visible,label)}
      <button type="button" data-lobby-quality class="lobby-quality-toggle" aria-pressed="false" disabled>${escape(label('roomMotion'))}</button>
      ${editMarkup(state,label,visible)}
    </div>
  </section>`;
}
let sceneModule, sceneLoad, sceneRevision=0;
export function maintainLobbyScene(root,previous){
  const revision=++sceneRevision;
  const current=root.querySelector('[data-lobby-room]');
  if(current){
    const reactions=current.querySelector('[data-lobby-reactions]');
    if(reactions){if(previous?.dataset.lobbyRoom===current.dataset.lobbyRoom&&previous.querySelector('[data-lobby-reactions]')?.open)reactions.open=true;reactions.addEventListener('keydown',e=>{if(e.key==='Escape'){reactions.open=false;reactions.querySelector('summary').focus();e.preventDefault()}});reactions.addEventListener('toggle',()=>{if(reactions.open)for(const p of current.querySelectorAll('.lobby-tools details[open]'))p.open=false})}
    const oldEdit=previous?.querySelector('[data-lobby-edit][open]');
    const nextEdit=current.querySelector('[data-lobby-edit]');
    current.dataset.lobbyLocale=document.documentElement.lang;
    if(oldEdit&&nextEdit&&previous.dataset.lobbyRoom===current.dataset.lobbyRoom&&current.dataset.lobbyPhase==='waiting'){
      if(previous.dataset.lobbyLocale===current.dataset.lobbyLocale)nextEdit.replaceWith(oldEdit);
      else{
        // A language change needs fresh translated labels but must not erase
        // the learner's unsaved local customization choices.
        const before=oldEdit.querySelector('form'),after=nextEdit.querySelector('form');
        if(before&&after)for(const name of ['nickname','avatar','fur','eye','gear']){
          const from=before.elements.namedItem(name),to=after.elements.namedItem(name);
          if(from&&to)to.value=from.value;
        }
        nextEdit.open=true;
        nextEdit.scrollTop=oldEdit.scrollTop;
      }
    }
    const form=current.querySelector('[data-form="lobby-customize"]');
    if(form&&!form.dataset.bound){
      form.dataset.bound='yes';
      const options=()=>{const allowed=registry[resolveKey(form.elements.avatar.value)].accessories;for(const option of form.elements.gear.options){option.disabled=!!option.value&&!Object.hasOwn(allowed,option.value)}if(form.elements.gear.selectedOptions[0]?.disabled)form.elements.gear.value=''};
      form.addEventListener('change',e=>{if(e.target.name==='avatar')options()});options();
    }
    const names=current.querySelector('.lobby-names');
    if(names&&previous?.dataset.lobbyRoom===current.dataset.lobbyRoom&&previous.querySelector('.lobby-names')?.open)names.open=true;
    if(names)for(const badge of names.querySelectorAll('[data-roster-reaction-deadline]')){
      setTimeout(()=>{if(!badge.isConnected)return;badge.remove();const count=names.querySelector('[data-roster-reactions]'),remaining=names.querySelectorAll('[data-roster-reaction-deadline]').length;
        if(count){if(remaining)count.querySelector('[data-roster-reaction-number]').textContent=String(remaining);else count.remove()}},Math.max(0,Number(badge.dataset.rosterReactionDeadline)-performance.now()+10));
    }
    for(const button of current.querySelectorAll('[data-lobby-focus]'))button.addEventListener('click',()=>{current.querySelector('.lobby-gl-view')?.dispatchEvent(new CustomEvent('lobby-focus',{detail:button.dataset.lobbyFocus}));});
    current.querySelector('[data-lobby-quality]')?.addEventListener('click',()=>current.querySelector('.lobby-gl-view')?.dispatchEvent(new CustomEvent('lobby-quality')));
    for(const panel of current.querySelectorAll('.lobby-tools details'))if(!panel.dataset.hudBound){panel.dataset.hudBound='yes';panel.addEventListener('toggle',()=>{if(panel.open){const liveReactions=panel.closest('[data-lobby-room]')?.querySelector('[data-lobby-reactions]');if(liveReactions)liveReactions.open=false;for(const other of panel.closest('.lobby-tools').querySelectorAll('details[open]'))if(other!==panel)other.open=false;}});}
    current.toggleAttribute('data-hidden',document.hidden);
    current.toggleAttribute('data-save-data',navigator.connection?.saveData===true);
  }
  if(sceneModule){sceneModule.syncLobby3D(root);return}
  if(!root.querySelector('[data-room-viewport],[data-host-viewport]'))return;
  preloadLobbyFiles(current?['lounge-room','lounge-tv']:['lounge-tv']);
  sceneLoad??=import('./lobby-3d.js').then(module=>{sceneModule=module;return module;}).catch(()=>null);
  sceneLoad.then(module=>{
    if(revision!==sceneRevision)return;
    if(module)module.syncLobby3D(root);
    else root.querySelectorAll('[data-room-viewport],[data-host-viewport]').forEach(node=>{node.dataset.sceneStatus='unavailable';activateLiteLobby(node)});
  });
}

export function hostTelevision(state,timer,label,roomId=""){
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
    const measured=closedStatus && closedStatus!=='blank' && Number.isFinite(r.responseMs) && r.responseMs>=0;
    const correctness=closedStatus?`<small data-status="${closedStatus}">${escape(label(closedStatus))} · ${Number.isFinite(r.points)?'+'+fmt(r.points):'—'}${!measured?'':` · ${(r.responseMs/1000).toFixed(2)} s`}</small>`:!closed&&typeof r.answered==='boolean'?`<small>${escape(label(r.answered?'roomAnswered':'roomWaitingAnswer'))}</small>`:'';
    return `<li data-tv-rank="${rank}"><b>${rank}</b><div><strong>${escape(r.name)}</strong>${correctness}</div><b>${score===null?'—':score}</b></li>`;
  }).join('');
  return `<div class="host-lobby-tv" data-host-tv="${waiting?'waiting':'scoreboard'}" data-host-room="${escape(roomId)}"><div class="host-screen-3d" data-host-viewport data-scene-status="loading">
    <div class="lobby-tv-screen ${waiting?'':'lobby-score-screen'}">
    ${counting?`<div class="countdown lobby-tv-count" role="status" aria-label="${escape(label('roomOnAir'))}"><span>${Number(timer.count)||3}</span></div>`:waiting?`<div class="lobby-snow" aria-hidden="true"></div><div class="lobby-signal" aria-hidden="true"><b>Q</b><span>QUIZOO LIVE</span></div>`:`<div class="lobby-screen-score"><div class="lobby-score-head"><h2>${escape(label('roomScoreboard'))}</h2><span>${rows.length} ${escape(label('roomPlayers'))}</span></div>${summary}<ol class="lobby-tv-board">${rowHtml}</ol></div>`}
    </div></div></div>`;
}

// Start base asset transfer while the lazy Three.js module itself is downloading.
// No homepage request: this only runs on a real lobby/host route or explicit Join.
function warmLobbyModule(){if(!sceneModule&&!sceneLoad&&!navigator.connection?.saveData)sceneLoad=import('./lobby-3d.js').then(module=>{sceneModule=module;return module;}).catch(()=>null)}
function preloadLobbyFiles(files){
 if(navigator.connection?.saveData)return;
 for(const file of files){
  const href=new URL('lounge3d/'+file+'.glb',document.baseURI).href;
  if(document.querySelector('link[data-lobby-preload="'+file+'"]'))continue;
  const link=document.createElement('link');link.rel='preload';link.as='fetch';link.crossOrigin='anonymous';link.href=href;link.dataset.lobbyPreload=file;document.head.append(link);
 }
}
// Only call after the server has verified a PIN (or an actual join).
// Warm common scenery while the player enters their nickname/avatar; the
// chosen avatar is not fetched until they explicitly join.
export function preloadLobbyRoom(){
 preloadLobbyFiles(['lounge-room','lounge-tv']);warmLobbyModule();
}
export function preloadLobbyAvatar(avatar){
 const key=registry[resolveKey(avatar)]?.name;if(!key)return;
 preloadLobbyRoom();preloadLobbyFiles([key+'-sit']);
}
