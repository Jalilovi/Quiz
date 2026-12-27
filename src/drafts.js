// Each revision belongs to one account on this browser. Never use a title as an ID.
export function draftShelf(uid) {
  const prefix = 'quiz-v3-drafts:' + uid + ':'
  const legacy = 'quiz-v3-draft:' + uid
  const importPrefix='quiz-v3-import:'+uid+':'
  const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
  const validHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
  const fresh = () => ({id: crypto.randomUUID(), raw: null})
  function importManifest(token,cache){
    if(!uuid(token))return null
    if(cache?.has(token))return cache.get(token)
    let entry=null
    try{
      const raw=localStorage.getItem(importPrefix+token)
      const m=raw&&JSON.parse(raw)
      if(m?.version===1 && m.token===token && validHash(m.fingerprint)
        && ['pending','committed'].includes(m.state) && Array.isArray(m.ids)
        && m.ids.length>=1 && m.ids.length<=250 && m.ids.every(uuid)
        && new Set(m.ids).size===m.ids.length)
        entry={raw,...m,idSet:new Set(m.ids)}
    }catch{}
    cache?.set(token,entry)
    return entry
  }
  function read(id,cache) {
    const raw = localStorage.getItem(prefix + id)
    if (!raw) return null
    const {data, time, importToken} = JSON.parse(raw)
    if(importToken!==undefined){
      const manifest=importManifest(importToken,cache)
      if(manifest?.state!=='committed'||!manifest.idSet.has(id))return null
    }
    validate(data)
    return {id, raw, data, time}
  }
  function validate(data) {
    if (typeof data?.title !== 'string' || !Array.isArray(data.questions) ||
        !data.questions.every(q => typeof q?.text === 'string' && Array.isArray(q.options) &&
          q.options.length === 4 && q.options.every(o => typeof o === 'string'))) throw Error('Invalid draft')
  }
  function write(ref, data) {
    validate(data)
    // Fork if another tab changed the saved revision.
    if (localStorage.getItem(prefix + ref.id) !== ref.raw) ref = fresh()
    const raw = JSON.stringify({time:Date.now(), data})
    localStorage.setItem(prefix + ref.id, raw)
    return {id:ref.id, raw}
  }
  function list() {
    const entries = []
    let error = false
    try {
      const old = sessionStorage.getItem(legacy)
      if (old) {
        write(fresh(), JSON.parse(old))
        sessionStorage.removeItem(legacy)
      }
    } catch { error = true }
    try {
      const manifests=new Map()
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue
        try {
          const entry = read(key.slice(prefix.length),manifests)
          if (entry) entries.push(entry)
        } catch { error = true }
      }
    } catch { error = true }
    return {entries:entries.sort((a,b)=>b.time-a.time), error}
  }
  function remove(ref) {
    if (ref.raw && localStorage.getItem(prefix + ref.id) === ref.raw)
      localStorage.removeItem(prefix + ref.id)
  }
  // Caller holds a per-account Web Lock across each import. A draft tagged
  // with an uncommitted transaction is deliberately invisible, even after
  // navigation, a killed process, or a browser crash before commit.
  function recoverImports(){
    const found=[]
    for(const key of Object.keys(localStorage)){
      if(!key.startsWith(importPrefix))continue
      const token=key.slice(importPrefix.length)
      const m=importManifest(token)
      if(!m)continue // Never delete unknown/malformed legacy storage.
      if(m.state==='committed'){
        if(m.ids.some(id=>localStorage.getItem(prefix+id)!==null))found.push(m)
        else if(localStorage.getItem(key)===m.raw)localStorage.removeItem(key)
        continue
      }
      for(const id of m.ids){
        const draftKey=prefix+id
        const raw=localStorage.getItem(draftKey)
        if(raw&&JSON.parse(raw).importToken===token)localStorage.removeItem(draftKey)
      }
      if(localStorage.getItem(key)===m.raw)localStorage.removeItem(key)
    }
    return found
  }
  async function importBatch(items,{fingerprint,isCurrent=()=>true,yieldControl=()=>Promise.resolve()}={}){
    if(!Array.isArray(items)||items.length<1||items.length>250||!validHash(fingerprint))throw Error('Invalid import')
    items.forEach(validate)
    if(!isCurrent())throw Error('Import canceled')
    const prior=recoverImports()
    if(prior.some(m=>m.fingerprint===fingerprint))return {count:0,duplicate:true}
    const existing=list()
    if(existing.error||existing.entries.length+items.length>250)throw Error('Storage unavailable or full')
    const token=crypto.randomUUID(),ids=items.map(()=>crypto.randomUUID())
    const key=importPrefix+token
    const manifest={version:1,token,fingerprint,ids,state:'pending'}
    const pending=JSON.stringify(manifest),writes=[]
    try{
      localStorage.setItem(key,pending)
      for(let i=0;i<items.length;i++){
        if(!isCurrent()||localStorage.getItem(key)!==pending)throw Error('Import canceled')
        const draftKey=prefix+ids[i]
        const raw=JSON.stringify({time:Date.now(),data:items[i],importToken:token})
        if(localStorage.getItem(draftKey)!==null)throw Error('Draft collision')
        localStorage.setItem(draftKey,raw);writes.push({id:ids[i],raw})
        if((i+1)%10===0)await yieldControl()
      }
      if(!isCurrent()||localStorage.getItem(key)!==pending||writes.some(ref=>localStorage.getItem(prefix+ref.id)!==ref.raw))throw Error('Import canceled')
      localStorage.setItem(key,JSON.stringify({...manifest,state:'committed'}))
      return {count:ids.length,duplicate:false}
    }catch(error){
      // If the browser itself stops, the still-pending journal hides drafts
      // and the next locked import removes them. If cleanup throws, keep the
      // manifest so recovery can retry safely.
      let cleaned=true
      for(const ref of writes)try{remove(ref)}catch{cleaned=false}
      if(cleaned)try{if(localStorage.getItem(key)===pending)localStorage.removeItem(key)}catch{}
      throw error
    }
  }
  return {fresh,read,write,list,remove,importBatch}
}
