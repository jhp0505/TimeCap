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

// Read the old row before CSS changes can clamp scrollTop to a shorter grid.
function useGridZoom() {
  const [expanded,setExpanded]=useState(false)
  const viewport=useRef<HTMLDivElement>(null)
  const anchor=useRef<number|null>(null)
  function toggle(){
    const box=viewport.current
    const row=box?.querySelector('.grid-time')?.getBoundingClientRect()
    const head=box?.querySelector('.grid-head')?.getBoundingClientRect()
    if(box&&row?.height&&head){
      const offset=box.classList.contains('page-grid')?Math.max(0,head.bottom-row.top):box.scrollTop
      anchor.current=Math.round(offset/row.height)
    }
    setExpanded(value=>!value)
  }
  return {expanded,viewport,anchor,toggle}
}

function ZoomButton({zoom}:{zoom:ReturnType<typeof useGridZoom>}) {
  return <button className="scale-button" aria-pressed={zoom.expanded} onClick={zoom.toggle}>
    <Icon name={zoom.expanded?'ZoomOut':'ZoomIn'} size={20}/>
    {zoom.expanded?'한눈에 보기':'확대'}
  </button>
}

type GridProps = {
  zoom:ReturnType<typeof useGridZoom>

  labels:string[], start:number, end:number, value:string, onChange:(value:string)=>void,
  paint:string, week?:boolean
}

function Grid({labels,start,end,value,onChange,paint,week,zoom}:GridProps) {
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
  const readout=useRef<HTMLSpanElement>(null)
  const {viewport:scroller,anchor,expanded}=zoom
  React.useLayoutEffect(()=>{
    const box=scroller.current
    if(!box)return
    const row=box.querySelector<HTMLElement>('.grid-time')
    if(!row)return
    let previous=row.getBoundingClientRect().height
    if(!week){
      // Retain the first visible quarter-hour when zoom changes the page height.
      if(anchor.current){
        const head=box.querySelector('.grid-head')!.getBoundingClientRect()
        window.scrollBy(0,row.getBoundingClientRect().top+anchor.current*previous-head.bottom)
      }
      anchor.current=null
      return
    }
    if(anchor.current!==null){
      box.scrollTop=anchor.current*previous
      anchor.current=null
    }else scrollWeekToNine(box)
    // Window resizes can also change row height without toggling zoom.

    const observer=new ResizeObserver(()=>{
      const next=row.getBoundingClientRect().height
      const nine=(9*4-weekStart)*next
      if(next && previous && next!==previous && Math.abs(box.scrollTop-nine)>1){
        box.scrollTop=Math.round(box.scrollTop/previous)*next
      }
      previous=next
    })
    observer.observe(row)
    return ()=>observer.disconnect()
  },[first,week,scroller,anchor,expanded])
  const height=end-start
  const single=!week&&labels.length===1
  function preview(a:number,b=a) {
    const el=readout.current
    if(!el)return
    const from=start+Math.min(a,b)%height,to=start+Math.max(a,b)%height+1
    const day=single?'':labels[Math.floor(a/height)]+(week?'요일 ':' ')
    el.textContent=day+(from>=perDay?'다음 날 ':'')+clock(from%perDay)+'–'+clock(week?to%perDay:to)
  }
  const storageIndex=(i:number)=>week?calendarSlot(i):i
  function apply(i:number) {
    const state=drag.current
    if(!state || Math.floor(i/height)!==state.col) return
    preview(state.start,i)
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
  // Swipes pan the document until a stationary long press starts painting.
  // A native, non-passive move listener can then keep the gesture on the grid.
  const touchGrid=useRef<HTMLDivElement>(null)
  const actions=useRef({begin,apply})
  React.useLayoutEffect(()=>{actions.current={begin,apply}})
  React.useEffect(()=>{
    const grid=touchGrid.current
    if(week||!grid)return
    let pending:{x:number,y:number,index:number,timer:number}|null=null
    let origin=0
    function cancel(){
      if(pending)window.clearTimeout(pending.timer)
      pending=null
      drag.current=null
    }
    function startTouch(e:TouchEvent){
      cancel()
      const slot=(e.target as HTMLElement).closest<HTMLElement>('.slot')
      if(e.touches.length!==1||!slot)return
      const {clientX:x,clientY:y}=e.touches[0]
      const index=Number(slot.dataset.index)
      origin=window.scrollY
      const timer=window.setTimeout(()=>{
        pending=null
        if(Math.abs(window.scrollY-origin)<3)actions.current.begin(index)
      },300)
      pending={x,y,index,timer}
    }
    function paintAt(touch:Touch){
      const slot=document.elementFromPoint(touch.clientX,touch.clientY)?.closest<HTMLElement>('.slot')
      if(slot&&grid?.contains(slot))actions.current.apply(Number(slot.dataset.index))
    }
    function moveTouch(e:TouchEvent){
      if(e.touches.length!==1)return cancel()
      const {clientX:x,clientY:y}=e.touches[0]
      if(pending&&Math.hypot(x-pending.x,y-pending.y)>7)cancel()
      if(!drag.current)return
      if(e.cancelable)e.preventDefault()
      if(Math.abs(window.scrollY-origin)>=3){
        onChange(drag.current.slots.join(''))
        return cancel()
      }
      paintAt(e.touches[0])
    }
    function endTouch(e:TouchEvent){
      // Browsers can coalesce the final moves before the finger lifts.
      if(pending&&Math.abs(window.scrollY-origin)<3)actions.current.begin(pending.index)
      else if(drag.current&&e.changedTouches.length)paintAt(e.changedTouches[0])
      cancel()
    }
    grid.addEventListener('touchstart',startTouch,{passive:false})
    grid.addEventListener('touchmove',moveTouch,{passive:false})
    grid.addEventListener('touchend',endTouch)
    grid.addEventListener('touchcancel',cancel)
    return ()=>{
      cancel()
      grid.removeEventListener('touchstart',startTouch)
      grid.removeEventListener('touchmove',moveTouch)
      grid.removeEventListener('touchend',endTouch)
      grid.removeEventListener('touchcancel',cancel)
    }
  },[week,first,onChange])
  const labelsForState=week?['비어 있음','고정 일정']:['선택 안 됨','가능','조정 가능']
  function slotButton(label:string,k:number,j:number) {
    const i=(first+k)*height+j
    const slot=value[storageIndex(i)]
    const time=(week&&start+j>=perDay?'다음 날 ':'')+clock((start+j)%perDay)
    return <button key={i} data-index={i} data-state={slot} aria-pressed={slot!=='0'} className={'slot'+((start+j)%4===0?' hour':(start+j)%4===2?' half':'')}
      aria-label={label+' '+time+' '+labelsForState[Number(slot)]}
      onFocus={e=>{if(!drag.current&&e.currentTarget.matches(':focus-visible'))preview(i)}}
      onPointerDown={e=>{if(e.button===0&&(week||e.pointerType!=='touch')){e.currentTarget.setPointerCapture(e.pointerId);begin(i)}}}
      onContextMenu={e=>{if(!week)e.preventDefault()}}
      onPointerMove={e=>{
        if(!week&&e.pointerType==='touch')return
        if(!drag.current){
          if(e.pointerType==='mouse')preview(i)
          return
        }
        const target=document.elementFromPoint(e.clientX,e.clientY) as HTMLElement|null
        if(target?.dataset.index) apply(Number(target.dataset.index))
      }}
      onLostPointerCapture={e=>{if(week||e.pointerType!=='touch')drag.current=null}}
      onClick={e=>{if(!e.detail){begin(i);drag.current=null}}}
    >{single?time:null}</button>
  }
  if(single){
    const rows=Math.ceil(end/4)-Math.floor(start/4)
    return <div className="single-day">
      <div className="row between week-hint"><b>후보 {clock(start)}–{clock(end)}</b><span ref={readout}/></div>
      <div ref={touchGrid} className="slot-grid single-hours" style={{'--rows':rows} as React.CSSProperties}>
        {range(start%4).map(n=><i key={'gap'+n}/>)}
        {range(height).map(j=>slotButton(labels[0],0,j))}
      </div>
    </div>
  }
  const pager=labels.length>count&&<div className="row between pager">
      <button className="icon" disabled={!first} onClick={()=>setPage(first/count-1)} aria-label="앞 날짜"><Icon name="ChevronLeft"/></button>
      {first+1}–{first+visible.length} / {labels.length}
      <button className="icon" disabled={first+count>=labels.length} onClick={()=>setPage(first/count+1)} aria-label="뒤 날짜"><Icon name="ChevronRight"/></button>
    </div>
  return <>
    {week?<><div className="week-hint"><span ref={readout}>07:00–다음 날 02:00</span><span>15분 단위로 선택</span></div>{pager}</>:
      <>
        <div className="join-bar row between">
          <h2>시간 선택</h2>{pager}<ZoomButton zoom={zoom}/>
        </div>
        <div className="week-hint"><span ref={readout}>{clock(start)}–{clock(end)}</span><span className="gesture-hint">15분 단위<span> · 길게 눌러 드래그</span></span></div>
      </>}
    <div className={week?'grid-scroll':'page-grid'} key={first} ref={scroller} style={week?undefined:{'--steps':height} as React.CSSProperties}>
      <div ref={touchGrid} className={'slot-grid'+(week?' weekly':' multi-days')} style={{gridTemplateColumns:'58px repeat('+visible.length+', minmax(0,1fr))'}}>
        <div className="grid-head">시간</div>
        {visible.map(d=><div key={d} className="grid-head">{d}</div>)}
        {range(height).map(j=><React.Fragment key={j}>
          <div className={'grid-time'+((start+j)%4===0?' hour':(start+j)%4===2?' half':'')}>{week&&start+j===perDay&&<small>다음 날</small>}{clock((start+j)%perDay)}</div>
          {visible.map((label,k)=>slotButton(label,k,j))}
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
  const zoom=useGridZoom()
  const {expanded}=zoom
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
    <Heading title="고정 시간표" sub="반복 일정을 저장하면 모임에 응답할 때 자동으로 제외돼요.">
      <button className="secondary" onClick={()=>setShow(true)}><Icon name="ImageUp"/>고정 시간표 가져오기</button>
    </Heading>
    <section className={'panel editor week-editor'+(expanded?' expanded':'')}>
      <div className="row between wrap"><h2>고정 일정 <span className="count">{lengthText(week.split('1').length-1)||'0분'}</span></h2>
        <div className="row">
          <ZoomButton zoom={zoom}/>
          {old&&<button className="quiet" onClick={()=>{update(old);setOld('')}}>되돌리기</button>}
          {week.includes('1')&&<button className="quiet" onClick={()=>replace(emptyWeek())}>일정 모두 지우기</button>}
        </div>
      </div>
      <Grid zoom={zoom} labels={Array.from(weekdays)} start={weekStart} end={weekEnd} paint="1" value={week} onChange={update} week/>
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
  const zoom=useGridZoom()
  const {expanded}=zoom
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
    <p>같은 링크에서 다시 수정할 수 있어요.</p>
    <div className="row"><button className="secondary" onClick={()=>setSent(false)}>내 응답 수정</button>
    <button className="primary" onClick={()=>go('list')}>내 모임으로</button></div>
  </section>
  const oneDay=m.dates.length===1
  const available=lengthText(value.split('1').length-1)||'0분'
  const flexible=lengthText(value.split('2').length-1)
  return <>
    <section className={'join-layout'+(oneDay?' one-day':'')+(expanded?' expanded':'')}>
      <div className="join-side">
        <div className="join-info">
          <Heading title={m.title} sub={(m.duration?lengthText(m.duration)+' 모임 · ':'')+(oneDay?dateText(m.dates[0]):'후보 날짜 '+m.dates.length+'일')+' · 한국 시간'}/>
          {m.names.length?<div className="name-choices row wrap">{m.names.map(n=><button key={n} aria-pressed={name===n}
            disabled={!!mine&&mine.name!==n} onClick={()=>setName(n)}>{n}</button>)}</div>:
            <label className="name">참여 이름<input readOnly={!!mine} placeholder="이름 또는 닉네임" maxLength={16} value={name} onChange={e=>setName(e.target.value)}/></label>}
          <div className="row modes">{['가능','조정 가능'].map((label,i)=>{
            const state=String(i+1)
            return <button key={state} data-mode={state} aria-label={label} aria-pressed={paint===state} onClick={()=>setPaint(state)}><i aria-hidden="true"/>{label}</button>
          })}</div>
          <div className="row wrap shortcuts">
            {weekly.includes('1')&&<button className="quiet" onClick={()=>setValue(fromWeek(m,weekly))}>고정 시간표 적용</button>}
            <button className="quiet" onClick={()=>setValue('1'.repeat(value.length))}>전체 가능</button>
            <button className="quiet" onClick={()=>setValue(empty(m))}>선택 해제</button>
          </div>
          {weekly.includes('1')&&!mine&&<p className="applied" style={{visibility:value===fromWeek(m,weekly)?'visible':'hidden'}}>고정 시간표의 일정을 제외했어요.</p>}
        </div>
        <div className="join-submit">
          {error&&<p role="alert">{error}</p>}
          <div className="totals"><b>가능 {available}</b>{flexible&&<span>조정 가능 {flexible}</span>}</div>
          <button className="primary" disabled={busy} onClick={submit}><Icon name="Send" size={17}/>{busy?'저장 중…':mine?'응답 수정하기':'응답 제출'}</button>
          <p>주최자에게만 공개돼요.</p>
        </div>
      </div>
      <div className="join-times">
        {oneDay&&<div className="join-bar row between">
          <h2>시간 선택</h2>
          <p className="gesture-hint">15분 단위<span> · 길게 눌러 드래그</span></p>
        </div>}
        <Grid zoom={zoom} labels={m.dates.map(dateText)} start={m.start} end={m.end} value={value} onChange={setValue} paint={paint}/>
      </div>
    </section>
    {confirm&&<Modal title="가능한 시간이 없나요?" close={()=>setConfirm(false)}>
      <p>모든 시간에 참석하기 어렵다고 응답합니다.</p>
      <button className="primary full" disabled={busy} onClick={submit}>모두 어려움으로 응답</button></Modal>}
  </>
}
