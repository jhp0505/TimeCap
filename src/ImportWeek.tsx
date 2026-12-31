import React, {useRef,useState} from 'react'
import {combineWeeks, fromWeeklyJson, lengthText, perDay, range, sampleWeek, weekdays, clock} from './model.ts'
import {Icon, Modal} from './ui.tsx'

const initialBounds=[.08,.08,.99,.99]
const corners=[
  {label:'왼쪽 위',x:0,y:1},{label:'오른쪽 위',x:2,y:1},
  {label:'왼쪽 아래',x:0,y:3},{label:'오른쪽 아래',x:2,y:3}
]
type Corner=typeof corners[number]

function CropEditor({image,preview,bounds,setBounds,days,hours,fail}:{
  image:string,preview:React.RefObject<HTMLImageElement>,bounds:number[],
  setBounds:(value:number[])=>void,days:number,hours:number,fail:()=>void
}) {
  const viewport=useRef<HTMLDivElement>(null)
  const [zoom,setZoom]=useState(1)
  const [fit,setFit]=useState(0)
  const drag=useRef<{pointer:number,dx:number,dy:number}|null>(null)
  const center=useRef<{x:number,y:number}|null>(null)
  function resize(){
    const box=viewport.current,img=preview.current
    if(!box||!img?.naturalWidth)return
    setFit(Math.max(1,Math.min(box.clientWidth-48,(box.clientHeight-48)*img.naturalWidth/img.naturalHeight)))
  }
  React.useLayoutEffect(()=>{
    const observer=new ResizeObserver(resize)
    observer.observe(viewport.current!)
    return ()=>observer.disconnect()
  },[])
  function scale(next:number){
    const box=viewport.current!.getBoundingClientRect()
    const img=preview.current!.getBoundingClientRect()
    center.current={x:(box.left+box.width/2-img.left)/img.width,y:(box.top+box.height/2-img.top)/img.height}
    setZoom(next)
  }
  React.useLayoutEffect(()=>{
    if(!center.current)return
    const box=viewport.current!,img=preview.current!
    box.scrollLeft=24+center.current.x*img.clientWidth-box.clientWidth/2
    box.scrollTop=24+center.current.y*img.clientHeight-box.clientHeight/2
    center.current=null
  },[zoom])
  function move(c:Corner,x:number,y:number){
    const next=bounds.slice()
    next[c.x]=c.x===0?Math.max(0,Math.min(bounds[2]-.1,x)):Math.min(1,Math.max(bounds[0]+.1,x))
    next[c.y]=c.y===1?Math.max(0,Math.min(bounds[3]-.1,y)):Math.min(1,Math.max(bounds[1]+.1,y))
    setBounds(next)
  }
  return <div className="crop-editor">
    <div className="row between crop-tools">
      <button className="quiet" disabled={!fit||zoom===1} onClick={()=>scale(1)}>화면 맞춤</button>
      <div className="row">
        <button className="icon" aria-label="이미지 축소" disabled={!fit||zoom===1} onClick={()=>scale(zoom-.5)}><Icon name="ZoomOut"/></button>
        <b aria-live="polite">{zoom*100}%</b>
        <button className="icon" aria-label="이미지 확대" disabled={!fit||zoom===3} onClick={()=>scale(zoom+.5)}><Icon name="ZoomIn"/></button>
      </div>
    </div>
    <div className="crop" ref={viewport}>
      <div className="crop-image" style={{width:fit*zoom}}>
        <img src={image} ref={preview} draggable={false} alt="고정 시간표" onLoad={resize} onError={fail}/>
        <div className="bounds" style={{left:bounds[0]*100+'%',top:bounds[1]*100+'%',width:(bounds[2]-bounds[0])*100+'%',height:(bounds[3]-bounds[1])*100+'%',backgroundSize:100/days+'% '+100/hours+'%'}}>
          {corners.map(c=><button key={c.label} aria-label={c.label+' 모서리'}
            style={{left:c.x===0?'0%':'100%',top:c.y===1?'0%':'100%'}}
            onPointerDown={e=>{
              if(e.button!==0||!e.isPrimary)return
              e.currentTarget.setPointerCapture(e.pointerId)
              const rect=preview.current!.getBoundingClientRect()
              drag.current={pointer:e.pointerId,dx:e.clientX-rect.left-bounds[c.x]*rect.width,dy:e.clientY-rect.top-bounds[c.y]*rect.height}
            }}
            onPointerMove={e=>{
              const d=drag.current
              if(!d||d.pointer!==e.pointerId)return
              const rect=preview.current!.getBoundingClientRect()
              move(c,(e.clientX-rect.left-d.dx)/rect.width,(e.clientY-rect.top-d.dy)/rect.height)
            }}
            onLostPointerCapture={()=>drag.current=null}
            onKeyDown={e=>{
              const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
              const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
              if(!dx&&!dy)return
              e.preventDefault()
              const img=preview.current!
              move(c,bounds[c.x]+dx/img.naturalWidth,bounds[c.y]+dy/img.naturalHeight)
            }}
          />)}
        </div>
      </div>
    </div>
  </div>
}

export function ImportWeek({current,apply,close}:{current:string,apply:(week:string)=>void,close:()=>void}) {
  const [image,setImage]=useState('')
  const [first,setFirst]=useState(9)
  const [last,setLast]=useState(19)
  const [days,setDays]=useState(5)
  const [bounds,setBounds]=useState(initialBounds)
  const [week,setWeek]=useState('')
  const [error,setError]=useState('')
  const preview=useRef<HTMLImageElement>(null)
  const editing=!!image&&!week
  const latestRead=useRef(0)
  const read=React.useCallback(async (file?:File)=>{
    if(!file) return
    const request=++latestRead.current
    setError('');setImage('');setWeek('');setBounds(initialBounds)
    try {
      if(file.size>12*1024*1024) throw new Error('12MB 이내의 파일을 선택해 주세요.')
      if(file.name.toLowerCase().endsWith('.json')) {
        const raw=await file.text()
        if(request===latestRead.current) setWeek(fromWeeklyJson(JSON.parse(raw)))
      } else {
        if(!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('PNG, JPG, WebP 또는 JSON 파일을 선택해 주세요.')
        const reader=new FileReader()
        reader.onload=()=>{if(request===latestRead.current) setImage(String(reader.result))}
        reader.onerror=()=>{if(request===latestRead.current) setError('파일을 읽을 수 없어요.')}
        reader.readAsDataURL(file)
      }
    } catch (e) {
      if(request===latestRead.current) setError(e instanceof SyntaxError?'JSON 내용을 확인해 주세요.':(e as Error).message)
    }
  },[])

  React.useEffect(()=>{
    function paste(event:ClipboardEvent) {
      const file=Array.from(event.clipboardData?.files ?? []).find(item=>item.type.startsWith('image/'))
      if(!file) return
      event.preventDefault()
      void read(file)
    }
    document.addEventListener('paste',paste)
    return ()=>document.removeEventListener('paste',paste)
  },[read])

  function detect() {
    const img=preview.current!
    if(!img.naturalWidth)return setError('이미지를 불러오는 중이에요.')
    const [x,y,right,bottom]=bounds
    const canvas=document.createElement('canvas')
    canvas.width=days*40
    canvas.height=(last-first)*64
    const ctx=canvas.getContext('2d')!
    try {
      ctx.drawImage(img,x*img.naturalWidth,y*img.naturalHeight,(right-x)*img.naturalWidth,(bottom-y)*img.naturalHeight,0,0,canvas.width,canvas.height)
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
      setWeek(sampleWeek(pixels.data,canvas.width,days,first,last))
      setError('')
    } catch (e) {setError((e as Error).message)}
  }
  const upload=<label className="upload"><Icon name="FileUp" size={20}/>{editing?'다른 파일 선택':'시간표 캡처 또는 JSON 파일 선택'}
      <input type="file" accept="image/png,image/jpeg,image/webp,.json" onChange={e=>{read(e.target.files?.[0]);e.target.value=''}}/>
    </label>
  return <Modal title={editing?'시간표 영역 맞추기':'고정 시간표 가져오기'} close={close}>
    {!editing&&<>
      {!week&&<p>SNUTT에서 저장한 시간표 이미지나 화면 캡처를 선택하세요. PC에서는 복사한 이미지를 여기에 붙여넣어도 돼요. 파일은 이 기기에서만 처리해요.</p>}
      {upload}
    </>}
    {editing&&<div className="crop-workspace">
      <CropEditor image={image} preview={preview} bounds={bounds} setBounds={setBounds} days={days} hours={last-first}
        fail={()=>{setError('이미지를 열 수 없어요.');setImage('')}}/>
      <div className="crop-options">
      <p>요일과 시간 글자는 빼고, 남색 모서리를 <b>시간표 칸의 바깥선</b>에 맞추세요.</p>
      {upload}
      <div className="row bounds-form">
        <label>요일<select value={days} onChange={e=>setDays(+e.target.value)}>{[5,6,7].map(n=><option key={n} value={n}>월–{weekdays[n-1]}</option>)}</select></label>
        <label>시작<select value={first} onChange={e=>setFirst(+e.target.value)}>{range(last).map(n=><option key={n} value={n}>{n}시</option>)}</select></label>
        <label>끝<select value={last} onChange={e=>setLast(+e.target.value)}>{range(24-first).map(n=>n+first+1).map(n=><option key={n} value={n}>{n}시</option>)}</select></label>
      </div>
      {error&&<p role="alert">{error}</p>}
      <button className="primary full" onClick={detect}><Icon name="Sparkles"/>일정 읽기</button>
      </div>
    </div>}
    {week&&<>
      <h3>인식한 고정 일정 {lengthText(week.split('1').length-1)}</h3>
      <div className="detected">
        {Array.from(weekdays).map((d,i)=>{
          const blocks=Array.from(week.slice(i*perDay,(i+1)*perDay).matchAll(/1+/g))
          return blocks.length?<p key={d}><b>{d}</b> {blocks.map(b=>clock(b.index!)+'–'+clock(b.index!+b[0].length)).join(', ')}</p>:null
        })}
      </div>
      <p>{current.includes('1')?'기존 일정에 새 시간을 더하거나, 가져온 시간표로 교체할 수 있어요. ':''}편집 화면에서 시간을 확인한 뒤 저장하세요.</p>
      <div className="row wrap">
        {image&&<button className="secondary" onClick={()=>setWeek('')}>다시 맞추기</button>}
        {current.includes('1')&&<button className="primary" onClick={()=>apply(combineWeeks(current,week))}>기존 일정에 추가</button>}
        <button className={current.includes('1')?'secondary':'primary'} onClick={()=>apply(week)}>
          {current.includes('1')?'시간표 교체':'편집 화면에 적용'}
        </button>
      </div>
    </>}
    {!editing&&error&&<p role="alert">{error}</p>}
  </Modal>
}
