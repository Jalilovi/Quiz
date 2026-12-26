import './workbench.css'

// A lightweight inline fox and pencil. No scene, textures or additional requests.
const sticker=`<svg aria-hidden="true" class="wb-fox" viewBox="0 0 76 70" fill="none">
 <g transform="rotate(-9 36 35)" stroke-linejoin="round">
 <path d="M8 34 9 6l19 13 13-1L61 6l-1 28 7 9-30 19L3 43Z" stroke="white" stroke-width="7"/>
 <path fill="#ff923a" d="M8 34 9 6l19 13 13-1L61 6l-1 28 7 9-30 19L3 43Z"/>
 <path fill="#7e3650" d="m14 16 10 6-10 6zm41 0-10 6 10 6z"/>
 <path fill="#fff0cf" d="M4 43Q19 26 35 46 50 27 66 43L37 62Z"/>
 <g stroke="#392044" stroke-width="3.5" stroke-linecap="round"><path d="M21 34v3m26-1q4-5 7 0M32 46h7l-3 3z"/></g>
 <path d="M51 59 65 32l8 5-15 26-10 4Z" fill="#ffdb4f" stroke="#492477" stroke-width="2"/>
 <path d="m63 36 8 5" stroke="#f66890" stroke-width="5"/>
 </g></svg>`

export function issue(q){
 if(!q.text.trim() || q.text.length>4000)return 'text'
 const option=q.options.findIndex(x=>!x.trim() || x.length>1000)
 if(option>=0)return 'option-'+option
 if(!Number.isInteger(q.correct)||q.correct<0||q.correct>3)return 'correct'
 if(!Number.isInteger(q.seconds)||q.seconds<5||q.seconds>600)return 'seconds'
 if(q.image){
  if(!/^https:\/\/\S+$/.test(q.image)||q.image.length>2000)return 'image'
  try{new URL(q.image)}catch{return 'image'}
 }
 if(q.explanation?.length>2000)return 'explanation'
}

export function workbench(draft,index,preview,notice,ui){
 const {undo,label:L,escapeHtml:h,button,link,sourceMarkup,promptMarkup,choices,mathText,input,textarea,letters,library,bonus,timed}=ui
 const q=draft.questions[index], total=draft.questions.length
 const nav=draft.questions.map((item,i)=>{
  const ready=!issue(item)
  return `<button type="button" class="wb-index" data-index="${i}" data-drag-question="${i}" draggable="true"
    aria-current="${i===index?'step':'false'}" aria-label="${L('question')} ${i+1} · ${L(ready?'completeItem':'missingItem')} · ${h(item.text.trim().slice(0,65))}">
    <b>${i+1}</b><span>${h(item.text.trim().slice(0,65)||L('question')+' '+(i+1))}</span><i aria-hidden="true">${ready?'✓':'…'}</i></button>`
 }).join('')
 const action=(name,disabled=false)=>button(name,'editor-'+name,'subtle',`data-id="${index}" ${disabled?'disabled':''}`)
 const answer=(letter,i)=>`<div class="wb-option">
    <label class="wb-letter" for="wb-a${i}">${letter}</label>
    <textarea id="wb-a${i}" name="option-${i}" required maxlength="1000" rows="2" placeholder="${L('optionHint')} ${letter}">${h(q.options[i])}</textarea>
    <label class="wb-check" title="${L('correct')} · ${letter}">
      <input type="radio" name="correct" aria-label="${L('correct')} ${letter}" value="${i}" ${q.correct===i?'checked':''}>
      <span aria-hidden="true">✓</span>
    </label></div>`
 const body=`  <div class="wb-body">
   <aside>
    <nav aria-label="${L('question')}" class="wb-nav">${nav}</nav>
    ${button('add','editor-add','secondary',`aria-keyshortcuts="Control+Enter Meta+Enter" ${total>=100?'disabled':''}`)}
   </aside>
   <section class="wb-paper" data-question="${index}">
    <div class="wb-line"><h2>${L('question')} ${index+1} <span>/ ${total}</span></h2>
    ${preview?'':`<label class="wb-clock">${L('seconds')}<input name="seconds" type="number" min="5" max="600" required value="${h(q.seconds)}"></label>`}</div>
    ${preview?promptMarkup(q)+choices(q,q.correct,'ignore',true)+(q.explanation?`<p>${mathText(q.explanation)}</p>`:''):`
    <div class="wb-fields">
     ${sourceMarkup(q)}
     <textarea name="text" required rows="3" maxlength="4000" aria-label="${L('question')}" placeholder="${L('writeQuestion')}">${h(q.text)}</textarea>
     <div class="wb-tip"><b id="wb-correct">${L('correct')}</b><span>${L('pickTick')}</span></div>
     <div class="wb-options" role="group" aria-labelledby="wb-correct">${letters.map(answer).join('')}</div>
     <details class="wb-more"><summary><span aria-hidden="true" class="wb-plus"></span> ${L('moreQuestion')}</summary>
      ${input('image','image',q.image??'','type="url" pattern="https://.+" maxlength="2000"')}
      ${textarea('explanation','explanation',q.explanation??'','maxlength="2000" rows="2"')}
      ${bonus?`<label><input type="checkbox" name="bonus" ${q.bonus?'checked':''}> ${L('bonus')}</label>`:''}
     </details>
    </div>
    <div class="wb-ops">${action('duplicate',total>=100)}${action('up',!index)}${action('down',index===total-1)}${action('remove',total===1)}</div>`}
    <div class="wb-foot">${undo && total<100?`<button class="secondary" type="button" data-undo-remove>${L('undoRemove')}</button>`:''}${library?button('library','editor-library','subtle'):''}<small>${timed?L('timedMode'):L('classicMode')}</small></div>
   </section>
  </div>`
 if(ui.bodyOnly)return body
 return `<form class="workbench" data-form="editor">
  <div class="wb-bar">
   ${sticker}
   <div class="wb-name">
    <input name="title" aria-label="${L('title')}" required maxlength="100" placeholder="${L('title')}" value="${h(draft.title)}">
    <small role="status" data-autosave>${notice?L(notice):L(draft.id?'edit':'newQuiz')}</small>
   </div>
   <div class="wb-tools">${link('openRoom','create-room','button subtle')}
    ${button(preview?'edit':'preview','editor-preview','secondary')}
    ${preview?'':`<button type="submit" class="primary">${L('save')}</button>`}</div>
  </div>
  <p role="alert" class="editor-warning" hidden></p>
  ${body}
 </form>`
}
