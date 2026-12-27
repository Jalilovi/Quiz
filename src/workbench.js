import './workbench.css'
import './editor-kit.css'
import {utilityBar,localPreview} from './editor-kit.js'

const symbols={
 add:'M12 5v14M5 12h14',
 remove:'M6 6l12 12M18 6 6 18',
 duplicate:'M9 9h11v12H9zM15 6V3H4v12h2',
 up:'M4 4h16M7 14l5-5 5 5M12 10v10',
 down:'M4 20h16M7 10l5 5 5-5M12 14V4',
 openRoom:'M10 3h9v18h-9M4 5l9-2v18l-9-2ZM10 12h.1',
 preview:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 edit:'M4 16 16 4l4 4L8 20H4ZM13 7l4 4',
}
const icon=name=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[name]}"/></svg>`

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
 const {undo,label:L,escapeHtml:h,sourceMarkup,input,textarea,letters,bonus,timed}=ui
 const q=draft.questions[index], total=draft.questions.length
 const nav=draft.questions.map((item,i)=>{
  const ready=!issue(item)
  return `<button type="button" class="wb-index" data-index="${i}" data-drag-question="${i}" draggable="${!preview}"
    aria-current="${i===index?'step':'false'}" aria-label="${L('question')} ${i+1} · ${L(ready?'completeItem':'missingItem')} · ${h(item.text.trim().slice(0,65))}">
    <b>${i+1}</b><span>${h(item.text.trim().slice(0,65)||L('question')+' '+(i+1))}</span><i aria-hidden="true">${ready?'✓':'…'}</i></button>`
 }).join('')
 const tool=name=>`${icon(name)}<span>${L(name)}</span>`
 const action=(name,disabled=false)=>`<button type="button" class="${name==='add'?'secondary':'subtle'}" data-action="editor-${name}"
   data-id="${index}" aria-label="${L(name)}" title="${L(name)}" ${name==='add'?'aria-keyshortcuts="Control+Enter Meta+Enter"':''}
   ${disabled?'disabled':''}>${tool(name)}</button>`
 const toggle=preview?'edit':'preview'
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
    ${preview?'':action('add',total>=100)}
   </aside>
   <section class="wb-paper" data-question="${index}">
    <div class="wb-line"><h2>${L('question')} ${index+1} <span>/ ${total}</span></h2>
    ${preview?'':`<label class="wb-clock">${L('seconds')}<input name="seconds" type="number" min="5" max="600" required value="${h(q.seconds)}"></label>${action('remove',total===1)}`}</div>
    ${preview?localPreview(q,ui):`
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
    <div class="wb-ops">${action('duplicate',total>=100)}${action('up',!index)}${action('down',index===total-1)}
     ${total>1?`<div class="wb-move"><label for="wb-place">${L('wbPosition')}</label>
      <select id="wb-place">${draft.questions.map((_,i)=>`<option value="${i+1}" ${index===i?'selected':''}>${i+1}</option>`).join('')}</select>
      <button type="button" class="secondary" data-wb="wbMove">${L('wbMove')}</button></div>`:''}</div>`}
    <div class="wb-foot">${!preview && undo && total<100?`<button class="secondary" type="button" data-undo-remove>${L('undoRemove')}</button>`:''}${preview?'':`<small>${timed?L('timedMode'):L('classicMode')}</small>`}</div>
   </section>
  </div>`
 if(ui.bodyOnly)return body
 return `<form class="workbench" data-form="editor">
  <div class="wb-bar">
   <div class="wb-name">
    <input name="title" ${preview?'readonly':''} aria-label="${L('title')}" required maxlength="100" placeholder="${L('title')}" value="${h(draft.title)}">
    <small role="status" data-autosave>${notice?L(notice):L(draft.id?'edit':'newQuiz')}</small>
   </div>
   <div class="wb-tools">${preview?'':`<a class="button subtle" href="#/create-room" aria-label="${L('openRoom')}" title="${L('openRoom')}">${tool('openRoom')}</a>`}
    <button type="button" class="secondary" data-action="editor-preview" aria-label="${L(toggle)}" title="${L(toggle)}">${tool(toggle)}</button>
    ${preview?'':`<button type="submit" class="primary">${L('save')}</button>`}</div>
  </div>
  ${preview?'':utilityBar(ui)}
  <p role="alert" class="editor-warning" hidden></p>
  ${body}
 </form>`
}
