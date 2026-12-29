// Intermission data comes from the player/owner RPC. Never infer correctness from a selection.
export function competitionViews({label, escapeHtml, button, select, option, card, rival}) {
  const number = value => Number.isSafeInteger(value) ? value : 0
  const status = key => label(['correct','wrong','blank'].includes(key) ? key : 'blank')
  const points = n => `${number(n)} ${label('score')}`
  function standings(state) {
    if (!rival || !['intermission','finished'].includes(state.phase) || !Number.isInteger(state.place)) return ''
    const line=(key,n)=>`<div><dt>${label(key)}</dt><dd>${n}</dd></div>`
    const change=state.movement
    return `<dl class="standings">
      ${line('rank',number(state.place))}
      ${line('totalPoints',number(state.totalPoints))}
      ${Number.isSafeInteger(change)?line('rankChange',(change>0?'+':'')+change):''}
      ${state.phase==='intermission' && state.nextGap>0?line('gapLabel',number(state.nextGap)):''}
    </dl>`
  }
  function report(rows) {
    const totals=['correct','wrong','blank'].map(key=>{
      const count=rows.filter(row=>row.status===key).length
      return `<div><span>${status(key)}</span><strong>${count}</strong><progress aria-label="${status(key)}" max="${Math.max(1,rows.length)}" value="${count}"></progress></div>`
    }).join('')
    return `<div class="owner-totals">${totals}</div><ul class="round-report">${rows.map(row=>`<li><strong>${escapeHtml(row.name)}</strong><span class="host-round-status" data-status="${['correct','wrong','blank'].includes(row.status)?row.status:'blank'}">${status(row.status)}</span><b>${points(row.points)}</b></li>`).join('')}</ul>`
  }
  function pause(state,manual,expired,mode,prompt='',television=''){
    const rows=Array.isArray(state.results)?state.results:[]
    const controls=card(`<h1>${escapeHtml(state.title||label('question'))}</h1>
      ${state.pin?`<div class="split"><div><small>PIN</small><div class="pin-display">${escapeHtml(state.pin)}</div>${button("copyPin","copy-pin","secondary")}</div></div>`:""}
      <div class="host-progress"><strong>${label('question')} ${number(state.position)} / ${number(state.total)}</strong><progress max="${Math.max(1,number(state.total))}" value="${number(state.position)}"></progress></div>
      ${prompt?`<div class="question-stage">${prompt}</div>`:''}
      <div class="actions">${button(state.position===state.total?'finish':'next','advance','primary',expired?'':'disabled')}
      ${mode}${button('cancelRoom','close-room','subtle')}</div>
      <p class="muted">${label(manual?'manualMode':'autoMode')} · <span class="pause-time"></span></p>`,'host-controls')
    const roster=card(`<div class="split"><h2 data-rankings tabindex="-1">${label('participants')} · ${rows.length}</h2></div>
      ${television||report(rows)}`,'host-roster host-closed-roster')
    return `<div class="host-room-layout host-closed-layout">${controls}${roster}</div>`
  }
  function history(state,previous){
    if(!Number.isInteger(state.closedThrough)||state.closedThrough<1)return ''
    const current=previous?.position??state.closedThrough
    return card(`<form data-form="question-results">${select('closedQuestion','position',
      Array.from({length:state.closedThrough},(_,i)=>option(String(i+1),label('question')+' '+(i+1),String(current))))}
      <button class="secondary" type="submit">${label('showRound')}</button></form>
      ${previous?`<h3>${label('question')} ${previous.position}</h3>${report(previous.rows)}`:''}`,'round-history')
  }
  return {pause,history,standings}
}
