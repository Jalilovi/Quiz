
// Studio is a separate authoring surface on the same trusted origin. Never
// transmit tokens, account IDs, draft IDs or correct answers in a URL.
export const quizStudioWords = {
 quizStudio:['Quizoo Studio','Quizoo Studio','Quizoo Studio'],
 qsHome:['İş sahəm','Çalışma alanım','სამუშაო სივრცე'],
 qsQuizzes:['Quizlərim','Quizlerim','ჩემი ქვიზები'],
 qsDrafts:['Qaralamalar','Taslaklar','მონახაზები'],
 qsDraftsNav:['Qaralamalar','Taslaklar','მონახაზი'],
 qsSessions:['Oyun sessiyaları','Oyun oturumları','თამაშის სესიები'],
 qsSessionsNav:['Sessiyalar','Oturumlar','სესიები'],
 qsLead:['Quizləri yarat, hazırla və canlı oyunları idarə et.','Quizlerini hazırla ve canlı oyunlarını yönet.','შექმენი ქვიზები და მართე ცოცხალი თამაშები.'],
 qsWelcome:['Yeni quiz hazırla.','Yeni quiz hazırla.','შექმენი ახალი ქვიზი.'],
 qsWelcomeHint:['Suallarını hazırla, qaralamalarını redaktə et və quizini canlı oyuna çevir.','Sorularını hazırla, taslaklarını düzenle ve quizinle canlı oyun başlat.','მოამზადე კითხვები, დაარედაქტირე მონახაზები და დაიწყე ცოცხალი თამაში.'],
 qsViewAll:['Hamısına bax','Tümünü gör','ყველას ნახვა'],
 qsServer:['Hesabda saxlanılıb','Hesapta kaydedildi','შენახულია ანგარიშში'],
 qsLocal:['Bu cihazdakı qaralamalar','Bu cihazdaki taslaklar','ამ მოწყობილობის მონახაზები'],
 qsLocalHint:['Qaralamalar yalnız bu brauzerdə və cari hesaba aiddir.','Taslaklar yalnızca bu tarayıcıda ve mevcut hesaba aittir.','მონახაზები ამ ბრაუზერსა და მიმდინარე ანგარიშს ეკუთვნის.'],
 qsBack:['Quizoo-ya qayıt','Quizoo’ya dön','Quizoo-ზე დაბრუნება'],
 qsEmpty:['Hələ heç nə yoxdur','Henüz bir şey yok','ჯერ არაფერია'],
 qsSearch:['Quiz adı ilə axtar','Quiz adıyla ara','ძიება ქვიზის სახელით'],
 qsImport:['JSON-dan qaralama əlavə et','JSON’dan taslak ekle','JSON-დან მონახაზის დამატება'],
 qsImportHint:['Foundation v1 JSON ehtiyat nüsxəsini yerli qaralama kimi əlavə et (5 MB, 100 sual/quiz, ad 100 simvol). Hazır quizlər dəyişməyəcək.','Foundation v1 JSON yedeğini yerel taslak olarak ekle (5 MB, quiz başına 100 soru, ad 100 karakter). Hazır quizler değişmez.','დაამატე Foundation v1 JSON ასლი ადგილობრივ მონახაზებად (5 MB, 100 კითხვა/ქვიზი, სახელი 100 სიმბოლო). შენახული ქვიზები არ შეიცვლება.'],
 qsImportConfirm:['Yeni yerli qaralamalar əlavə edilsin?','Yeni yerel taslaklar eklensin mi?','დაემატოს ახალი ადგილობრივი მონახაზები?'],
 qsImported:['Qaralamalar əlavə edildi.','Taslaklar eklendi.','მონახაზები დამატებულია.'],
 qsAlreadyImported:['Bu faylın qaralamaları artıq mövcuddur.','Bu dosyanın taslakları zaten var.','ამ ფაილის მონახაზები უკვე არსებობს.'],
 qsImportBusy:['Başqa sekmədə idxal davam edir.','Başka bir sekmede içe aktarma sürüyor.','სხვა ჩანართში მიმდინარეობს იმპორტი.'],
 qsImportUnsupported:['Bu brauzer təhlükəsiz idxalı dəstəkləmir. Fayl dəyişdirilmədi.','Bu tarayıcı güvenli içe aktarmayı desteklemiyor. Dosya değişmedi.','ამ ბრაუზერს უსაფრთხო იმპორტი არ აქვს. ფაილი არ შეცვლილა.'],
 qsImportError:['Fayl uyğun deyil və ya saxlama həddi aşılıb. Qaralamaları yoxla; hazır quizlər dəyişməyib.','Dosya uyumsuz veya saklama sınırı aşıldı. Taslakları kontrol et; kayıtlı quizler değişmedi.','ფაილი შეუსაბამოა ან საცავის ზღვარი ამოიწურა. შეამოწმე მონახაზები; შენახული ქვიზები არ შეცვლილა.'],
 qsLogin:['Studio istifadə etmək üçün daxil ol.','Studio’yu kullanmak için giriş yap.','Studio-სთვის შედი ანგარიშში.'],
 qsSessionHint:['Bu hesabın son 50-dək sessiyası. Hesabat üçün sessiyanı aç.','Bu hesabın son 50 oturumu (en fazla). Rapor için oturumu aç.','ამ ანგარიშის ბოლო მაქსიმუმ 50 სესია. ანგარიშისთვის გახსენი სესია.'],
 qsRecentSessions:['Son sessiyalar','Son oturumlar','ბოლო სესიები']
};
const pages=['home','quizzes','drafts','sessions'];
const keys={home:'qsHome',quizzes:'qsQuizzes',drafts:'qsDrafts',sessions:'qsSessions'};
export function normalizeStudioTab(value){return pages.includes(value)?value:'home'}
const icons={
 home:'M3 10.5 12 3l9 7.5V21H3z M10 21v-6h4v6',
 quizzes:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M7 8h10 M7 12h10 M7 16h6',
 drafts:'M4 20h16 M5 16l1-5L16 1l4 4L10 15z',
 sessions:'M3 3v18h18 M7 15l4-4 3 2 6-7'
};
const icon=name=>`<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
const validId=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);

export function quizStudioView(dashboard,shelf,tab,{label:L,escapeHtml:h,button,link}){
 tab=normalizeStudioTab(tab);
 const quizzes=(Array.isArray(dashboard?.quizzes)?dashboard.quizzes:[]).filter(x=>validId(x?.id));
 const rooms=(Array.isArray(dashboard?.rooms)?dashboard.rooms:[]).filter(x=>validId(x?.id));
 const drafts=shelf.entries.filter(x=>validId(x?.id));
 const empty=()=>`<p class="qs-empty">${L('qsEmpty')}</p>`;
 const tabs=pages.map(p=>`<a href="#/quiz-studio/${p}" ${p===tab?'aria-current="page"':''}>${icon(p)}<span>${L(p==='drafts'?'qsDraftsNav':p==='sessions'?'qsSessionsNav':keys[p])}</span></a>`).join('');
 const row=(title,sub,kind,actions)=>`<li class="qs-row" data-qs-item data-qs-title="${h(title)}"><span class="qs-row-icon">${icon(kind)}</span><div class="qs-row-title"><strong>${h(title||L('newQuiz'))}</strong><small>${h(sub)}</small></div><div class="qs-actions">${actions}</div></li>`;
 const qlist=(limit=quizzes.length)=>quizzes.slice(0,limit).map(q=>row(q.title,L('qsServer')+(Array.isArray(q.questions)?' · '+q.questions.length+' '+L('question'):''),'quizzes',
   button('edit','edit-quiz','secondary',`data-id="${q.id}"`)+button('openRoom','open-room','secondary',`data-id="${q.id}"`))).join('');
 const dlist=()=>drafts.map(({id,data,time})=>row(data.title,data.questions.length+' '+L('question')+' · '+(Number.isFinite(time)?new Date(time).toLocaleDateString():''),'drafts',button('recoverDraft','recover-draft','secondary',`data-id="${id}"`)+button('discardDraft','discard-draft','subtle',`data-id="${id}"`))).join('');
 const roomList=()=>rooms.map(r=>row(r.title,[r.pin?'PIN '+String(r.pin).slice(0,6):'',L(({lobby:'participants',question:'question',intermission:'question',finished:'results',closed:'closed'})[r.phase]||'rooms')].filter(Boolean).join(' · '),'sessions',link('open','host/'+r.id,'button secondary'))).join('');
 const newButton=button('newQuiz','new-quiz','primary');
 const importArea=`<section class="qs-import"><p>${L('qsImportHint')}</p><label class="qs-file-label"><span>${L('qsImport')}</span><input data-qs-import type="file" accept=".json,application/json" aria-label="${h(L('qsImport'))}"></label></section>`;
 const search=()=>`<label class="qs-search"><span>${L('qsSearch')}</span><input type="search" name="qs-search" placeholder="${h(L('qsSearch'))}" autocomplete="off"></label><p role="status" data-qs-search-empty hidden>${L('qsEmpty')}</p>`;
 const list=rows=>rows?`<ul class="qs-list">${rows}</ul>`:empty();
 const hero=`<section class="qs-welcome"><div><h2>${L('qsWelcome')}</h2><p>${L('qsWelcomeHint')}</p>${newButton}</div><div class="qs-illustration" aria-hidden="true"><span class="qs-paper"><i></i><i></i><i></i><i></i></span><b>✓</b></div></section>`;
 let content='';
 if(tab==='home'){
  content=hero+`<div class="qs-overview">${[['qsQuizzes',quizzes.length],['qsDrafts',drafts.length],['qsRecentSessions',rooms.length]].map(([key,n])=>`<a href="#/quiz-studio/${key==='qsQuizzes'?'quizzes':key==='qsDrafts'?'drafts':'sessions'}"><span>${L(key)}</span><b>${n}</b></a>`).join('')}</div><div class="qs-heading"><h2>${L('qsQuizzes')}</h2><a href="#/quiz-studio/quizzes">${L('qsViewAll')}</a></div>${list(qlist(5))}`;
 }else if(tab==='quizzes') content=`<div class="qs-top-actions">${newButton}</div>`+search()+list(qlist());
 else if(tab==='drafts')content=`<p class="qs-note">${L('qsLocalHint')}</p>`+search()+list(dlist())+importArea;
 else content=`<p class="qs-note">${L('qsSessionHint')}</p>`+search()+list(roomList());
 return `<div class="qs-shell"><aside aria-label="Quizoo Studio" class="qs-side"><strong>Quizoo Studio</strong><nav aria-label="Quizoo Studio">${tabs}</nav><a class="qs-back" href="#/">${L('qsBack')}</a></aside><section class="qs-content"><header class="qs-head"><div class="qs-kicker"><small>Quizoo Studio</small><a class="qs-mobile-back" href="#/">${L('qsBack')}</a></div><h1>${L(keys[tab])}</h1><p>${tab==='home'?L('qsLead'):''}</p></header>${shelf.error?`<p role="alert">${L('draftError')}</p>`:''}${content}</section></div>`;
}

// Strictly validate the standalone Foundation v1 format. Imported IDs and
// readiness have no authority: every entry becomes a new local draft.
const exact=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const str=(value,max,required=false)=>typeof value==='string'&&value.length<=max&&(!required||value.trim().length>0);
export const studioImportLimit=5*1024*1024;
export function parseStudioBackup(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>studioImportLimit)throw Error('size');
 const obj=JSON.parse(text);
 if(!exact(obj,['format','version','quizzes'])||obj.format!=='quizoo-studio-local'||obj.version!==1||!Array.isArray(obj.quizzes)||obj.quizzes.length<1||obj.quizzes.length>250)throw Error('format');
 const ids=new Set();
 return obj.quizzes.map(q=>{
  if(!exact(q,['id','title','state','demo','updated','questions'])||!str(q.id,80,true)||ids.has(q.id)||!str(q.title,100)||!['ready','draft'].includes(q.state)||typeof q.demo!=='boolean'||!str(q.updated,35,true)||!Number.isFinite(Date.parse(q.updated))||!Array.isArray(q.questions)||q.questions.length<1||q.questions.length>100)throw Error('quiz');
  ids.add(q.id);const questionIds=new Set();
  const questions=q.questions.map(x=>{
   if(!exact(x,['id','prompt','answers','correct','seconds'])||!str(x.id,80,true)||questionIds.has(x.id)||!str(x.prompt,500)||!Array.isArray(x.answers)||x.answers.length!==4||!x.answers.every(a=>str(a,200))||!Number.isInteger(x.correct)||x.correct<0||x.correct>3||!Number.isInteger(x.seconds)||x.seconds<5||x.seconds>180)throw Error('question');
   questionIds.add(x.id);
   return {text:x.prompt,options:[...x.answers],correct:x.correct,seconds:x.seconds,image:'',explanation:''};
  });
  if(q.state==='ready'&&(!q.title.trim()||questions.some(x=>!x.text.trim()||x.options.some(a=>!a.trim()))))throw Error('incomplete');
  return {title:q.title,questions};
 });
}
export async function studioImportFingerprint(items){
 const bytes=new TextEncoder().encode(JSON.stringify(items));
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
