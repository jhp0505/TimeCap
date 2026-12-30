import test from 'node:test'
import assert from 'node:assert/strict'
import {example, empty, rank, topThree, sampleWeek, fromSnutt, fromWeek, perDay} from '../src/model.ts'
import {newRoom, merge, openReply, readInvite, seal, randomId} from '../src/links.ts'

const poll = {title:'팀 미팅', dates:['2027-01-04'],start:36,end:40,duration:4,names:[]}
const vote = (name, slots) => ({name,slots,id:randomId(),version:1})

test('one person must be available for the full meeting',()=>{
  assert.deepEqual(rank(poll,[vote('가','1100'),vote('나','0011')]),[])
  const [first] = rank(poll,[vote('가','1121'),vote('나','1210')])
  assert.equal(first.available,0)
  assert.equal(first.cost,15)
  assert.deepEqual(first.missed,['나'])
  assert.deepEqual(first.changes[0].intervals,['09:30–09:45'])
})

test('rank counts first, then negotiable attendees, then minutes',()=>{
  const {meeting,votes}=example()
  const best=topThree(rank(meeting,votes))
  assert.deepEqual(best.map(c=>[c.available,c.changes.length,c.cost]),[[4,1,15],[4,0,0],[3,2,30]])
  assert.equal(rank(poll,[]).length,0)
  const alternatives=rank({...poll,end:44},[vote('가','11111111'),vote('나','22222111')])
  assert.equal(alternatives[0].start,40)
})

test('SNUTT minutes are rounded outwards and applied on matching weekdays only',()=>{
  const schedule=fromSnutt({lecture_list:[{course_title:'private',class_time_json:[{day:0,startMinute:550,endMinute:586}]}]})
  assert.equal(fromWeek({...poll,dates:['2027-01-04','2027-01-05']},schedule),'00001111')
  assert.throws(()=>fromSnutt({lecture_list:[]}))
  assert.throws(()=>fromSnutt([{class_time_json:[{day:10,startMinute:90,endMinute:10}]}]))
})

test('image sampler ignores white background and detects colored cells',()=>{
  const width=200
  const pixels=new Uint8ClampedArray(width*64*4).fill(255)
  for(let y=0;y<32;y++)for(let x=40;x<80;x++) pixels[4*(y*width+x)]=90
  const result=sampleWeek(pixels,width,5,9,10)
  assert.equal(result.slice(perDay+36,perDay+40),'1100')
  assert.equal(result.split('1').length,3)
})

test('invite and response survive a separate browser round trip',async()=>{
  const room=await newRoom(poll)
  const meeting=readInvite(Buffer.from(JSON.stringify(room.meeting)).toString('base64url'))
  const v=vote('민지','1210')
  const hash=await seal(meeting,v)
  assert.ok(!hash.includes('민지'))
  assert.deepEqual(await openReply(room,hash),v)
  await assert.rejects(openReply({meeting,votes:[]},hash))
  await assert.rejects(openReply({...room,key:(await newRoom(poll)).key},hash))
  await assert.rejects(openReply(room,hash.slice(0,-3)+'+++'))
  const updated=merge(room,v)
  assert.throws(()=>merge(updated,v))
  assert.throws(()=>merge(updated,vote('민지','1111')))
  assert.equal(merge(updated,{...v,slots:'1111',version:2}).votes.length,1)
  assert.throws(()=>readInvite('invalid'))
})

test('largest supported grids stay compact and restore completely',async()=>{
  const room=await newRoom({...poll,dates:Array.from({length:14},(_,i)=>'2027-02-'+String(i+1).padStart(2,'0')),start:0,end:96})
  const v=vote('test',empty(room.meeting).replace(/000/g,'210'))
  const code=await seal(room.meeting,v)
  assert.ok(code.length<1000)
  assert.deepEqual(await openReply(room,code),v)
})

test('batch replies from chat use latest versions and reject mixed meetings',async()=>{
  const {collectReplies}=await import('../src/links.ts')
  const host=await newRoom(poll)
  const load=id=>id===host.meeting.id?host:null
  const v=vote('한결','0111')
  const reply=async v=>'https://example.test/#'+await seal(host.meeting,v)
  const first=await reply(v)
  const next=await reply({...v,slots:'2111',version:2})
  const other=await reply(vote('지우','1111'))
  const {result,added}=await collectReplies(['[한결] '+first,next,next,other].join('\n'),load)
  assert.deepEqual(added,['한결','지우'])
  assert.equal(result.votes[0].slots,'2111')
  assert.equal(host.votes.length,0)
  const foreign=await seal((await newRoom(poll)).meeting,v)
  await assert.rejects(collectReplies(first+'\n#'+foreign,load))
  await assert.rejects(collectReplies(other,load,'other'))
  await assert.rejects(collectReplies(next,()=>result))
})
