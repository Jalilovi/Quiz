// Each revision belongs to one account on this browser. Never use a title as an ID.
export function draftShelf(uid) {
  const prefix = 'quiz-v3-drafts:' + uid + ':'
  const legacy = 'quiz-v3-draft:' + uid
  const fresh = () => ({id: crypto.randomUUID(), raw: null})
  function read(id) {
    const raw = localStorage.getItem(prefix + id)
    if (!raw) return null
    const {data, time} = JSON.parse(raw)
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
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue
        try {
          const entry = read(key.slice(prefix.length))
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
  return {fresh,read,write,list,remove}
}
