import React, {useRef,useState} from 'react'
import {fromSnutt, lengthText, perDay, range, sampleWeek, weekdays, clock} from './model.ts'
import {Icon, Modal} from './ui.tsx'

export function ImportWeek({apply,close}:{apply:(week:string)=>void,close:()=>void}) {
  const [image,setImage]=useState('')
  const [first,setFirst]=useState(9)
  const [last,setLast]=useState(19)
  const [days,setDays]=useState(5)
  const [bounds,setBounds]=useState([.08,.08,.99,.99])
  const [week,setWeek]=useState('')
  const [error,setError]=useState('')
  const preview=useRef<HTMLImageElement>(null)
  const dragging=useRef(-1)
  async function read(file?:File) {
    if(!file) return
    setError('');setImage('');setWeek('')
    try {
      if(file.size>12*1024*1024) throw new Error('12MB 이내의 파일을 선택해 주세요.')
      if(file.name.toLowerCase().endsWith('.json')) {
        setWeek(fromSnutt(JSON.parse(await file.text())))
      } else {
        if(!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('PNG, JPG, WebP 또는 JSON 파일을 선택해 주세요.')
        const reader=new FileReader()
        reader.onload=()=>setImage(String(reader.result))
        reader.onerror=()=>setError('파일을 읽을 수 없어요.')
        reader.readAsDataURL(file)
      }
    } catch (e) { setError(e instanceof SyntaxError?'JSON 내용을 확인해 주세요.':(e as Error).message) }
  }
  function detect() {
    const img=preview.current!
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
  return <Modal title="SNUTT 시간표 가져오기" close={close}>
    <p>색이 있는 수업 칸을 찾아 고정 일정으로 바꿔요. 이미지와 파일은 기기 안에서만 처리합니다.</p>
    <label className="upload"><Icon name="FileUp" size={20}/>캡처 이미지 또는 SNUTT JSON 선택
      <input type="file" accept="image/png,image/jpeg,image/webp,.json" onChange={e=>{read(e.target.files?.[0]);e.target.value=''}}/>
    </label>
    {image&&!week&&<>
      <p>시간과 요일 글자를 빼고 <b>수업 격자 전체</b>에 파란 점 두 개를 맞춰 주세요. 첫 열은 월요일입니다.</p>
      <div className="crop">
        <div className="crop-image" onPointerMove={e=>{
          const k=dragging.current
          if(k<0) return
          const rect=preview.current!.getBoundingClientRect()
          const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
          const [l,t,r,b]=bounds
          setBounds(k===0?[Math.max(0,Math.min(r-.1,x)),Math.max(0,Math.min(b-.1,y)),r,b]:
            [l,t,Math.min(1,Math.max(l+.1,x)),Math.min(1,Math.max(t+.1,y))])
        }} onLostPointerCapture={()=>dragging.current=-1}>
          <img src={image} ref={preview} draggable={false} alt="내 시간표" onError={()=>{setError('이미지를 열 수 없어요.');setImage('')}}/>
          <div className="bounds" style={{left:bounds[0]*100+'%',top:bounds[1]*100+'%',width:(bounds[2]-bounds[0])*100+'%',height:(bounds[3]-bounds[1])*100+'%',backgroundSize:100/days+'% '+100/(last-first)+'%'}}>
            {[0,2].map(i=><button key={i} aria-label={i?'오른쪽 아래 모서리':'왼쪽 위 모서리'} className={i?'br':'tl'}
              onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);dragging.current=i}}/>)}
          </div>
        </div>
      </div>
      <div className="row bounds-form">
        <label>요일<select value={days} onChange={e=>setDays(+e.target.value)}>{[5,6,7].map(n=><option key={n} value={n}>월–{weekdays[n-1]}</option>)}</select></label>
        <label>시작<select value={first} onChange={e=>setFirst(+e.target.value)}>{range(last).map(n=><option key={n} value={n}>{n}시</option>)}</select></label>
        <label>끝<select value={last} onChange={e=>setLast(+e.target.value)}>{range(24-first).map(n=>n+first+1).map(n=><option key={n} value={n}>{n}시</option>)}</select></label>
      </div>
      <button className="primary full" onClick={detect}><Icon name="Sparkles"/>수업 시간 읽기</button>
    </>}
    {week&&<>
      <h3>인식한 고정 일정 {lengthText(week.split('1').length-1)}</h3>
      <div className="detected">
        {Array.from(weekdays).map((d,i)=>{
          const blocks=Array.from(week.slice(i*perDay,(i+1)*perDay).matchAll(/1+/g))
          return blocks.length?<p key={d}><b>{d}</b> {blocks.map(b=>clock(b.index!)+'–'+clock(b.index!+b[0].length)).join(', ')}</p>:null
        })}
      </div>
      <p>시간을 확인한 뒤 편집 화면에서 수정하고 저장하세요. 15분에 걸친 수업은 해당 칸 전체를 차지해요.</p>
      <div className="row wrap">
        {image&&<button className="secondary" onClick={()=>setWeek('')}>다시 맞추기</button>}
        <button className="primary" onClick={()=>apply(week)}>편집 화면에 적용</button>
      </div>
    </>}
    {error&&<p role="alert">{error}</p>}
  </Modal>
}
