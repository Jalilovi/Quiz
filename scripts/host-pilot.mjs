// Local candidate only. Never synthesize privileged functions by rewriting source.
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const path=new URL('../supabase/migrations/',import.meta.url)
const read=file=>readFileSync(file,'utf8').replaceAll('\r\n','\n')
export const base=readdirSync(path).sort().map(f=>read(new URL(f,path))).join('\n')
export const targets=['me','teacher','save','open','advance','close','host_room','feed_allowed','student_room'].map(n=>'quiz_'+n)
function candidate(name){
 const sql=read(new URL('./local-sql/'+name+'.sql',import.meta.url))
 const names=sql.split('\n').filter(line=>line.startsWith('create or replace function public.'))
   .map(line=>line.split('public.')[1].split('(')[0])
 assert.deepEqual(names,targets,name+' must replace each approved RPC exactly once')
 return sql
}
export const pilot=candidate('pilot')
export const rollback=candidate('rollback')
export const timed=read(new URL('./local-sql/timed.sql',import.meta.url))
export const timedRollback=read(new URL('./local-sql/timed-rollback.sql',import.meta.url))
