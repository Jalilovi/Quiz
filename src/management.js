export const managementWords={
 management:['İdarəetmə','Yönetim','მართვა'],
 allRooms:['Otaqlar','Odalar','ოთახები'],
 allQuizzes:['Quizlər','Quizler','ვიქტორინები'],
 manageLobby:['Gözləmə','Bekleme','მოლოდინი'],
 manageLive:['Canlı','Canlı','მიმდინარე'],
 manageDone:['Bitib','Tamamlandı','დასრულდა'],
 manageClosed:['Bağlı','Kapalı','დახურული'],
 manageReload:['Yenilə','Yenile','განახლება'],
 manageConfirm:['Bu gözləmə otağı bağlansın? İştirakçılar çıxarılacaq.','Bu bekleme odası kapatılsın mı? Katılımcılar odadan çıkarılacak.','დაიხუროს მოსაცდელი ოთახი? მონაწილეები დატოვებენ ოთახს.'],
 manageEmpty:['Hələ qeyd yoxdur.','Henüz kayıt yok.','ჩანაწერი ჯერ არ არის.']
}
export function managementView(data,{label,link,button,escapeHtml,language}){
 const rooms=data.section==='rooms'
 const key=rooms?'allRooms':'allQuizzes'
 const phases={lobby:'manageLobby',question:'manageLive',finished:'manageDone',closed:'manageClosed'}
 const date=new Intl.DateTimeFormat(language,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 const rows=data.items.map(item=>{
   const ref=escapeHtml(rooms?item.id.slice(-8):item.ref)
   const when=date.format(new Date(rooms?item.created_at:item.updated_at))
   const status=rooms?label(phases[item.phase])+' · '+label('participants')+' '+Number(item.players):''
   const close=rooms && item.phase==='lobby' ? button('cancelRoom','management-close','subtle','data-id="'+escapeHtml(item.id)+'"'):''
   return `<li><div><strong>#${ref}</strong> <time>${when}</time><div>${status}${rooms?' · ':''}${label('question')} ${rooms?Number(item.position)+'/':''}${Number(item.size)}</div></div>${close}</li>`
 }).join('')
 const tab=(name,section)=>`<a href="#/management/${section}-0" class="button ${section===data.section?'primary':'secondary'}" ${section===data.section?'aria-current="page"':''}>${label(name)}</a>`
 const next=index=>'management/'+data.section+'-'+index
 return `<section class="management"><div class="actions">${link('panel','panel','button subtle')}${button('manageReload','retry','secondary')}</div>
   <h1>${label('management')}</h1>
   <dl>${[['activeRooms',data.active],['allRooms',data.rooms],['allQuizzes',data.quizzes]].map(([name,n])=>'<div><dt>'+label(name)+'</dt><dd>'+Number(n)+'</dd></div>').join('')}</dl>
   <nav class="actions" aria-label="${label('management')}">${tab('allRooms','rooms')}${tab('allQuizzes','quizzes')}</nav>
   <ul class="entries" aria-label="${label(key)}">${rows||'<li>'+label('manageEmpty')+'</li>'}</ul>
   <div class="actions">${data.index?link('previous',next(data.index-1),'button secondary'):''}<strong>${data.index+1}</strong>${data.more?link('next',next(data.index+1),'button secondary'):''}</div></section>`
}
