import React, {useState} from 'react'
import {asDate, range, iso, monthDays, today, addDays, dayIndex, dateText, maxDates, maxPeople, perDay} from './model.ts'
import {cloud, prepareCloud, publish, message} from './sync.ts'
import {newRoom, save, erase} from './links.ts'
import {Icon, Heading, go, TimeSelect} from './ui.tsx'

function Calendar({dates,setDates}:{dates:string[],setDates:(days:string[])=>void}) {
  const now = today()
  const [month, setMonth] = useState(()=>now.slice(0,7))
  const [warning, setWarning] = useState('')
  const first = asDate(month+'-01')
  const year = first.getUTCFullYear()
  const m = first.getUTCMonth()
  const next = (delta:number) => iso(new Date(Date.UTC(year,m+delta,1))).slice(0,7)
  const days=monthDays(month,dates)
  const last=dates.at(-1)
  const consecutive=last && dates.length>1 && addDays(dates[0],dates.length-1)===last
  const monday = addDays(now,7-dayIndex(now))
  function select(d:string) {
    setWarning('')
    if (dates.includes(d)) setDates(dates.filter(x=>x!==d))
    else if (dates.length < maxDates) {
      setDates([...dates,d].sort())
      setMonth(d.slice(0,7))
    }
    else setWarning('한 번에 최대 14일까지 선택할 수 있어요.')
  }
  function preset(start:string,count:number) {
    setWarning('')
    const selected=range(count).map(i=>addDays(start,i))
    setDates(selected)
    setMonth(selected[count-1].slice(0,7))
  }
  return <section className="panel calendar">
    <div className="row between">
      <h2><Icon name="CalendarDays" size={21}/>후보 날짜 <span className="count">{dates.length}일 선택</span></h2>
    </div>
    <div className="month row between">
      <strong aria-live="polite">{year}년 {m+1}월</strong>
      <div className="row">
        <button className="icon" aria-label="이전 달" disabled={month<=now.slice(0,7)} onClick={()=>setMonth(next(-1))}><Icon name="ChevronLeft"/></button>
        <button className="today" onClick={()=>setMonth(now.slice(0,7))}>오늘</button>
        <button className="icon" aria-label="다음 달" onClick={()=>setMonth(next(1))}><Icon name="ChevronRight"/></button>
      </div>
    </div>
    <div className="days">
      {Array.from('일월화수목금토').map(day=><span key={day}>{day}</span>)}
      {days.map(d=>{
        const active=dates.includes(d)
        return <button key={d} aria-label={d} aria-pressed={active} disabled={d<now}
          className={[d===now?'current':'',!d.startsWith(month)?'faint':''].join(' ')}
          onClick={()=>select(d)}><span>{active&&!d.startsWith(month)?(asDate(d).getUTCMonth()+1)+'/':''}{asDate(d).getUTCDate()}</span></button>
      })}
    </div>
    <div className="presets row">
      <button onClick={()=>preset(now,7)}>오늘부터 7일</button>
      <button onClick={()=>preset(monday,5)}>다음 주 평일</button>
      <button onClick={()=>preset(addDays(now,(5-dayIndex(now)+7)%7),2)}>다가오는 주말</button>
    </div>
    <div className="selection row" aria-live="polite"><Icon name="CalendarCheck" size={17}/>
      {warning || (!last ? '날짜를 선택하세요.' : consecutive ? dateText(dates[0])+' – '+dateText(last) :
        dates.length<4 ? dates.map(dateText).join(', ') : dateText(dates[0])+' 외 '+(dates.length-1)+'일')}</div>
  </section>
}

export default function Create() {
  const [dates,setDates] = useState<string[]>([])
  const [title,setTitle] = useState('')
  const [start,setStart] = useState(9*4)
  const [end,setEnd] = useState(perDay)
  const [list,setList] = useState('')
  const [show,setShow] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const names = list.split(/[,，\n]/).map(n=>n.trim()).filter(Boolean)
  const hasDates=dates.length>0
  React.useEffect(()=>{
    if(hasDates)void prepareCloud().catch(()=>{}) // A failed preload is retried on submit.
  },[hasDates])
  async function create() {
    if(busy)return
    if(!dates.length) return setError('후보 날짜를 하나 이상 선택해 주세요.')
    if(end<=start) return setError('종료 시간을 시작 시간보다 늦게 선택해 주세요.')
    if(names.length > maxPeople || names.some(n=>n.length >16)) return setError('이름은 16자 이내로 30명까지 등록할 수 있어요.')
    if(new Set(names).size!==names.length) return setError('같은 이름은 구별할 수 있게 적어 주세요.')
    if(!navigator.onLine)return setError('인터넷에 연결한 뒤 다시 시도해 주세요.')
    setError('')
    setBusy(true)
    try {
      const [room,service]=await Promise.all([
        newRoom({title:title.trim()||'새 모임',dates,duration:0,start,end,names}),cloud()
      ])
      save(room)
      try {await publish(room.meeting,service)}
      catch(e) {erase(room.meeting.id);throw e}
      go('room/'+room.meeting.id)
    } catch (e) {
      setBusy(false)
      setError(message(e))
    }
  }
  return <>
    <Heading title="모임 만들기" sub="날짜와 시간대를 고른 뒤 초대 링크를 공유하세요.">
      <button className="sample" onClick={()=>go('example')}>추천 결과 미리보기<Icon name="ArrowUpRight" size={17}/></button>
    </Heading>
    <fieldset className="create-layout" disabled={busy}>
      <Calendar dates={dates} setDates={setDates}/>
      <section className="panel options">
        <h2><Icon name="Clock3" size={21}/>모임 정보</h2>
        <label>모임 이름<input value={title} maxLength={50} placeholder="예) 기말고사 스터디" onChange={e=>setTitle(e.target.value)}/></label>
        <div><div className="field-title">후보 시간대 <small>한국 시간</small></div>
          <div className="row times"><TimeSelect label="시작 시간" value={start} end={94} onChange={setStart}/><span>–</span>
            <TimeSelect label="종료 시간" value={end} start={2} onChange={setEnd}/></div>
        </div>
        <div className="guests">
          <button className="between full" onClick={()=>setShow(!show)} aria-expanded={show}>
            <span className="row"><Icon name="UsersRound" size={18}/>참석자 미리 등록 <small>{names.length?names.length+'명':'선택'}</small></span>
            <Icon name={show?'ChevronUp':'ChevronDown'} size={17}/>
          </button>
          {show&&<><textarea aria-label="참석자 별명" value={list} onChange={e=>setList(e.target.value)} placeholder="지우, 수현, 민준"/>
            <p>쉼표나 줄바꿈으로 구분하세요. 등록한 이름은 초대 링크에 공개돼요.</p></>}
        </div>
        {error&&<p role="alert">{error}</p>}
        <button className="primary large full" aria-busy={busy} disabled={busy||!hasDates} onClick={create}>
          {busy?<><span className="spinner" aria-hidden="true"/><span role="status">초대 링크 만드는 중…</span></>:<><Icon name="Link2" size={21}/>초대 링크 만들기</>}
        </button>
      </section>
    </fieldset>
  </>
}
