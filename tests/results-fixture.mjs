import { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { base, pilot } from '../scripts/host-pilot.mjs'
import {enableHosts,fixture,roles, uid, question } from './host-fixture.mjs'

// Produce real RPC responses for the browser without using a remote project.
export async function playFinal() {
  const db = new PGlite()
  const as = n => db.exec('reset role; ' + uid(n,n>=10))
  const rpc = async (name,...args) => (await db.query(
    'select quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args
  )).rows[0].result
  try {
    await db.exec(fixture+base+roles+pilot+enableHosts)
    await as(1)
    const items=Array.from({length:6},(_,i)=>({...question,text:(i+2)+' + 2 = ?',options:[4,5,6,7].map(n=>String(n+i))}))
    const saved=await rpc('save',null,'Riyaziyyat',JSON.stringify(items))
    const room=await rpc('open',saved)
    const pin=(await rpc('host_room',room)).pin
    // Two equal leaders, a player in the middle and a player without a point.
    const answers=[[0,0,0,0,0,0],[0,0,0,0,0,0],[0,0,1,null,0,0],[1,1,1,1,1,1]]
    const players=['Ziya','Tuna','Aylin','Bora']
    for(const [i,name] of players.entries()){
      await as(10+i)
      await rpc('join',pin,name,['book','pen','lamp','book'][i])
    }
    await as(1)
    const lobby=await rpc('host_room',room)
    await rpc('advance',room,0)
    await db.exec("reset role; set quiz.rival='on'; update quiz_private.rooms set starts_at=clock_timestamp()-interval '1 second', ends_at=clock_timestamp()+interval '59 seconds'")
    let active,submitted,host
    for(let pos=1;pos<=6;pos++){
      for(let i=0;i<4;i++){
        await as(10+i)
        if(i===2 && pos===1) active=await rpc('student_room',room)
        const choice=answers[i][pos-1]
        if(choice!==null) await rpc('answer',room,pos,choice)
        if(i===2 && pos===1) submitted=await rpc('student_room',room)
      }
      await as(1)
      if(pos===3) host=await rpc('host_room',room)
      await db.exec("reset role; update quiz_private.rooms set ends_at=clock_timestamp()-interval '1 millisecond'")
      if(pos===4){
        await as(12)
        await assert.rejects(rpc('answer',room,pos,0),/answer_closed/)
      }
      await as(1)
      await rpc('advance',room,pos)
    }
    const podium=await rpc('host_room',room)
    const results=[]
    for(let i=0;i<4;i++){
      await as(10+i)
      results.push(await rpc('student_room',room))
    }
    await as(12)
    const resumed=await rpc('student_room',room)
    await db.exec("set quiz.rival='off'")
    const disabled=await rpc('student_room',room)
    await as(14)
    await assert.rejects(rpc('student_room',room),/forbidden/)
    return {room,lobby,active,submitted,host,podium,results,resumed,disabled}
  }finally{await db.close()}
}
