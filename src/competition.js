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
    return `<div class="owner-totals">${totals}</div><ul class="round-report">${rows.map(row=>`<li><strong>${escapeHtml(row.name)}</strong><span>${status(row.status)}</span><b>${points(row.points)}</b></li>`).join('')}</ul>`
  }
  function pause(state,manual,expired,mode){
    return card(`<h1>${label('question')} ${number(state.position)} / ${number(state.total)}</h1>
      <div class="actions">${button(state.position===state.total?'finish':'next','advance','primary',expired?'':'disabled')}
      ${mode}${button('cancelRoom','close-room','subtle')}</div>
      <p class="muted">${label(manual?'manualMode':'autoMode')} · <span class="pause-time"></span></p>
      ${report(state.results)}`,'round-owner')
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
