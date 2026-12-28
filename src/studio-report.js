// Finished-room report contract. An RPC denial or invalid payload never becomes a report.
export const validStudioRoomId=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;
const metric=x=>x===null||typeof x==='number'&&Number.isFinite(x)&&x>=0;
const avg=x=>metric(x)&&(x===null||x<=600000);
const text=x=>typeof x==='string';
const choice=x=>Number.isInteger(x)&&x>=0&&x<4;
const statuses=['correct','wrong','blank'];
export function validateStudioReport(value){
 if(value?.version!==1||value.phase!=='finished'||!text(value.title)||!count(value.totalQuestions)||value.totalQuestions<1||value.totalQuestions>100||![1,3].includes(value.scoreVersion))throw Error('report');
 const n=value.totalQuestions,s=value.summary;
 if(!s||!['participants','correct','wrong','blank','measuredCorrect'].every(k=>count(s[k]))||!metric(s.averageScore)||!avg(s.averageCorrectMs)
 ||s.correct+s.wrong+s.blank!==s.participants*n||s.measuredCorrect>s.correct||(s.measuredCorrect===0)!==(s.averageCorrectMs===null))throw Error('report summary');
 if(!Array.isArray(value.players)||value.players.length>100||!count(value.playerOffset)||value.playerOffset%100!==0||
 value.playerOffset+value.players.length>s.participants||value.players.length!==Math.min(100,s.participants-value.playerOffset))throw Error('report players');
 const ids=new Set();
 for(const p of value.players){
  if(!validStudioRoomId(p?.id)||ids.has(p.id)||!text(p.name)||!['score','rank','correct','wrong','blank','measured'].every(k=>count(p[k]))||p.rank<1||p.rank>s.participants||
    p.correct+p.wrong+p.blank!==n||p.measured>p.correct||!avg(p.averageCorrectMs)||(p.measured===0)!==(p.averageCorrectMs===null))throw Error('report player');
  ids.add(p.id);
 }
 if(!Array.isArray(value.questions)||value.questions.length!==n)throw Error('report questions');
 for(let i=0;i<n;i++){
  const q=value.questions[i];if(q?.position!==i+1||!text(q.text)||!Array.isArray(q.options)||q.options.length!==4||!q.options.every(text)||!choice(q.correctChoice)||
   !['correct','wrong','blank','measured'].every(k=>count(q[k]))||q.correct+q.wrong+q.blank!==s.participants||
   q.measured>q.correct||!avg(q.averageCorrectMs)||(q.measured===0)!==(q.averageCorrectMs===null)||
   !Array.isArray(q.choices)||q.choices.length!==4||!q.choices.every(count)||q.choices.reduce((a,b)=>a+b,0)!==q.correct+q.wrong)throw Error('report question');
 }
 if(['correct','wrong','blank','measured'].some(k=>value.questions.reduce((sum,q)=>sum+q[k],0)!==s[k==='measured'?'measuredCorrect':k]))throw Error('report aggregate parity');
 const d=value.detail;if(d!==null){
  if(!d||!validStudioRoomId(d.id)||!text(d.name)||!Array.isArray(d.answers)||d.answers.length!==n)throw Error('report detail');
  for(let i=0;i<n;i++){
   const a=d.answers[i];if(a?.position!==i+1||!statuses.includes(a.status)||!count(a.points)||!avg(a.correctMs)||
    (a.status==='blank'?a.choice!==null:!choice(a.choice))||a.status!=='correct'&&a.correctMs!==null||a.status==='correct'&&a.choice!==value.questions[i].correctChoice||a.status==='wrong'&&a.choice===value.questions[i].correctChoice)throw Error('report answer');
  }
 }
 return value;
}
export const studioReportWords={
 srLegacyReport:['Quizoo-da əvvəlki hesabat','Quizoo’da eski rapor','ძველი ანგარიში Quizoo-ში'],
 srTitle:['Sessiya hesabatı','Oturum raporu','სესიის ანგარიში'],
 srOverview:['İcmal','Genel bakış','მიმოხილვა'],
 srPlayers:['İştirakçılar','Oyuncular','მონაწილეები'],
 srQuestions:['Suallar','Sorular','კითხვები'],
 srDetail:['Cavablara bax','Cevapları incele','პასუხების ნახვა'],
 srAccess:['Hesabat yalnız bitmiş oyunun sahibinə açıqdır.','Rapor yalnızca tamamlanmış oyunun sahibine açıktır.','ანგარიში მხოლოდ დასრულებული თამაშის მფლობელისთვისაა.'],
 srMissing:['Məlumat qeydə alınmayıb','Veri kaydedilmemiş','მონაცემები არ ჩაწერილა'],
 srCorrectTime:['Doğru cavabın orta vaxtı','Doğru cevap ortalama süresi','სწორი პასუხის საშუალო დრო'],
 srResponseTime:['Düzgün cavabın vaxtı','Doğru cevap süresi','სწორი პასუხის დრო'],
 srAllAnswers:['Bütün cavablar','Tüm cevaplar','ყველა პასუხი'],
 srWrongAnswers:['Səhv və cavabsız','Yanlış ve boş','არასწორი და უპასუხო'],
 srNoWrong:['Səhv və cavabsız sual yoxdur.','Yanlış veya boş soru yok.','არასწორი ან უპასუხო კითხვა არ არის.'],
 srMeasured:['Ölçülmüş düzgün cavab','Ölçülen doğru cevap','გაზომილი სწორი პასუხი'],
 srAccuracy:['Dəqiqlik (bütün suallar)','Doğruluk (tüm sorular)','სიზუსტე (ყველა კითხვა)'],
 srPlayerMore:['Növbəti 100','Sonraki 100','შემდეგი 100'],
 srPlayerPrevious:['Əvvəlki 100','Önceki 100','წინა 100'],
 srAnswered:['Seçilən variant','Seçilen seçenek','არჩეული ვარიანტი'],
 srCorrectChoice:['Düzgün variant','Doğru seçenek','სწორი არჩევანი'],
 srUnavailable:['Hesabat hazır deyil və ya giriş icazən yoxdur.','Rapor hazır değil veya erişim iznin yok.','ანგარიში მიუწვდომელია ან წვდომის უფლება არ გაქვს.'],
 srScope:['Yalnız tamamlanmış sessiyalar','Yalnızca tamamlanmış oturumlar','მხოლოდ დასრულებული სესიები'],
 srNoParticipant:['İştirakçı yoxdur','Oyuncu yok','მონაწილეები არ არიან']
};
export function studioReportView(report,{label:L,escapeHtml:h,tab='summary',locale='az',wrongOnly=false,roomId=null}){
 const number=n=>n===null||n===undefined?'—':new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(n);
 const time=n=>n===null?'—':number(n/1000)+' '+L('seconds');
 const accuracy=(right,total)=>total?number(100*right/total)+'%':'—';
 const pair=(name,value,extra='')=>`<div class="sr-metric"><span>${L(name)}</span><strong>${h(value)}</strong>${extra?'<small>'+h(extra)+'</small>':''}</div>`;
 const sub=(label,value)=>`<span><small>${L(label)}</small><strong>${h(value)}</strong></span>`;
 const tabs=[['summary','srOverview'],['players','srPlayers'],['questions','srQuestions']];
 if(report.detail)tabs.push(['detail','srDetail']);
 const buttons=tabs.map(([id,title])=>`<button type="button" class="button ${tab===id?'primary':'secondary'}" data-action="studio-report-tab" data-id="${id}" aria-pressed="${tab===id}">${L(title)}</button>`).join('');
 const s=report.summary,n=report.totalQuestions;
 const legacyLink=validStudioRoomId(roomId)?`<a class="sr-legacy-link" href="https://quizoo.sezarlabs.com/#/host/${roomId}" rel="noreferrer">${L('srLegacyReport')}</a>`:'';
 const heading=`<div class="sr-title"><div class="sr-backlinks"><a class="qs-editor-back" href="#/quiz-studio/sessions">${L('qsSessions')}</a>${legacyLink}</div><small>${L('srScope')}</small><h1>${h(report.title)}</h1><p>${L('srTitle')} · ${n} ${L('question')}</p></div><div class="sr-tabs" aria-label="${L('srTitle')}">${buttons}</div>`;
 const latency=(p)=>p.averageCorrectMs===null?L('srMissing'):number(p.measured??p.measuredCorrect)+'/'+number(p.correct)+' '+L('srMeasured');
 if(tab==='summary')return `<section class="sr-shell">${heading}<div class="sr-grid">${pair('srPlayers',number(s.participants))}${pair('averageScore',number(s.averageScore))}${pair('srAccuracy',accuracy(s.correct,s.correct+s.wrong+s.blank))}${pair('srCorrectTime',time(s.averageCorrectMs),latency(s))}</div><div class="sr-card"><h2>${L('srOverview')}</h2><div class="sr-totals">${sub('correct',number(s.correct))}${sub('wrong',number(s.wrong))}${sub('blank',number(s.blank))}</div><p>${L('srAccuracy')} = ${L('correct')} / (${L('correct')} + ${L('wrong')} + ${L('blank')})</p></div></section>`;
 if(tab==='players')return `<section class="sr-shell">${heading}<div class="sr-card"><h2>${L('srPlayers')} · ${number(s.participants)}</h2>${report.players.length?'<ul class="sr-list">'+report.players.map(p=>`<li><div class="sr-player"><strong>#${p.rank} · ${h(p.name)}</strong><b>${number(p.score)} ${L('score')}</b></div><div class="sr-facts">${sub('srAccuracy',accuracy(p.correct,n))}${sub('correct',number(p.correct))}${sub('wrong',number(p.wrong))}${sub('blank',number(p.blank))}${sub('srCorrectTime',time(p.averageCorrectMs))}</div><p class="sr-note">${h(latency(p))}</p><button type="button" class="button secondary" data-action="studio-report-player" data-id="${p.id}">${L('srDetail')}</button></li>`).join('')+'</ul>':'<p>'+L('srNoParticipant')+'</p>'}<div class="sr-pagination">${report.playerOffset>0?'<button class="button secondary" data-action="studio-report-page" data-id="'+(report.playerOffset-100)+'">'+L('srPlayerPrevious')+'</button>':''}${report.playerOffset+report.players.length<s.participants?'<button class="button secondary" data-action="studio-report-page" data-id="'+(report.playerOffset+100)+'">'+L('srPlayerMore')+'</button>':''}</div></div></section>`;
 if(tab==='detail'&&report.detail){
  const d=report.detail,answers=wrongOnly?d.answers.filter(a=>a.status!=='correct'):d.answers;
  const points=d.answers.reduce((sum,a)=>sum+a.points,0),right=d.answers.filter(a=>a.status==='correct').length;
  const filter=`<div class="sr-filters"><button class="button ${wrongOnly?'secondary':'primary'}" data-action="studio-report-filter" data-id="all" aria-pressed="${!wrongOnly}">${L('srAllAnswers')}</button><button class="button ${wrongOnly?'primary':'secondary'}" data-action="studio-report-filter" data-id="wrong" aria-pressed="${wrongOnly}">${L('srWrongAnswers')}</button></div>`;
  return `<section class="sr-shell">${heading}<div class="sr-card"><h2 tabindex="-1" data-report-detail>${h(d.name)} · ${L('srDetail')}</h2><div class="sr-facts">${sub('score',number(points))}${sub('srAccuracy',accuracy(right,n))}${sub('correct',number(right))}</div>${filter}${answers.length?'<ul class="sr-list">'+answers.map(a=>{const q=report.questions[a.position-1];return `<li><div class="sr-player"><strong>${a.position}. ${h(q.text)}</strong><b data-status="${a.status}">${L(a.status)} · +${number(a.points)}</b></div><div class="sr-facts">${sub('srAnswered',a.choice===null?'—':String.fromCharCode(65+a.choice)+' · '+q.options[a.choice])}${sub('srCorrectChoice',String.fromCharCode(65+q.correctChoice)+' · '+q.options[q.correctChoice])}${a.status==='correct'?sub('srResponseTime',a.correctMs===null?L('srMissing'):time(a.correctMs)):''}</div></li>`}).join('')+'</ul>':'<p class="sr-note" role="status">'+L('srNoWrong')+'</p>'}</div></section>`;
 }
 return `<section class="sr-shell">${heading}<div class="sr-card"><h2>${L('srQuestions')}</h2><ul class="sr-list">${report.questions.map(q=>`<li><div class="sr-player"><strong>${q.position}. ${h(q.text)}</strong><b>${accuracy(q.correct,s.participants)}</b></div><div class="sr-facts">${sub('correct',number(q.correct))}${sub('wrong',number(q.wrong))}${sub('blank',number(q.blank))}${sub('srCorrectTime',time(q.averageCorrectMs))}</div><p class="sr-note">${h(latency(q))}</p><details><summary>${L('srCorrectChoice')} · ${String.fromCharCode(65+q.correctChoice)}</summary><ul class="sr-choice-list">${q.options.map((x,i)=>`<li><span>${String.fromCharCode(65+i)} · ${h(x)}${i===q.correctChoice?' ✓':''}</span><strong>${number(q.choices[i])}</strong><progress aria-label="${String.fromCharCode(65+i)}" max="${Math.max(1,s.participants)}" value="${q.choices[i]}"></progress></li>`).join('')}</ul></details></li>`).join('')}</ul></div></section>`;
}
