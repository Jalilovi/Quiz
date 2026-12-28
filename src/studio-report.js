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
 srNoParticipant:['İştirakçı yoxdur','Oyuncu yok','მონაწილეები არ არიან'],
 srCompleted:['Tamamlandı','Tamamlandı','დასრულდა'],
 srAccuracyShort:['Dəqiqlik','Doğruluk','სიზუსტე'],
 srTimeShort:['Orta doğru vaxtı','Ort. doğru süresi','სწორი დრო (საშ.)'],
 srSecondUnit:['san','sn','წმ'],
 srCoverage:['ölçülüb','ölçüldü','გაზომილია'],
 srCoverageFull:['Ölçülmüş düzgün cavabların sayı / bütün düzgün cavablar','Ölçülen doğru cevap sayısı / tüm doğru cevaplar','გაზომილი სწორი პასუხების რაოდენობა / ყველა სწორი პასუხი'],
 srDistribution:['Cavablar','Cevaplar','პასუხები'],
 srMetricsInfo:['Necə hesablanır?','Nasıl hesaplanır?','როგორ ითვლება?'],
 srTimeInfo:['Ortalama vaxt yalnız ölçülmüş düzgün cavablardan hesablanır.','Ortalama süre yalnızca süresi ölçülen doğru cevaplardan hesaplanır.','საშუალო დრო გამოითვლება მხოლოდ გაზომილი სწორი პასუხებიდან.'],
 srQuizooLink:['Quizoo','Quizoo','Quizoo']
};
// Inline vector icons are intentionally tiny and decorative; visible labels or
// accessible descriptions remain on every interactive control and data point.
const iconPaths={
 sessions:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 13h2m4 0h2m-8 4h2m4 0h2"/>',
 external:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m9 15 6-6m-5 0h5v5"/>',
 summary:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 players:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 4a3 3 0 0 1 0 6m4 10v-2a6 6 0 0 0-4-5"/>',
 questions:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>',
 detail:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="m7 8 1 1 2-2m3 1h3M7 15l1 1 2-2m3 1h3"/>',
 score:'<path d="M7 4h10v6a5 5 0 0 1-10 0V4ZM7 6H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 3v5m-4 0h8"/>',
 accuracy:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
 time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 correct:'<path d="m5 12 4 4L19 6"/>',
 wrong:'<path d="m7 7 10 10m0-10L7 17"/>',
 blank:'<path d="M7 12h10"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v6m0-9v.01"/>',
};
const icon=k=>'<svg class="sr-icon" aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+iconPaths[k]+'</svg>';

export function studioReportView(report,{label:L,escapeHtml:h,tab='summary',locale='az',wrongOnly=false,roomId=null}){
 const number=n=>n===null||n===undefined?'—':new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(n);
 const time=n=>n===null?'—':number(n/1000)+' '+L('srSecondUnit');
 const accuracy=(right,total)=>total?number(100*right/total)+'%':'—';
 const labelText=(short,full=short)=>short===full?L(short):`<span aria-hidden="true">${L(short)}</span><span class="sr-only">${L(full)}</span>`;
 const pair=(name,key,value,extra='',fullName=name)=>`<div class="sr-metric"><span class="sr-metric-label">${icon(key)}<span>${labelText(name,fullName)}</span></span><strong>${h(value)}</strong>${extra?'<small class="sr-coverage">'+extra+'</small>':''}</div>`;
 const factIcons={srAccuracy:'accuracy',correct:'correct',wrong:'wrong',blank:'blank',srCorrectTime:'time',score:'score',srAnswered:'detail',srCorrectChoice:'correct',srResponseTime:'time'};
 const shortLabels={srAccuracy:'srAccuracyShort',srCorrectTime:'srTimeShort'};
 const sub=(label,value,extra='')=>`<span data-fact="${label}"><small>${factIcons[label]?icon(factIcons[label]):''}<span>${labelText(shortLabels[label]||label,label)}</span></small><strong>${h(value)}</strong>${extra?'<small class="sr-fact-coverage">'+extra+'</small>':''}</span>`;
 const tabs=[['summary','srOverview'],['players','srPlayers'],['questions','srQuestions']];
 if(report.detail)tabs.push(['detail','srDetail']);
 const buttons=tabs.map(([id,title])=>`<button type="button" class="button ${tab===id?'primary':'secondary'}" data-action="studio-report-tab" data-id="${id}" aria-pressed="${tab===id}">${icon(id)}<span>${L(title)}</span></button>`).join('');
 const s=report.summary,n=report.totalQuestions;
 const legacyLink=validStudioRoomId(roomId)?`<a class="sr-legacy-link" href="https://quizoo.sezarlabs.com/#/host/${roomId}" rel="noreferrer" aria-label="${h(L('srLegacyReport'))}" title="${h(L('srLegacyReport'))}">${icon('external')}<span>${L('srQuizooLink')}</span></a>`:'';
 const heading=`<div class="sr-title"><div class="sr-backlinks"><a class="qs-editor-back" href="#/quiz-studio/sessions">${icon('sessions')}<span>${L('qsSessions')}</span></a>${legacyLink}</div><h1>${h(report.title)}</h1><div class="sr-meta"><span class="sr-completed" title="${h(L('srScope'))}">${icon('correct')}${L('srCompleted')}</span><span>${number(n)} ${L('question')}</span><span class="sr-only">${L('srTitle')}</span></div></div><div class="sr-tabs" role="group" aria-label="${L('srTitle')}">${buttons}</div>`;
 const coverage=p=>`<span title="${h(L('srCoverageFull'))}"><span class="sr-only">${L('srCoverageFull')}: </span>${number(p.measured??p.measuredCorrect)}/${number(p.correct)} ${L('srCoverage')}${p.averageCorrectMs===null?' · '+L('srMissing'):''}</span>`;
 const total=s.correct+s.wrong+s.blank;
 const distribution=['correct','wrong','blank'].map(k=>`<span data-status="${k}" style="--sr-count:${s[k]};" ${s[k]?'':'hidden'}></span>`).join('');
 const distributionLegend=['correct','wrong','blank'].map(k=>`<li data-status="${k}"><span>${icon(k)}${L(k)}</span><strong>${number(s[k])}</strong></li>`).join('');
 if(tab==='summary')return `<section class="sr-shell">${heading}<div class="sr-grid">${pair('srPlayers','players',number(s.participants))}${pair('averageScore','score',number(s.averageScore))}${pair('srAccuracyShort','accuracy',accuracy(s.correct,total),'','srAccuracy')}${pair('srTimeShort','time',time(s.averageCorrectMs),coverage(s),'srCorrectTime')}</div><div class="sr-card sr-distribution"><h2>${L('srDistribution')}</h2><div class="sr-distribution-bar" aria-hidden="true">${distribution}</div><ul class="sr-distribution-legend">${distributionLegend}</ul><details class="sr-info"><summary>${icon('info')}<span>${L('srMetricsInfo')}</span></summary><div><p>${L('srAccuracy')} = ${L('correct')} / (${L('correct')} + ${L('wrong')} + ${L('blank')})</p><p>${L('srTimeInfo')} ${L('srCoverageFull')}.</p></div></details></div></section>`;
 if(tab==='players')return `<section class="sr-shell">${heading}<div class="sr-card"><h2>${L('srPlayers')} · ${number(s.participants)}</h2>${report.players.length?'<ul class="sr-list sr-player-list">'+report.players.map(p=>`<li><div class="sr-player"><strong>#${p.rank} · ${h(p.name)}</strong><b>${number(p.score)} ${L('score')}</b></div><div class="sr-facts">${sub('correct',number(p.correct))}${sub('wrong',number(p.wrong))}${sub('blank',number(p.blank))}${sub('srAccuracy',accuracy(p.correct,n))}${sub('srCorrectTime',time(p.averageCorrectMs),coverage(p))}</div><button type="button" class="button secondary" data-action="studio-report-player" data-id="${p.id}">${icon('detail')}${L('srDetail')}</button></li>`).join('')+'</ul>':'<p>'+L('srNoParticipant')+'</p>'}<div class="sr-pagination">${report.playerOffset>0?'<button class="button secondary" data-action="studio-report-page" data-id="'+(report.playerOffset-100)+'">'+L('srPlayerPrevious')+'</button>':''}${report.playerOffset+report.players.length<s.participants?'<button class="button secondary" data-action="studio-report-page" data-id="'+(report.playerOffset+100)+'">'+L('srPlayerMore')+'</button>':''}</div></div></section>`;
 if(tab==='detail'&&report.detail){
  const d=report.detail,answers=wrongOnly?d.answers.filter(a=>a.status!=='correct'):d.answers;
  const points=d.answers.reduce((sum,a)=>sum+a.points,0),right=d.answers.filter(a=>a.status==='correct').length;
  const filter=`<div class="sr-filters"><button class="button ${wrongOnly?'secondary':'primary'}" data-action="studio-report-filter" data-id="all" aria-pressed="${!wrongOnly}">${icon('detail')}${L('srAllAnswers')}</button><button class="button ${wrongOnly?'primary':'secondary'}" data-action="studio-report-filter" data-id="wrong" aria-pressed="${wrongOnly}">${icon('wrong')}${L('srWrongAnswers')}</button></div>`;
  return `<section class="sr-shell">${heading}<div class="sr-card"><h2 tabindex="-1" data-report-detail>${h(d.name)} · ${L('srDetail')}</h2><div class="sr-facts">${sub('score',number(points))}${sub('srAccuracy',accuracy(right,n))}${sub('correct',number(right))}</div>${filter}${answers.length?'<ul class="sr-list">'+answers.map(a=>{const q=report.questions[a.position-1];return `<li><div class="sr-player"><strong>${a.position}. ${h(q.text)}</strong><b data-status="${a.status}">${L(a.status)} · +${number(a.points)}</b></div><div class="sr-facts">${sub('srAnswered',a.choice===null?'—':String.fromCharCode(65+a.choice)+' · '+q.options[a.choice])}${sub('srCorrectChoice',String.fromCharCode(65+q.correctChoice)+' · '+q.options[q.correctChoice])}${a.status==='correct'?sub('srResponseTime',a.correctMs===null?L('srMissing'):time(a.correctMs)):''}</div></li>`}).join('')+'</ul>':'<p class="sr-note" role="status">'+L('srNoWrong')+'</p>'}</div></section>`;
 }
 return `<section class="sr-shell">${heading}<div class="sr-card"><h2>${L('srQuestions')}</h2><ul class="sr-list sr-question-list">${report.questions.map(q=>`<li><div class="sr-player"><strong>${q.position}. ${h(q.text)}</strong><b>${accuracy(q.correct,s.participants)}</b></div><div class="sr-facts">${sub('correct',number(q.correct))}${sub('wrong',number(q.wrong))}${sub('blank',number(q.blank))}${sub('srCorrectTime',time(q.averageCorrectMs),coverage(q))}</div><details><summary>${icon('detail')}${L('srCorrectChoice')} · ${String.fromCharCode(65+q.correctChoice)}</summary><ul class="sr-choice-list">${q.options.map((x,i)=>`<li><span>${String.fromCharCode(65+i)} · ${h(x)}${i===q.correctChoice?' ✓':''}</span><strong>${number(q.choices[i])}</strong><progress aria-label="${String.fromCharCode(65+i)}" max="${Math.max(1,s.participants)}" value="${q.choices[i]}"></progress></li>`).join('')}</ul></details></li>`).join('')}</ul></div></section>`;
}
