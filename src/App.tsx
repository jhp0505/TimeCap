import React, {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {Heading, Icon, go, Modal, Share} from './ui.tsx'
import {dateText, example, lengthText} from './model.ts'
import {getRoom, rooms, readInvite, urlFor, invite} from './links.ts'
import {Results, Remove, ImportReply} from './Results.tsx'
import {Schedule, Participate} from './Slots.tsx'
import Create from './Create.tsx'

function History({refresh}:{refresh:()=>void}) {
  const [page,setPage]=useState(0)
  const [filter,setFilter]=useState('전체')
  const [show,setShow]=useState('')
  const list=rooms().filter(r=>filter==='전체'||(filter==='만든 모임'?r.key:!r.key))
  const index=Math.max(0,Math.min(page,Math.ceil(list.length/8)-1))
  const room=getRoom(show)
  return <>
    <Heading title="내 모임" sub="이 브라우저에서 만들거나 응답한 모임이에요.">
      <button onClick={()=>setShow('import')} className="secondary"><Icon name="ArrowDownToLine" size={17}/>응답 가져오기</button>
    </Heading>
    <section className="panel history">
      <div className="row filters">{['전체','만든 모임','참여한 모임'].map(label=>
        <button key={label} aria-pressed={filter===label} onClick={()=>{setPage(0);setFilter(label)}}>{label}</button>)}</div>
      {list.slice(index*8,index*8+8).map(r=><div className="entry row" key={r.meeting.id}>
        <button className="entry-title" onClick={()=>{location.href=r.key?urlFor('room/'+r.meeting.id):invite(r.meeting)}}>
          <b>{r.meeting.title}</b>
          <span>{dateText(r.meeting.dates[0])}부터 {r.meeting.dates.length}일 후보 / {lengthText(r.meeting.duration)}</span>
        </button>
        {r.key?<button className="quiet" onClick={()=>go('room/'+r.meeting.id)}>{r.votes.length}명 응답<Icon name="ChevronRight"/></button>:
          <button className="quiet" onClick={()=>setShow(r.meeting.id)}>응답 링크</button>}
        <Remove room={r} refresh={refresh}/>
      </div>)}
      {!list.length&&<div className="empty"><Icon name="CalendarPlus" size={34}/><h3>아직 모임이 없어요.</h3>
        <button className="primary" onClick={()=>go('new')}>모임 만들기</button></div>}
      {list.length>8&&<div className="row pager"><button className="icon" aria-label="이전 페이지" disabled={!index} onClick={()=>setPage(index-1)}><Icon name="ChevronLeft"/></button>
        {index+1} / {Math.ceil(list.length/8)}
        <button className="icon" aria-label="다음 페이지" disabled={(index+1)*8>=list.length} onClick={()=>setPage(index+1)}><Icon name="ChevronRight"/></button></div>}
    </section>
    {room?.reply&&<Modal title="내 응답 링크" close={()=>setShow('')}><Share url={urlFor(room.reply)} reply/></Modal>}
    {show==='import'&&<ImportReply close={()=>setShow('')} done={id=>go('room/'+id)}/>}
  </>
}

function Screen({hash,refresh}:{hash:string,refresh:()=>void}) {
  const [page,code]=hash.split('/')
  switch (page) {
    case 'new': return <Create/>
    case 'list': return <History refresh={refresh}/>
    case 'week': return <Schedule/>
    case 'example': return <Results example room={example()} refresh={refresh}/>
    case 'join':
      try {return <Participate meeting={readInvite(code)}/>} catch {break}
    case 'reply': return <><History refresh={refresh}/><ImportReply hash={hash} close={()=>go('list')} done={id=>go('room/'+id)}/></>
    case 'room': {
      const room=getRoom(code)
      if(room?.key) return <Results room={room} refresh={refresh}/>
    }
  }
  return <section className="panel empty"><h2>모임을 열 수 없어요</h2><p>초대 주소가 완전한지 확인하세요. 주최자 화면은 모임을 만든 브라우저에서 열 수 있어요.</p>
    <button className="secondary" onClick={()=>go('list')}>내 모임으로</button></section>
}

const readHash=()=>location.hash.slice(1)||'new'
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
  return <>
    <header>
      <div className="nav-inner">
        <a href="#new" className="brand"><img src="./cap.svg" width="35" height="35" alt="∩"/>TimeCap</a>
        <nav>{[['new','모임 만들기'],['list','내 모임'],['week','내 시간표']].map(([id,label])=>
          <a key={id} aria-current={id===nav?'page':undefined} href={'#'+id}>{label}</a>)}</nav>
        <button className="guide" onClick={()=>setGuide(true)}><Icon name="CircleHelp" size={18}/>사용 방법</button>
      </div>
    </header>
    <main><Screen key={hash} hash={hash} refresh={refresh}/></main>
    {guide&&<Modal title="TimeCap 사용 방법" close={()=>setGuide(false)}>
      <div><h3>모임을 만들 때</h3><p>날짜와 소요 시간을 정하고, 초대 링크를 카톡에 붙여넣으세요. 링크에 모임 이름과 등록한 별명이 포함됩니다.</p></div>
      <div><h3>초대를 받았을 때</h3><p>이름과 시간을 선택해 응답 링크를 만들고 주최자에게 보내세요. 직접 조정할 수 있는 시간만 주황색으로 표시하세요.</p></div>
      <div><h3>응답을 모을 때</h3><p>모임을 만든 브라우저에서 응답 링크를 열거나 ‘내 모임’에서 ‘응답 가져오기’를 누르세요. 여러 명의 결과를 비교하고 조율할 문구를 복사할 수 있어요.</p></div>
      <div><h3>내 시간표를 다시 쓸 때</h3><p>SNUTT 캡처나 시간표 JSON을 불러와 고정 일정을 저장하세요. 같은 브라우저에서 다음 초대를 열면 빈 시간이 먼저 선택돼요.</p></div>
      <p>브라우저 데이터를 지우면 기존 모임과 응답을 여는 데 필요한 키도 삭제돼요.</p>
      <button className="primary full" onClick={()=>setGuide(false)}>확인</button>
    </Modal>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
