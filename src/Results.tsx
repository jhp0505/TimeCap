import React, {useState} from 'react'
import {clock, dateText, rank, topThree, lengthText} from './model.ts'
import type {Candidate, Room} from './model.ts'
import {erase, getRoom, invite, merge, openReply, save} from './links.ts'
import {Copy, go, Heading, Icon, Modal, Share} from './ui.tsx'

function Option({item,total}:{item:Candidate,total:number}) {
  const when=dateText(item.day)+' '+clock(item.start)+'–'+clock(item.end)
  const all=item.available===total
  return <article className="option">
    <div className="row between wrap">
      <h3>{when}</h3>
      <span className={'badge'+(all?' green':'')}>{all?'전원 가능':item.available+' / '+total+'명 가능'}</span>
    </div>
    {all&&<p>응답자 모두가 처음부터 끝까지 참석할 수 있어요.</p>}
    {!!item.changes.length&&<div className="changes">
      {item.changes.map(c=><div key={c.name} className="row between wrap">
        <span><b>{c.name}</b> {c.intervals.join(', ')} <strong>{c.minutes}분 조정 가능</strong></span>
        <Copy className="quiet" label="조율 문구 복사" text={c.name+'님, '+when+'에 모이려고 해요. '+c.intervals.join(', ')+' 시간 조정이 가능할까요?'}/>
      </div>)}
    </div>}
    {!!item.missed.length&&<p>참석 어려움 · {item.missed.join(', ')}</p>}
    {!item.missed.length&&!all&&<p>표시한 구간을 조정하면 전원이 참석할 수 있어요.</p>}
  </article>
}

export function ImportReply({hash,close,done}:{hash?:string,close:()=>void,done:(id:string)=>void}) {
  const [text,setText]=useState(hash?'#'+hash:'')
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  const [draft,setDraft]=useState<{room:Room,code:string,name:string}>()
  React.useEffect(()=>{
    let current=true
    const code=text.trim().split('#')[1]
    setError('');setDraft(undefined);setLoading(false)
    if (!text.trim()) return
    if(!code?.startsWith('reply/')) { setError('응답 링크 전체를 붙여넣어 주세요.');return }
    const id=code.split('/')[1]
    const room=getRoom(id)
    if(!room?.key) { setError('이 모임을 만든 브라우저에서 열어 주세요. 카톡에서 열었다면 원래 브라우저의 ‘응답 가져오기’에 주소를 붙여넣으세요.');return }
    setLoading(true)
    openReply(room,code).then(vote=>{
      if(current) setDraft({room,code,name:vote.name})
    }).catch(()=>{if(current)setError('응답을 읽지 못했어요. 링크 전체를 복사했는지 확인하세요.')})
      .finally(()=>{if(current)setLoading(false)})
    return ()=>{current=false}
  },[text])
  async function accept() {
    if(!draft || loading) return
    setLoading(true)
    try {
      const vote=await openReply(draft.room,draft.code)
      const id=draft.room.meeting.id
      const latest=getRoom(id)
      if(!latest?.key) throw new Error('모임을 찾지 못했어요.')
      save(merge(latest,vote))
      done(id)
    } catch(e){ setError((e as Error).message) }
    finally {setLoading(false)}
  }
  return <Modal title="응답 가져오기" close={close}>
    {!hash&&<textarea aria-label="응답 링크" value={text} placeholder="친구가 보낸 응답 링크를 붙여넣으세요." onChange={e=>setText(e.target.value)}/>}
    {draft&&<p><b>{draft.room.meeting.title}</b> 모임에 <b>{draft.name}</b> 님의 응답을 반영할까요?</p>}
    {error&&<p role="alert">{error}</p>}
    {draft&&<button className="primary full" disabled={loading} onClick={accept}>결과에 반영하기</button>}
  </Modal>
}

export function Results({room,example=false,refresh}:{room:Room,example?:boolean,refresh:()=>void}) {
  const {meeting:m,votes}=room
  const [show,setShow]=useState('')
  const [filter,setFilter]=useState(-1)
  const [limit,setLimit]=useState(8)
  const ranked=rank(m,votes)
  const items=filter===-1?topThree(ranked):ranked.filter(c=>votes.length-c.available===filter)
  const missing=m.names.filter(n=>!votes.some(v=>v.name===n))
  return <>
    <Heading title={m.title} sub={(example?'예시 모임  /  ':'')+lengthText(m.duration)+'  /  '+dateText(m.dates[0])+(m.dates.length>1?' – '+dateText(m.dates[m.dates.length-1]):'')+'  /  한국 시간'}>
      {example?<button className="secondary" onClick={()=>go('new')}><Icon name="ArrowLeft"/>모임 만들기</button>:
        <button className="secondary" onClick={()=>setShow('import')}><Icon name="ArrowDownToLine" size={17}/>응답 가져오기</button>}
    </Heading>
    <div className="result-layout">
      <section className="panel ranking">
        <div className="row between"><h2><Icon name="Sparkles"/>추천 시간</h2><span className="count">{votes.length}명 응답</span></div>
        <div className="filters row">{['추천 3개','전원 가능','1명 제외','2명 제외'].map((name,i)=><button key={name} aria-pressed={filter===i-1} onClick={()=>{setFilter(i-1);setLimit(8)}}>{name}</button>)}</div>
        <p>응답자 기준으로 참석 가능 인원이 많고 조율이 쉬운 순서예요.</p>
        {items.slice(0,limit).map(item=><Option key={item.day+item.start} item={item} total={votes.length}/>)}
        {limit<items.length&&<button className="secondary full" onClick={()=>setLimit(limit+8)}>시간 더 보기</button>}
        {!items.length&&<div className="empty"><Icon name="CalendarRange" size={32}/>
          <h3>{votes.length?'이 조건에 맞는 시간이 없어요.':'첫 응답을 기다리고 있어요.'}</h3>
          <p>{votes.length?'다른 조건의 후보를 확인해 보세요.':'초대 링크를 공유하고 응답을 가져오세요.'}</p></div>}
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
            {!example&&<button aria-label={v.name+' 응답 삭제'} className="icon" onClick={()=>{
              if(!confirm(v.name+' 님의 응답을 삭제할까요?'))return
              const latest=getRoom(m.id)
              if(!latest) return go('list')
              save({...latest,votes:latest.votes.filter(o=>o.id!==v.id),mine:latest.mine?.id===v.id?undefined:latest.mine});refresh()
            }}><Icon name="X" size={16}/></button>}
          </div>)}
          {!!missing.length&&<p>미응답 · {missing.join(', ')}</p>}
          {!votes.length&&!missing.length&&<p>참여한 이름이 여기에 표시돼요.</p>}
          {!example&&<p>별명은 참여자가 직접 선택합니다. 응답과 결과는 이 브라우저에 저장돼요.</p>}
        </section>
      </aside>
    </div>
    {show==='import'&&<ImportReply close={()=>setShow('')} done={id=>{setShow('');refresh();go('room/'+id)}}/>}
  </>
}

export function Remove({room,refresh}:{room:Room,refresh:()=>void}) {
  return <button className="icon" aria-label={room.meeting.title+' 삭제'} onClick={()=>{
    if(confirm('이 브라우저에서 모임을 삭제할까요? '+(room.key?'이후에는 이미 보낸 초대의 응답을 열 수 없어요.':'기존 응답을 수정할 수 없어요.'))){
      erase(room.meeting.id);refresh()
    }
  }}><Icon name="Trash2" size={17}/></button>
}
