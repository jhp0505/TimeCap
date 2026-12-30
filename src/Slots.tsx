import React, {useRef, useState} from 'react'
import {clock, dateText, empty, emptyWeek, fromWeek, lengthText, range, weekdays, perDay, weekStart, weekEnd, calendarSlot} from './model.ts'
import type {Meeting, Vote} from './model.ts'
import {getRoom, randomId, save} from './links.ts'
import {go, Heading, Icon, Modal} from './ui.tsx'
import {cloud,message,submit as sendVote} from './sync.ts'
import {ImportWeek} from './ImportWeek.tsx'

export function scrollWeekToNine(el:HTMLElement) {
  const rows=el.querySelectorAll<HTMLElement>('.grid-time')
  const nine=rows[9*4-weekStart]
  if(nine)el.scrollTop=nine.getBoundingClientRect().top-rows[0].getBoundingClientRect().top
}

type GridProps = {
  labels:string[], start:number, end:number, value:string, onChange:(value:string)=>void,
  paint:string, week?:boolean
}

function Grid({labels,start,end,value,onChange,paint,week}:GridProps) {
  const [page,setPage]=useState(0)
  const [mobile,setMobile]=useState(()=>window.innerWidth<650)
  React.useEffect(()=>{
    const resize=()=>setMobile(window.innerWidth<650)
    window.addEventListener('resize',resize)
    return ()=>window.removeEventListener('resize',resize)
  },[])
  const count=mobile ? 3 : 7
  const first=Math.min(page,Math.floor((labels.length-1)/count))*count
  const visible=labels.slice(first,first+count)
  const drag=useRef<{start:number,target:string,slots:string[],col:number} | null>(null)
  const height=end-start
  const storageIndex=(i:number)=>week?calendarSlot(i):i
  function apply(i:number) {
    const state=drag.current
    if(!state || Math.floor(i/height)!==state.col) return
    const updated=state.slots.slice()
    for(let k=Math.min(state.start,i);k<=Math.max(state.start,i);k++){
      updated[storageIndex(k)]=state.target
    }
    onChange(updated.join(''))
  }
  function begin(i:number) {
    drag.current={start:i,slots:value.split(''),col:Math.floor(i/height),target:value[storageIndex(i)]===paint?'0':paint}
    apply(i)
  }
  const labelsForState=week?['비어 있음','고정 일정']:['어려움','가능','조정 가능']
  return <>
    {labels.length>count&&<div className="row between pager">
      <button className="icon" disabled={!first} onClick={()=>setPage(first/count-1)} aria-label="앞 날짜"><Icon name="ChevronLeft"/></button>
      {first+1}–{first+visible.length} / {labels.length}
      <button className="icon" disabled={first+count>=labels.length} onClick={()=>setPage(first/count+1)} aria-label="뒤 날짜"><Icon name="ChevronRight"/></button>
    </div>}
    <div className="grid-scroll" key={first} ref={el=>{if(week&&el&&!el.dataset.ready){
      el.dataset.ready='1';scrollWeekToNine(el)
    }}}>
      <div className={'slot-grid'+(week?' weekly':'')} style={{gridTemplateColumns:'58px repeat('+visible.length+', minmax(0,1fr))'}}>
        <div className="grid-head">시간</div>
        {visible.map(d=><div key={d} className="grid-head">{d}</div>)}
        {range(height).map(j=><React.Fragment key={j}>
          <div className={'grid-time'+((start+j)%4===0?' hour':'')}>{week&&start+j===perDay&&<small>다음 날</small>}{clock((start+j)%perDay)}</div>
          {visible.map((label,k)=>{
            const i=(first+k)*height+j
            const slot=value[storageIndex(i)]
            const time=(week&&start+j>=perDay?'다음 날 ':'')+clock((start+j)%perDay)
            return <button key={i} data-index={i} data-state={slot} aria-pressed={slot!=='0'} className={'slot'+((start+j)%4===0?' hour':'')}
              aria-label={label+' '+time+' '+labelsForState[Number(slot)]}
              onPointerDown={e=>{if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);begin(i)}}}
              onPointerMove={e=>{
                if(!drag.current) return
                const target=document.elementFromPoint(e.clientX,e.clientY) as HTMLElement|null
                if(target?.dataset.index) apply(Number(target.dataset.index))
              }}
              onLostPointerCapture={()=>{drag.current=null}}
              onClick={e=>{if(!e.detail){begin(i);drag.current=null}}}
            />
          })}
        </React.Fragment>)}
        {week&&<div className="grid-end">02:00</div>}
      </div>
    </div>
  </>
}

function savedWeek() {
  return localStorage.getItem('timecap.week') || emptyWeek()
}

export function Schedule() {
  const [week,setWeek]=useState(savedWeek)
  const [show,setShow]=useState(false)
  const [saved,setSaved]=useState(false)
  const [error,setError]=useState('')
  const [old,setOld]=useState('')
  function update(value:string) {
    setSaved(false)
    setWeek(value)
  }
  function replace(value:string) {
    setOld(week)
    update(value)
    setShow(false)
  }
  return <>
    <Heading title="내 시간표" sub="매주 반복되는 수업과 일정을 표시해 두면 응답할 때 자동으로 제외해요.">
      <button className="secondary" onClick={()=>setShow(true)}><Icon name="ImageUp"/>SNUTT 가져오기</button>
    </Heading>
    <section className="panel editor">
      <div className="row between wrap"><h2>고정 일정 <span className="count">{lengthText(week.split('1').length-1)||'0분'}</span></h2>
        <div className="row">
          {old&&<button className="quiet" onClick={()=>{update(old);setOld('')}}>되돌리기</button>}
          {week.includes('1')&&<button className="quiet" onClick={()=>replace(emptyWeek())}>일정 모두 지우기</button>}
        </div>
      </div>
      <p>07:00–다음 날 02:00 · 탭하거나 드래그해 선택하세요. 왼쪽 시간 눈금에서 스크롤할 수 있어요.</p>
      <Grid labels={Array.from(weekdays)} start={weekStart} end={weekEnd} paint="1" value={week} onChange={update} week/>
      <div className="bottom row between wrap">
        <span className="muted row"><Icon name="LockKeyhole" size={15}/>이 브라우저에만 저장돼요.</span>
        <button className="primary" onClick={()=>{
          try { localStorage.setItem('timecap.week',week);setSaved(true);setError('') }
          catch{setError('저장 공간을 확인해 주세요.')}
        }}><Icon name={saved?'Check':'Save'}/>{saved?'저장 완료':'시간표 저장'}</button>
      </div>
      {error&&<p role="alert">{error}</p>}
    </section>
    {show&&<ImportWeek close={()=>setShow(false)} apply={replace}/>}
  </>
}

export function Participate({meeting:m}:{meeting:Meeting}) {
  const local=getRoom(m.id)
  const mine=local?.mine
  const weekly=savedWeek()
  const [name,setName]=useState(mine?.name||(!m.names.length?localStorage.getItem('timecap.name'):'')||'')
  const [value,setValue]=useState(mine?.slots??(weekly.includes('1')?fromWeek(m,weekly):empty(m)))
  const [paint,setPaint]=useState('1')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [sent,setSent]=useState(false)
  const [confirm,setConfirm]=useState(false)
  async function submit() {
    const clean=name.trim()
    if(!clean) return setError('참여할 이름을 선택하거나 입력해 주세요.')
    if(!/[12]/.test(value)&&!confirm) return setConfirm(true)
    setBusy(true)
    setError('')
    try {
      const room=getRoom(m.id)??{meeting:m,votes:[]}
      if (JSON.stringify(room.meeting)!==JSON.stringify(m)) throw new Error('기존 모임과 다른 정보가 담긴 링크예요.')
      const vote:Vote={name:clean,slots:value,id:room.mine?.id||randomId(),version:(room.mine?.version??0)+1}
      await sendVote(m,vote,await cloud())
      const current=getRoom(m.id)??room
      save({...current,mine:vote})
      if(room.key) go('room/'+m.id)
      else setSent(true)
      localStorage.setItem('timecap.name',clean)
    } catch(e) { setError(message(e)) }
    finally { setBusy(false);setConfirm(false) }
  }
  if(sent)return <section className="panel empty">
    <Icon name="CheckCircle2" size={42}/><h2>응답을 저장했어요</h2>
    <p>{m.title} 모임에 반영됐어요. 같은 링크에서 다시 수정할 수 있어요.</p>
    <div className="row"><button className="secondary" onClick={()=>setSent(false)}>내 응답 수정</button>
    <button className="primary" onClick={()=>go('list')}>내 모임으로</button></div>
  </section>
  return <>
    <Heading title={m.title} sub={(m.duration?lengthText(m.duration)+' 모임  /  ':'')+m.dates.length+'일 중 선택  /  한국 시간'}/>
    <section className="panel editor">
      {m.names.length?<div className="name-choices row wrap">{m.names.map(n=><button key={n} aria-pressed={name===n}
        disabled={!!mine&&mine.name!==n} onClick={()=>setName(n)}>{n}</button>)}</div>:
        <label className="name">참여 이름<input readOnly={!!mine} placeholder="이름 또는 닉네임" maxLength={16} value={name} onChange={e=>setName(e.target.value)}/></label>}
      <div className="row between wrap tools">
        <div className="row modes">{['가능','조정 가능','어려움'].map((label,i)=>{
          const state=String((i+1)%3)
          return <button key={state} data-mode={state} aria-label={label} aria-pressed={paint===state} onClick={()=>setPaint(state)}><i aria-hidden="true"/>{label}</button>
        })}</div>
        <div className="row wrap">
          {weekly.includes('1')&&<button className="quiet" onClick={()=>setValue(fromWeek(m,weekly))}>내 시간표 적용</button>}
          <button className="quiet" onClick={()=>setValue('1'.repeat(value.length))}>전체 가능</button>
          <button className="quiet" onClick={()=>setValue(empty(m))}>선택 해제</button>
        </div>
      </div>
      {!!weekly.includes('1')&&!mine&&<p className="applied"><Icon name="CalendarCheck" size={16}/>저장한 고정 일정을 뺀 빈 시간을 미리 선택했어요.</p>}
      <p>15분 단위로 탭하거나 위아래로 드래그하세요. 왼쪽 시간 눈금에서 스크롤할 수 있어요.</p>
      <Grid labels={m.dates.map(dateText)} start={m.start} end={m.end} value={value} onChange={setValue} paint={paint}/>
      {error&&<p role="alert">{error}</p>}
      <div className="bottom row between wrap">
        <span className="muted">제출한 시간만 주최자에게 전달돼요.</span>
        <button className="primary" disabled={busy} onClick={submit}><Icon name="Send" size={17}/>{busy?'저장 중…':mine?'응답 수정하기':'응답 제출'}</button>
      </div>
    </section>
    {confirm&&<Modal title="가능한 시간이 없나요?" close={()=>setConfirm(false)}>
      <p>모든 시간에 참석하기 어렵다고 응답합니다.</p>
      <button className="primary full" disabled={busy} onClick={submit}>모두 어려움으로 응답</button></Modal>}
  </>
}
