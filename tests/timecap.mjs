import test from 'node:test'
import assert from 'node:assert/strict'
import {selectDateRange, monthDays, addDays, range, example, empty, responseDays, rank, topThree, sampleWeek, combineWeeks, fromWeeklyJson, fromWeek, perDay} from '../src/model.ts'
import {newRoom, invite, encodeMeeting, openReply, readInvite, seal, randomId} from '../src/links.ts'

const poll = {title:'팀 미팅', dates:['2027-01-04'],start:36,end:40,duration:4,names:[]}
const vote = (name, slots) => ({name,slots,id:randomId(),version:1})

test('date drags fill both endpoints and preserve unrelated selections',()=>{
  const [a,b]=['2027-01-17','2027-01-24']
  const week=range(8).map(n=>addDays(a,n))
  assert.deepEqual(selectDateRange([],a,b),week)
  assert.deepEqual(selectDateRange([a],b,a),week)
  assert.deepEqual(selectDateRange(['2027-01-02',...week],a,b),['2027-01-02'])
  assert.deepEqual(selectDateRange([],'2026-12-31','2027-01-02'),['2026-12-31','2027-01-01','2027-01-02'])
  assert.equal(selectDateRange([],a,'2027-01-31'),null)
  assert.equal(selectDateRange(['2027-01-01'],a,'2027-01-30'),null)
  assert.equal(selectDateRange([],a,'2027-01-30').length,14)
})

test('all seven preset dates appear together across months, leap days and years',()=>{
  for (const start of ['2026-12-31','2027-07-31','2028-02-27','2027-04-26','2027-12-29']) {
    const chosen=range(7).map(i=>addDays(start,i))
    const days=monthDays(chosen.at(-1).slice(0,7),chosen)
    assert.deepEqual(days.filter(day=>chosen.includes(day)),chosen)
    assert.equal(days.length%7,0)
    assert.ok(days.includes(chosen.at(-1).slice(0,7)+'-01'))
  }
  assert.equal(monthDays('2027-08',[])[0],'2027-08-01')
  assert.equal(monthDays('2027-08',['2027-07-31','2027-08-01'])[0],'2027-07-25')
})

test('recommendations show the right people for the full time range',()=>{
  const [result]=rank(poll,[vote('가','1111'),vote('나','1122'),vote('다','1011'),vote('라','1111')])
  assert.deepEqual(result.availableNames,['가','라'])
  assert.deepEqual(result.changes.map(person=>person.name),['나'])
  assert.deepEqual(result.missed,['다'])
})

test('response details separate adjacent states, dates, gaps and midnight',()=>{
  const dates=['2027-01-04','2027-01-05','2027-01-06']
  const days=responseDays({...poll,dates,start:92,end:96},vote('가','011221020000'))
  assert.deepEqual(days,[
    {day:dates[0],intervals:[{start:93,end:95,flexible:false},{start:95,end:96,flexible:true}]},
    {day:dates[1],intervals:[{start:92,end:93,flexible:true},{start:93,end:94,flexible:false},{start:95,end:96,flexible:true}]},
    {day:dates[2],intervals:[]}
  ])
})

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
  assert.deepEqual(best.map(c=>[c.available,c.changes.length,c.cost]),[[5,0,0],[5,0,0],[4,0,0]])
  assert.equal(rank(poll,[]).length,0)
  const alternatives=rank({...poll,end:44},[vote('가','11111111'),vote('나','22222111')])
  assert.equal(alternatives[0].start,40)
})

test('Imported timetable minutes are rounded outwards and applied on matching weekdays only',()=>{
  const schedule=fromWeeklyJson({lecture_list:[{course_title:'private',class_time_json:[{day:0,startMinute:550,endMinute:586}]}]})
  assert.equal(fromWeek({...poll,dates:['2027-01-04','2027-01-05']},schedule),'00001111')
  assert.throws(()=>fromWeeklyJson({lecture_list:[]}))
  assert.throws(()=>fromWeeklyJson([{class_time_json:[{day:10,startMinute:90,endMinute:10}]}]))
})

test('image sampler ignores white background and detects colored cells',()=>{
  const width=200
  const pixels=new Uint8ClampedArray(width*64*4).fill(255)
  for(let y=0;y<32;y++)for(let x=40;x<80;x++) pixels[4*(y*width+x)]=90
  const result=sampleWeek(pixels,width,5,9,10)
  assert.equal(result.slice(perDay+36,perDay+40),'1100')
  assert.equal(result.split('1').length,3)
})

test('only the host can decrypt the submitted response',async()=>{
  const room=await newRoom(poll)
  const meeting=readInvite(Buffer.from(JSON.stringify(room.meeting)).toString('base64url'))
  const v=vote('민지','1210')
  const hash=await seal(meeting,v)
  assert.ok(!hash.includes('민지'))
  assert.deepEqual(await openReply(room,hash),v)
  await assert.rejects(openReply({meeting,votes:[]},hash))
  await assert.rejects(openReply({...room,key:(await newRoom(poll)).key},hash))
  await assert.rejects(openReply(room,hash.slice(0,-3)+'+++'))
  assert.throws(()=>readInvite('invalid'))
})

test('largest supported grids stay compact and restore completely',async()=>{
  const room=await newRoom({...poll,dates:Array.from({length:14},(_,i)=>'2027-02-'+String(i+1).padStart(2,'0')),start:0,end:96})
  const v=vote('test',empty(room.meeting).replace(/000/g,'210'))
  const code=await seal(room.meeting,v)
  assert.ok(code.length<1000)
  assert.deepEqual(await openReply(room,code),v)
})

import {lookup, watch, publish, submit, seatId} from '../src/sync.ts'

function memoryDatabase() {
  const polls = new Map()
  const rows = new Map()
  const listeners = new Set()
  const notify = () => listeners.forEach(fn=>fn([...rows.values()]))
  return {rows, notify, client(user) {
    return {
      create:async (m,seats)=>polls.set(m.id,{info:encodeMeeting(m),owner:user,seats}),
      lookup:async id=>polls.get(id)?.info,
      submit:async (id,answer)=>{
        const {seat}=answer
        const seats=polls.get(id).seats
        const old=rows.get(seat)
        if(seats.length&&!seats.includes(seat))throw Error('unknown seat')
        if(old && (old.author!==user || old.version>=answer.version))throw Error('forbidden')
        rows.set(seat,{...answer,author:user})
        notify()
      },
      subscribe:(id,fn)=>{
        assert.equal(polls.get(id).owner,user)
        listeners.add(fn)
        notify()
        return ()=>listeners.delete(fn)
      }
    }
  }}
}

test('one short invitation for two guests, live updates and reload',async()=>{
  const db=memoryDatabase()
  const host=db.client('host'),a=db.client('a'),b=db.client('b')
  const room=await newRoom({...poll,names:['민지','지우']})
  await publish(room.meeting,host)
  globalThis.location={href:'https://jhp0505.github.io/TimeCap/'}
  const url=invite(room.meeting)
  assert.match(url,/^https:\/\/jhp0505.github.io\/TimeCap\/#join\/[\w-]{16}$/)
  const id=url.split('/').at(-1)
  const m=await lookup(id,a)
  assert.deepEqual(m,await lookup(id,b))
  const first=vote('민지','1111')
  const second=vote('지우','2111')
  let stop
  const initial = new Promise((resolve,reject)=>{
    stop=watch(room,host,rows=>{if(rows.length===2)resolve(rows)},reject)
  })
  await Promise.all([submit(m,first,a),submit(m,second,b)])
  const rows=await initial
  const [match]=rank(m,rows)
  assert.equal(match.available,1)
  assert.equal(match.cost,15)
  assert.equal(JSON.stringify([...db.rows.values()]).includes('민지'),false)
  await assert.rejects(submit(m,{...first,version:2},b),/forbidden/)
  await assert.rejects(submit(m,vote('익명','1111'),b),/unknown seat/)
  stop()
  await submit(m,{...second,version:2,slots:'1111'},b)
  const updated=await new Promise((resolve,reject)=>{stop=watch(room,host,resolve,reject)})
  assert.equal(updated.length,2)
  assert.equal(rank(m,updated)[0].available,2)
  stop()
})

test('an unreadable response does not hide valid votes',async()=>{
  const db=memoryDatabase()
  const host=db.client('host')
  const room=await newRoom(poll)
  await publish(room.meeting,host)
  await submit(room.meeting,vote('지우','1111'),db.client('a'))
  db.rows.set('broken',{cipher:'broken',version:1,seat:'broken'})
  let stop
  const result=await new Promise((resolve,reject)=>{
    stop=watch(room,host,(votes,count)=>resolve([votes.length,count]),reject)
  })
  stop()
  assert.deepEqual(result,[1,1])
  assert.equal(await seatId('room','가'),await seatId('room','가'.normalize('NFD')))
})

test('weekly editor maps late nights to the next calendar day without losing old data',async()=>{
  const {calendarSlot,weekRows,weekStart,weekEnd,emptyWeek}=await import('../src/model.ts')
  assert.deepEqual([weekStart,weekEnd,weekRows],[28,104,76])
  assert.equal(calendarSlot(0),28)
  assert.equal(calendarSlot(8),36)
  assert.equal(calendarSlot(67),95)
  assert.equal(calendarSlot(68),96)
  assert.equal(calendarSlot(75),103)
  assert.equal(calendarSlot(6*weekRows+68),0)
  assert.equal(calendarSlot(7*weekRows-1),7)
  const indices=Array.from({length:7*weekRows},(_,i)=>calendarSlot(i))
  assert.equal(new Set(indices).size,indices.length)
  const week=emptyWeek().split('')
  for(const i of [67,68,69,6*weekRows+68])week[calendarSlot(i)]='1'
  assert.equal(fromWeek({...poll,start:0,end:4,dates:['2027-01-04','2027-01-05']},week.join('')),'01110011')
})

test('flexible invitations show continuous windows and never cross days',async()=>{
  const m={...poll,duration:0,end:44,dates:[...poll.dates,'2027-01-05']}
  const room=await newRoom(m)
  assert.deepEqual(readInvite(encodeMeeting(room.meeting)),room.meeting)
  assert.throws(()=>readInvite(encodeMeeting({...room.meeting,end:m.start})))
  const items=rank(m,[vote('가','1111111111111100'),vote('나','1111111111111100')])
  assert.deepEqual(items.map(c=>[c.day,c.start,c.end]),[[m.dates[0],36,44],[m.dates[1],36,42]])
})

test('equal counts with different names are not combined, and short overlaps remain visible',()=>{
  const items=rank({...poll,duration:0},[vote('가','1100'),vote('나','0111')])
  assert.deepEqual(items.map(c=>[c.start,c.end,c.missed]),[[37,38,[]],[37,40,['가']],[36,38,['나']]])
  const flexible=rank({...poll,duration:0},[vote('가','1111'),vote('나','2111')])
  assert.deepEqual(flexible.map(c=>[c.start,c.end,c.available,c.cost]),[[37,40,2,0],[36,40,1,15]])
})

test('SNUTT v2 and web timetable data preserve the same weekly slots as v1',()=>{
  const times=[{day:6,startMinute:555,endMinute:610},{day:0,startMinute:540,endMinute:600}]
  const v1=fromWeeklyJson({lecture_list:[{class_time_json:times}]})
  const v2=fromWeeklyJson({lectures:[{classPlaceAndTimes:[]},{classPlaceAndTimes:times}]})
  const web=fromWeeklyJson({lectures:[{classTimes:times}]})
  assert.equal(v2,v1)
  assert.equal(web,v1)
  assert.equal(v2.slice(6*perDay+36,6*perDay+42),'011110')
  assert.throws(()=>fromWeeklyJson({lectures:[{classPlaceAndTimes:[{day:7,startMinute:0,endMinute:60}]}]}))
})

test('adding a timetable keeps personal blocks and counts overlaps once',()=>{
  const original=fromWeeklyJson([{classTimes:[{day:0,startMinute:540,endMinute:600}]}])
  const imported=fromWeeklyJson([{classTimes:[{day:0,startMinute:570,endMinute:660}]}])
  const combined=combineWeeks(original,imported)
  assert.equal(combined.slice(35,45),'0111111110')
  assert.equal(combineWeeks(combined,imported),combined)
  assert.equal(original.slice(36,44),'11110000')
})
