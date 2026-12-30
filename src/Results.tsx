import React, {useState} from 'react'
import {clock, dateText, rank, topThree, lengthText, range} from './model.ts'
import type {Candidate, Room, Meeting} from './model.ts'
import {erase, getRoom, invite, save} from './links.ts'
import {cloud, watch, seatId, message} from './sync.ts'
import {Copy, go, Heading, Icon, Share} from './ui.tsx'

const keyOf=(item:Candidate)=>[item.day,item.start,item.end].join('/')
const timeOf=(item:Candidate)=>dateText(item.day)+' '+clock(item.start)+'–'+clock(item.end)

function Timeline({meeting,items,active,choose}:{
  meeting:Meeting,items:Candidate[],active:number,choose:(index:number)=>void
}) {
  const viewport=React.useRef<HTMLDivElement>(null)
  const {dates,start,end}=meeting
  const scale=items.some(item=>item.end-item.start===1)?21:14
  const days=dates.map(day=>{
    const lanes:number[]=[]
    const blocks=items.map((item,i)=>({item,i})).filter(b=>b.item.day===day)
      .sort((a,b)=>a.item.start-b.item.start).map(({item,i})=>{
        let lane=lanes.findIndex(end=>end<=item.start)
        if(lane<0)lane=lanes.length
        lanes[lane]=item.end
        return {item,i,lane}
      })
    return {day,blocks,count:Math.max(1,lanes.length)}
  })
  const selected=items[active]
  React.useLayoutEffect(()=>{
    const box=viewport.current
    const block=box?.querySelector<HTMLElement>('[aria-pressed=true]')
    if(!box||!block)return
    const parent=box.getBoundingClientRect(),rect=block.getBoundingClientRect()
    box.scrollLeft+=rect.left-parent.left-(box.clientWidth-rect.width+48)/2
    box.scrollTop+=rect.top-parent.top-Math.max(38,(box.clientHeight-rect.height+34)/2)
  },[selected.day,selected.start,selected.end,items.length,active,scale])
  const labels=range(end-start+1).filter(n=>n===0||n===end-start||((n+start)%4===0&&n>=2&&end-start-n>=2))
  return <section className="timeline" aria-label="추천 시간표">
    <div className="row between wrap chart-summary" aria-live="polite">
      <strong>{active+1} · {timeOf(selected)}</strong><span>{lengthText(selected.end-selected.start)}</span>
    </div>
    <div className="chart-scroll" ref={viewport}>
      <div className="chart" style={{gridTemplateColumns:'48px '+days.map(d=>'minmax('+Math.max(86,d.count*42)+'px,1fr)').join(' '),gridTemplateRows:'34px '+((end-start)*scale)+'px 13px'}}>
        <span className="chart-head">시간</span>
        {days.map(d=><span className="chart-head" key={d.day}>{dateText(d.day)}</span>)}
        <div className="chart-scale">{labels.map(n=><span key={n} style={{top:n*scale}}>{clock(start+n)}</span>)}</div>
        {days.map(({day,blocks,count})=><div className="chart-day" key={day}>
          {labels.map(n=><i aria-hidden key={n} style={{top:n*scale}}/>)}
          {blocks.map(({item,i,lane})=><button key={keyOf(item)}
            aria-label={(i+1)+'번 추천 '+timeOf(item)+' 상세 보기'} aria-pressed={i===active}
            style={{top:(item.start-start)*scale,height:(item.end-item.start)*scale,
              width:100/count+'%',left:100*lane/count+'%'}}
            onClick={()=>choose(i)}>{i+1}</button>)}
        </div>)}
      </div>
    </div>
  </section>
}

function Option({item,total,index,active,focus}:{item:Candidate,total:number,index:number,active:boolean,focus:()=>void}) {
  const when=timeOf(item)
  const all=item.available===total
  return <article id={'option-'+index} className={active?'option current-option':'option'}>
    <div className="row between wrap">
      <h3><button aria-label={when+' 시간표에서 보기'} aria-pressed={active} onClick={focus}>
        <span className="rank-index">{index+1}</span>{when}<Icon name="CalendarDays" size={16}/>
      </button></h3>
      <span className={'badge'+(all?' unanimous':'')}>{all?'전원 가능':item.available+' / '+total+'명 가능'}</span>
    </div>
    <div className="attendance" aria-hidden="true">
      <i style={{flex:item.available}}/><i style={{flex:item.changes.length}}/><i style={{flex:item.missed.length}}/>
    </div>
    {!all&&<div className="keyline"><span>가능 {item.available}명</span><span>조정 가능 {item.changes.length}명</span><span>어려움 {item.missed.length}명</span></div>}
    {all&&<p>응답자 모두가 처음부터 끝까지 참석할 수 있어요.</p>}
    {!!item.changes.length&&<div className="changes">
      {item.changes.map(c=><div key={c.name} className="row between wrap">
        <span><b>{c.name}</b> {c.intervals.join(', ')} <strong>{c.minutes}분 조정 가능</strong></span>
        <Copy className="quiet" label="조율 문구 복사" text={c.name+'님, '+when+'에 모이려고 해요. '+c.intervals.join(', ')+' 시간 조정이 가능할까요?'}/>
      </div>)}
    </div>}
    {!!item.missed.length&&<p>참석 어려움 · {item.missed.join(', ')}</p>}
    {!item.missed.length&&!all&&<p>표시한 구간을 조정하면 응답자 모두 참석할 수 있어요.</p>}
  </article>
}

export function Results({room,example=false,refresh}:{room:Room,example?:boolean,refresh:()=>void}) {
  const {meeting:m,votes}=room
  const [status,setStatus]=useState('연결 중…')
  const [error,setError]=useState('')
  const [retry,setRetry]=useState(0)
  const [online,setOnline]=useState(navigator.onLine)
  React.useEffect(()=>{
    const change=()=>setOnline(navigator.onLine)
    window.addEventListener('online',change)
    window.addEventListener('offline',change)
    return ()=>{window.removeEventListener('online',change);window.removeEventListener('offline',change)}
  },[])
  React.useEffect(()=>{
    if(example)return
    let active=true
    let stop=()=>{}
    setError('')
    setStatus('연결 중…')
    cloud().then(service=>{
      if(!active)return
      stop=watch(room,service,(next,skipped)=>{
        const current=getRoom(m.id)
        if(!current?.key || !active)return
        const mine=current.mine && next.find(v=>v.id===current.mine?.id)
        save({...current,mine,votes:next})
        setStatus(skipped?skipped+'개 응답 확인 필요':'실시간 반영 중')
        refresh()
      },()=>{if(active)setError('새 응답을 불러올 수 없어요. 모임을 만든 브라우저에서 다시 시도해 주세요.')})
    }).catch(e=>{if(active)setError(message(e))})
    return ()=>{active=false;stop()}
  },[m.id,example,retry])
  const [filter,setFilter]=useState(-1)
  const [limit,setLimit]=useState(8)
  const [minimum,setMinimum]=useState(0)
  const [selection,setSelection]=useState('')
  const all=React.useMemo(()=>rank(m,votes),[m,votes])
  const ranked=all.filter(item=>item.end-item.start>=minimum)
  const items=filter===-1?topThree(ranked):ranked.filter(c=>votes.length-c.available===filter)
  const visible=items.slice(0,limit)
  const active=Math.max(0,visible.findIndex(item=>keyOf(item)===selection))
  function choose(index:number,toGrid:boolean){
    setSelection(keyOf(visible[index]))
    const target=toGrid?document.querySelector('.timeline'):document.getElementById('option-'+index)
    target?.scrollIntoView({block:'nearest'})
  }
  const missing=m.names.filter(n=>!votes.some(v=>v.name===n))
  return <>
    <Heading title={m.title} sub={(example?'예시 모임  /  ':'')+(m.duration?lengthText(m.duration)+'  /  ':'')+dateText(m.dates[0])+(m.dates.length>1?' – '+dateText(m.dates[m.dates.length-1]):'')+'  /  한국 시간'}>
      {example?<button className="secondary" onClick={()=>go('new')}><Icon name="ArrowLeft"/>모임 만들기</button>:
        <span className="count" role="status">{!online?'오프라인':error?'연결 안 됨':status}</span>}
    </Heading>
    {error&&<p role="alert">{error} <button className="quiet" onClick={()=>setRetry(i=>i+1)}>다시 시도</button></p>}
    <div className="result-layout">
      <section className="panel ranking">
        <div className="row between"><h2>추천 시간</h2><span className="count">{votes.length}명 응답</span></div>
        <div className="filters row">{['추천순','전원 가능','1명 제외','2명 제외'].map((name,i)=><button key={name} aria-pressed={filter===i-1} onClick={()=>{setFilter(i-1);setLimit(8);setSelection('')}}>{name}</button>)}</div>
        {!!votes.length&&<div className="match-tools row between wrap">
          <p>{filter===-1?'겹치지 않는 추천 시간 최대 3개':'응답자 기준 '+items.length+'개 구간'}</p>
          {!m.duration&&<select aria-label="최소 길이" value={minimum} onChange={e=>{
            setMinimum(Number(e.target.value));setSelection('');setLimit(8)
          }}>
            <option value={0}>길이 제한 없음</option>
            {[2,4,6,8,12].filter(n=>n<=m.end-m.start).map(n=><option key={n} value={n}>{lengthText(n)} 이상</option>)}
          </select>}
        </div>}
        <div className="match-display">
        {!!visible.length&&<Timeline meeting={m} items={visible} active={active} choose={i=>choose(i,false)}/>}
        <div className="candidate-list">
        {visible.map((item,i)=><Option key={keyOf(item)} item={item} total={votes.length}
          index={i} active={active===i} focus={()=>choose(i,true)}/> )}
        {limit<items.length&&<button className="secondary full" onClick={()=>setLimit(limit+8)}>시간 더 보기</button>}
        </div></div>
        {!items.length&&<div className="empty"><Icon name="CalendarRange" size={32}/>
          <h3>{votes.length?'이 조건에 맞는 시간이 없어요.':'첫 응답을 기다리고 있어요.'}</h3>
          <p>{votes.length?'다른 조건의 후보를 확인해 보세요.':'초대 링크를 공유하면 응답이 여기에 모여요.'}</p></div>}
      </section>
      <aside>
        {!example&&<section className="panel">
          <h2>친구 초대</h2>
          <Share url={invite(m)}/>
          <button className="secondary full" onClick={()=>location.href=invite(m)}><Icon name="SquarePen" size={17}/>{room.mine?'내 응답 수정':'내 시간 입력'}</button>
        </section>}
        <section className="panel">
          <h2>응답 현황 <span className="count">{votes.length}{m.names.length?'/'+m.names.length:''}명</span></h2>
          {votes.map(v=><div key={v.id} className="attendee row between">
            <span className="row"><Icon name="CheckCircle2" size={17}/>{v.name}</span>
            {!example&&<button aria-label={v.name+' 응답 삭제'} className="icon" onClick={async()=>{
              if(!confirm(v.name+' 님의 응답을 삭제할까요?'))return
              try {await (await cloud()).remove(m.id,await seatId(m.id,v.name))}
              catch(e){setError(message(e))}
            }}><Icon name="X" size={16}/></button>}
          </div>)}
          {!!missing.length&&<p>미응답 · {missing.join(', ')}</p>}
          {!votes.length&&!missing.length&&<p>참여한 이름이 여기에 표시돼요.</p>}
          {!example&&<p>별명은 참여자가 직접 선택합니다. 응답을 삭제하면 해당 이름으로 다시 참여할 수 있어요.</p>}
        </section>
      </aside>
    </div>
  </>
}

export function Remove({room,refresh}:{room:Room,refresh:()=>void}) {
  return <button className="icon" aria-label={room.meeting.title+' 삭제'} onClick={async()=>{
    if(!confirm(room.key?'모임과 모든 응답을 삭제할까요? 초대 링크도 더 이상 쓸 수 없어요.':'내 응답을 삭제하고 모임에서 나갈까요?'))return
    try {
      const service=await cloud()
      const id=room.meeting.id
      if(room.key)await service.close(id)
      else if(room.mine)await service.remove(id,await seatId(id,room.mine.name))
      erase(id)
      refresh()
    } catch(e){window.alert(message(e))}
  }}><Icon name="Trash2" size={17}/></button>
}
