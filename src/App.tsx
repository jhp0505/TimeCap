import React, {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Heading, Icon, go, Modal} from './ui.tsx'
import {dateText, example, lengthText, clock} from './model.ts'
import {getRoom, rooms, urlFor, invite} from './links.ts'
import {Results, Remove} from './Results.tsx'
import {Schedule, Participate, scrollWeekToNine} from './Slots.tsx'
import {cloud,lookup,message} from './sync.ts'
import type {Meeting} from './model.ts'
import Create from './Create.tsx'

function History({refresh}:{refresh:()=>void}) {
  const [page,setPage]=useState(0)
  const [filter,setFilter]=useState('전체')
  const list=rooms().filter(r=>filter==='전체'||(filter==='만든 모임'?r.key:!r.key))
  const index=Math.max(0,Math.min(page,Math.ceil(list.length/8)-1))
  return <>
    <Heading title="내 모임" sub="이 브라우저에서 만들거나 응답한 모임이에요."/>
    <section className="panel history">
      <div className="row filters">{['전체','만든 모임','참여한 모임'].map(label=>
        <button key={label} aria-pressed={filter===label} onClick={()=>{setPage(0);setFilter(label)}}>{label}</button>)}</div>
      {list.slice(index*8,index*8+8).map(r=><div className="entry row" key={r.meeting.id}>
        <button className="entry-title" onClick={()=>{location.href=r.key?urlFor('room/'+r.meeting.id):invite(r.meeting)}}>
          <b>{r.meeting.title}</b>
          <span>{dateText(r.meeting.dates[0])}부터 {r.meeting.dates.length}일 후보 / {r.meeting.duration ? lengthText(r.meeting.duration) : clock(r.meeting.start)+'–'+clock(r.meeting.end)}</span>
        </button>
        {r.key?<button className="quiet" onClick={()=>go('room/'+r.meeting.id)}>{r.votes.length}명 응답<Icon name="ChevronRight"/></button>:
          <button className="quiet" onClick={()=>go('join/'+r.meeting.id)}>응답 수정</button>}
        <Remove room={r} refresh={refresh}/>
      </div>)}
      {!list.length&&<div className="empty"><Icon name="CalendarPlus" size={34}/><h3>아직 모임이 없어요.</h3>
        <button className="primary" onClick={()=>go('new')}>모임 만들기</button></div>}
      {list.length>8&&<div className="row pager"><button className="icon" aria-label="이전 페이지" disabled={!index} onClick={()=>setPage(index-1)}><Icon name="ChevronLeft"/></button>
        {index+1} / {Math.ceil(list.length/8)}
        <button className="icon" aria-label="다음 페이지" disabled={(index+1)*8>=list.length} onClick={()=>setPage(index+1)}><Icon name="ChevronRight"/></button></div>}
    </section>
  </>
}

function Join({id}:{id:string}) {
  const [meeting,setMeeting]=useState<Meeting>()
  const [error,setError]=useState('')
  useEffect(()=>{
    let active=true
    cloud().then(service=>lookup(id,service)).then(m=>{
      if(active)setMeeting(m)
    }).catch(e=>{if(active)setError(message(e))})
    return ()=>{active=false}
  },[id])
  if(meeting)return <Participate meeting={meeting}/>
  return <section className="panel empty">{error?<><p role="alert">{error}</p>
    <button className="secondary" onClick={()=>location.reload()}>다시 시도</button></>:<p>모임을 불러오고 있어요…</p>}</section>
}

function Screen({hash,refresh}:{hash:string,refresh:()=>void}) {
  const [page,code]=hash.split('/')
  switch (page) {
    case 'example': return <Results example room={example()} refresh={refresh}/>
    case 'join': return <Join id={code}/>
    case 'room': {
      const room=getRoom(code)
      if(room?.key) return <Results room={room} refresh={refresh}/>
    }
  }
  return <section className="panel empty"><h2>모임을 열 수 없어요</h2><p>초대 주소가 완전한지 확인하세요. 주최자 화면은 모임을 만든 브라우저에서 열 수 있어요.</p>
    <button className="secondary" onClick={()=>go('list')}>내 모임으로</button></section>
}

const readHash=()=>location.hash.slice(1)||'new'
const tabs=[['new','모임 만들기'],['list','내 모임'],['week','내 시간표']]
function App() {
  const [hash,setHash]=useState(readHash)
  const [guide,setGuide]=useState(false)
  const [,update]=useState(0)
  const refresh=()=>update(i=>i+1)
  useEffect(()=>{
    function navigate() {setGuide(false);setHash(readHash());window.scrollTo(0,0)}
    window.addEventListener('hashchange',navigate)
    window.addEventListener('storage',refresh)
    return ()=>{window.removeEventListener('hashchange',navigate);window.removeEventListener('storage',refresh)}
  },[])
  const nav=hash==='new'||hash==='example'?'new':hash==='week'?'week':'list'
  const move=(step:number)=>go(tabs[(tabs.findIndex(([id])=>id===nav)+step+tabs.length)%tabs.length][0])
  const primary=tabs.some(([id])=>hash===id)
  useEffect(()=>{
    function arrows(event:KeyboardEvent){
      if(guide||event.defaultPrevented||event.ctrlKey||event.altKey||event.shiftKey||event.metaKey||
        (event.key!=='ArrowLeft'&&event.key!=='ArrowRight'))return
      const target=event.target as HTMLElement
      if(target.closest('input,textarea,select,dialog,[contenteditable],.grid-scroll,.chart-scroll'))return
      if(!primary&&!target.closest('nav'))return
      event.preventDefault()
      if(event.repeat)return
      move(event.key==='ArrowLeft'?-1:1)
      if(target.closest('nav a'))requestAnimationFrame(()=>document.querySelector<HTMLElement>('nav a[aria-current]')?.focus())
    }
    document.addEventListener('keydown',arrows)
    return ()=>document.removeEventListener('keydown',arrows)
  },[hash,guide])
  React.useLayoutEffect(()=>{
    if(hash==='week'){
      const grid=document.querySelector<HTMLElement>('.weekly')?.parentElement
      if(grid)scrollWeekToNine(grid)
    }
  },[hash])
  return <>
    <header>
      <div className="nav-inner">
        <a href="#new" className="brand"><span className="wordmark"><img src="./snutime.webp" width="1344" height="756" alt="SnuTIme"/></span></a>
        <nav aria-label="주 메뉴">
          <button className="nav-arrow" aria-label="이전 메뉴" onClick={()=>move(-1)}><Icon name="ChevronLeft" size={17}/></button>
          {tabs.map(([id,label])=>
            <a key={id} aria-current={id===nav?'page':undefined} href={'#'+id} onClick={()=>{
              if(id==='week' && hash==='week'){
                const grid=document.querySelector<HTMLElement>('.weekly')?.parentElement
                if(grid)scrollWeekToNine(grid)
                window.scrollTo(0,0)
              }
            }}>{label}</a>)}
          <button className="nav-arrow" aria-label="다음 메뉴" onClick={()=>move(1)}><Icon name="ChevronRight" size={17}/></button>
        </nav>
        <button className="guide" onClick={()=>setGuide(true)}><Icon name="CircleHelp" size={18}/>사용 방법</button>
      </div>
    </header>
    <main data-view={hash.split('/')[0]}>{primary?<React.Fragment>
      <div hidden={hash!=='new'}><Create/></div>
      {hash==='list'&&<History refresh={refresh}/>}
      <div hidden={hash!=='week'}><Schedule/></div>
    </React.Fragment>:<Screen key={hash} hash={hash} refresh={refresh}/>}</main>
    {guide&&<Modal title="SnuTIme 사용 방법" close={()=>setGuide(false)}>
      <div><h3>모임을 만들 때</h3><p>후보 날짜와 시간대를 정하고, 초대 링크를 카톡에 붙여넣으세요. 링크를 받은 사람이 모임 이름과 등록된 별명을 볼 수 있어요.</p></div>
      <div><h3>초대를 받았을 때</h3><p>이름과 시간을 고른 뒤 응답 제출을 누르면 끝이에요. 같은 브라우저에서 다시 열어 수정할 수 있어요. 직접 조정할 수 있는 시간만 ‘조정 가능’으로 표시하세요.</p></div>
      <div><h3>응답을 모을 때</h3><p>모임을 만든 브라우저의 내 모임에서 결과를 열면 새 응답이 자동으로 반영돼요. 추천을 누르면 시간표에서 해당 구간을 볼 수 있어요. 필요하면 최소 길이를 선택하세요.</p></div>
      <div><h3>내 시간표를 다시 쓸 때</h3><p>SNUTT 캡처나 시간표 JSON을 불러와 고정 일정을 저장하세요. 같은 브라우저에서 다음 초대를 열면 빈 시간이 먼저 선택돼요.</p></div>
      <p>브라우저 데이터를 지우면 기존 모임과 응답을 여는 데 필요한 키도 삭제돼요.</p>
      <button className="primary full" onClick={()=>setGuide(false)}>확인</button>
    </Modal>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
