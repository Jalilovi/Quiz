// History belongs to a single editing session. No persistence of old revisions.
export function editHistory(draft,index=0){
 const past=[],future=[]
 let current={text:JSON.stringify(draft),index},last='',at=0
 function separate(i){current.index=i;last=''}
 function record(data,i,field='',now=Date.now()){
  const text=JSON.stringify(data)
  if(text===current.text)return
  if(!field || last!==field || now-at>850)past.push(current)
  current={text,index:i}
  last=field;at=now;future.length=0
  let size=0
  for(let k=past.length-1;k>=0;k--){
   size+=past[k].text.length
   if(size>2000000 || past.length-k>24){past.splice(0,k+1);break}
  }
 }
 function step(redo=false){
  const from=redo?future:past
  if(!from.length)return
  ;(redo?past:future).push(current)
  current=from.pop()
  last=''
  return {draft:JSON.parse(current.text),index:current.index}
 }
 return {separate,record,step,get undo(){return !!past.length},get redo(){return !!future.length}}
}

function pick(item,keys){
 return Object.fromEntries(keys.filter(k=>Object.hasOwn(item,k)).map(k=>[k,item[k]]))
}
export function quizContent({title,questions}){
 return structuredClone({title,questions:questions.map(q=>{
  const item=pick(q,['text','options','correct','seconds','explanation','image','bonus'])
  if(q.source)item.source=pick(q.source,['id','kind','url','year','variant','number','language','originalLanguage'])
  return item
 })})
}
export function copyQuiz(draft,suffix){
 const copy=quizContent(draft)
 copy.title=(Array.from(copy.title).slice(0,97-suffix.length).join('').trimEnd()+' · '+suffix).replace(/^ · /,'')
 return copy
}
export function backupQuiz(draft){
 const content={format:'quizoo-quiz',version:1,...quizContent(draft)}
 const url=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'}))
 const a=document.createElement('a')
 a.href=url
 a.download='quizoo-'+(content.title.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,65)||'quiz')+'.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(url),10000)
}

export const editorWords={
 wbUndo:['Geri al','Geri al','გაუქმება'],
 wbRedo:['Təkrarla','Yinele','გამეორება'],
 wbTools:['Alətlər','Araçlar','ხელსაწყოები'],
 wbApply:['Bu müddəti bütün suallara tətbiq et','Bu süreyi tüm sorulara uygula','ეს დრო ყველა კითხვას მიუსადაგე'],
 wbDone:['Müddət bütün suallara tətbiq edildi','Süre tüm sorulara uygulandı','დრო ყველა კითხვაზე გავრცელდა'],
 wbCopy:['Quizdən surət çıxar','Quizi kopyala','ვიქტორინის ასლის შექმნა'],
 wbSuffix:['Surət','Kopya','ასლი'],
 wbBackup:['JSON yüklə','JSON indir','JSON ჩამოტვირთე'],
 wbPrivate:['Yedəkdə düzgün cavablar var.','Yedek doğru cevapları içerir.','ასლი შეიცავს სწორ პასუხებს.'],
 wbPosition:['Yeni sıra','Yeni sıra','ახალი პოზიცია'],
 wbMove:['Yerini dəyiş','Taşı','გადატანა'],
 wbHost:['Aparıcı','Oda sahibi','წამყვანი'],
 wbPlayer:['Oyunçu','Oyuncu','მოთამაშე'],
 wbReveal:['Cavabı göstər','Cevabı göster','პასუხის ჩვენება'],
 wbHide:['Cavabı gizlət','Cevabı gizle','პასუხის დამალვა'],
 wbLocal:['Yerli önizləmə · Bal hesablanmır','Yerel önizleme · Puan hesaplanmaz','ადგილობრივი გადახედვა · ქულა არ ითვლება'],
 wbImage:['Xarici şəkil yüklənmir','Dış görsel yüklenmez','გარე სურათი არ იტვირთება'],
 wbWaiting:['Seçimin qeydə alındı','Seçimin işaretlendi','არჩევანი მონიშნულია']
}

export function utilityBar({label:L,history}){
 const btn=(key,enabled=true)=>`<button type="button" class="subtle" data-wb="${key}" ${enabled?'':'disabled'}>${L(key)}</button>`
 return `<div class="wb-utility">
  ${btn('wbUndo',history.undo)}${btn('wbRedo',history.redo)}
  <details class="wb-menu"><summary>${L('wbTools')}</summary>
   <div>${btn('wbApply')}${btn('wbCopy')}${btn('wbBackup')}<small>${L('wbPrivate')}</small></div>
  </details>
 </div>`
}
export function localPreview(q,{label:L,previewState:s,mathText,choices,letters}){
 const reveal=s.reveal,host=s.host
 const mode=(key,pressed)=>`<button type="button" data-wb="${key}" class="${pressed?'primary':'secondary'}" aria-pressed="${pressed}">${L(key)}</button>`
 // Never construct an external image, source link, live answer action or answer key before reveal.
 const visible={options:q.options}
 return `<div class="wb-demo">
   <div class="wb-modes">${mode('wbPlayer',!host)}${mode('wbHost',host)}</div>
   <small>${L('wbLocal')} · ${Number(q.seconds)} ${L('seconds')}</small>
   <div class="prompt">${mathText(q.text)}</div>
   ${q.image?'<small>'+L('wbImage')+'</small>':''}
   ${host?`<ol class="wb-projection">${q.options.map((o,i)=>`<li><b>${letters[i]}</b> ${mathText(o)}</li>`).join('')}</ol>`:
     choices(visible,s.picked,'wb-pick',reveal)}
   <div role="status">${reveal?`<strong>${L('correct')} · ${letters[q.correct]}</strong><p>${mathText(q.explanation)}</p>`:!host && s.picked!=null?L('wbWaiting'):''}</div>
   <button type="button" class="secondary" data-wb="wbReveal" aria-expanded="${!!reveal}">${L(reveal?'wbHide':'wbReveal')}</button>
 </div>`
}
