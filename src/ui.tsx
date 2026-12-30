import React, { useEffect, useRef, useState } from 'react'
import { icons } from './icons.ts'
import { clock, range } from './model.ts'

type IconName = keyof typeof icons
export function Icon({name, size=19}: {name:IconName, size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {icons[name].map(([tag, attrs],i) => React.createElement(tag,{...attrs,key:i}))}
  </svg>
}
export function go(hash:string) {
  location.hash = hash
}
export function Heading({title, sub, children}:{title:string,sub:string, children?:React.ReactNode}) {
  return <div className="heading"><div><h1>{title}</h1><p>{sub}</p></div>{children}</div>
}
export function Modal({title,close,children}: {title:string,close:()=>void,children:React.ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  },[])
  return <dialog ref={ref} onCancel={close} onClick={e=>{if(e.target === ref.current) close()}}>
    <div className="modal-body">
      <div className="row between"><h2>{title}</h2>
        <button className="icon" aria-label="닫기" onClick={close}><Icon name="X"/></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function TimeSelect({value,start=0,end=96,step=2,onChange,label}:{
  value:number,start?:number,end?:number,step?:number,onChange:(n:number)=>void,label:string
}) {
  return <div className="select-wrap">
    <Icon name="Clock3" size={17}/>
    <select aria-label={label} value={value} onChange={e=>onChange(Number(e.target.value))}>
      {range(Math.floor((end-start)/step)+1).map(i=>start+step*i).map(n=>
        <option key={n} value={n}>{clock(n)}</option>)}
    </select>
    <Icon name="ChevronDown" size={16}/>
  </div>
}

export function Copy({text, label='복사', className='secondary'}:{text:string,label?:string,className?:string}) {
  const [copied,setCopied] = useState(false)
  useEffect(()=>{
    if (!copied) return
    const timeout = setTimeout(()=>setCopied(false),2300)
    return ()=>clearTimeout(timeout)
  },[copied])
  async function copy(){
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      window.prompt('아래 내용을 길게 눌러 복사해 주세요.',text)
    }
  }
  return <button className={className} onClick={copy}><Icon name={copied?'Check':'Copy'} size={17}/>{copied?'복사 완료':label}</button>
}

export function Share({url,reply=false}:{url:string,reply?:boolean}) {
  const title = reply?'TimeCap 모임 응답':'TimeCap 모임 초대'
  return <div className="share">
    <p>{reply?'이 링크를 주최자에게 보내면 주최자가 결과에 추가할 수 있어요.':'카카오톡에 초대 링크를 보내세요. 친구들이 보낸 응답 링크를 이 브라우저에서 열면 결과에 합쳐져요.'}</p>
    <div className="row">
      <input readOnly aria-label={title+' 링크'} value={url} onFocus={e=>e.target.select()}/>
      <Copy text={url} className="primary" label={reply?'응답 링크 복사':'초대 링크 복사'}/>
    </div>
    {typeof navigator.share === 'function' && <button className="secondary full" onClick={()=>navigator.share({url,title}).catch(()=>{})}>
      <Icon name="Share2"/>다른 앱으로 공유</button>}
  </div>
}
