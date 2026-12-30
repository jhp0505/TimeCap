import type {Meeting, Room, Vote} from './model.ts'
import {encodeMeeting, readInvite, seal, openReply} from './links.ts'

export type Answer = {seat:string, cipher:string, version:number}
export type Cloud = {
  create:(m:Meeting,seats:string[])=>Promise<void>
  lookup:(id:string)=>Promise<string>
  submit:(id:string,answer:Answer)=>Promise<void>
  subscribe:(id:string,receive:(answers:Answer[])=>void,fail:()=>void)=>()=>void
  remove:(id:string,seat:string)=>Promise<void>
  close:(id:string)=>Promise<void>
}

// A single document per normalized nickname prevents two browsers claiming the same seat.
export async function seatId(id:string,name:string) {
  const data=new TextEncoder().encode(id+'|'+name.trim().normalize('NFC'))
  const digest=await crypto.subtle.digest('SHA-256',data)
  return Array.from(new Uint8Array(digest,0,16),b=>b.toString(16).padStart(2,'0')).join('')
}

async function loadConfig() {
  const response=await fetch('./firebase.json',{cache:'no-store'})
  const ids=await response.json()
  const emulator=location.hostname==='127.0.0.1' && ids.projectId==='demo-timecap'
  let config=ids
  if(!emulator){
    if(!/^[a-z0-9-]{6,30}$/.test(ids.projectId))throw Error('프로젝트 설정을 확인해 주세요.')
    try {
      const url='https://'+ids.projectId+'-config.web.app/timecap.json'
      const remote=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'})
      if(!remote.ok)throw Error()
      const data=await remote.json()
      if(data.projectId!==ids.projectId||data.appId!==ids.appId||!data.apiKey)throw Error()
      config={projectId:ids.projectId,appId:ids.appId,apiKey:data.apiKey}
    } catch {
      throw Error('공유 저장소 설정을 불러오지 못했어요. 연결을 확인하고 잠시 후 다시 시도해 주세요.')
    }
  }
  return {config,emulator}
}

// Load public settings and modules concurrently. No sign-in or writes during preloading.
function loadResources() {
  const sdk=(part:string)=>import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/13.5.1/firebase-'+part+'.js')
  return Promise.all([loadConfig(),sdk('app'),sdk('auth'),sdk('firestore')] as const)
}
let resources:ReturnType<typeof loadResources>|undefined
export function prepareCloud() {
  return resources??=loadResources().catch(error=>{resources=undefined;throw error})
}

async function firebase():Promise<Cloud> {
  const [{config,emulator},appSDK,authSDK,dbSDK]=await prepareCloud()
  const app=appSDK.getApps().length?appSDK.getApp():appSDK.initializeApp(config)
  const auth=authSDK.getAuth(app)
  const db=dbSDK.getFirestore(app)
  if(emulator){
    authSDK.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true})
    dbSDK.connectFirestoreEmulator(db,'127.0.0.1',8080)
  }
  await auth.authStateReady()
  const user=auth.currentUser??(await authSDK.signInAnonymously(auth)).user
  const poll=(id:string)=>dbSDK.doc(db,'polls',id)
  const answers=(id:string)=>dbSDK.collection(poll(id),'answers')
  const seatRef=(id:string,seat:string)=>dbSDK.doc(answers(id),seat)
  return {
    create:(meeting,seats)=>dbSDK.setDoc(poll(meeting.id),{
      info:encodeMeeting(meeting),owner:user.uid,seats,created:dbSDK.serverTimestamp()
    }),
    async lookup(id) {
      const doc=await dbSDK.getDocFromServer(poll(id))
      if(!doc.exists()) throw new Error('삭제된 모임이거나 초대 주소가 잘못됐어요.')
      return doc.data().info
    },
    submit:(id,{seat,cipher,version})=>dbSDK.setDoc(seatRef(id,seat),{cipher,version,author:user.uid}),
    subscribe:(id,receive,fail)=>dbSDK.onSnapshot(answers(id),{includeMetadataChanges:true},
      (snapshot:any)=>{
        if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return
        receive(snapshot.docs.map((doc:any)=>({...doc.data(),seat:doc.id})))
      },fail),
    remove:(id,seat)=>dbSDK.deleteDoc(seatRef(id,seat)),
    async close(id) {
      const snapshot=await dbSDK.getDocsFromServer(answers(id))
      const batch=dbSDK.writeBatch(db)
      snapshot.docs.forEach((doc:any)=>batch.delete(doc.ref))
      batch.delete(poll(id))
      await batch.commit()
    }
  }
}
let pending:Promise<Cloud>|undefined
export function cloud() {
  return pending??=firebase().catch(error=>{pending=undefined;throw error})
}

export function message(e:unknown) {
  const code=(e as {code?:string})?.code
  if(code==='permission-denied')return '이미 다른 브라우저에서 제출한 이름이거나 수정 권한이 없어요. 주최자에게 확인해 주세요.'
  if(!code && e instanceof Error && /[가-힣]/.test(e.message))return e.message
  return '저장소에 연결하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.'
}

export async function publish(m:Meeting,service:Cloud) {
  const seats=await Promise.all(m.names.map(n=>seatId(m.id,n)))
  if(new Set(seats).size!==seats.length)throw new Error('같은 이름은 구별할 수 있게 적어 주세요.')
  await service.create(m,seats)
}
export async function lookup(id:string,service:Cloud) {
  if(!/^[\w-]{16}$/.test(id))throw new Error('초대 링크를 확인해 주세요.')
  const meeting=readInvite(await service.lookup(id))
  if(meeting.id!==id)throw new Error('모임 정보가 일치하지 않아요.')
  return meeting
}
export async function submit(m:Meeting,v:Vote,service:Cloud) {
  const seat=await seatId(m.id,v.name)
  await service.submit(m.id,{seat,cipher:await seal(m,v),version:v.version})
}

export function watch(room:Room,service:Cloud,update:(votes:Vote[],skipped:number)=>void,fail:()=>void) {
  let revision=0
  const unsubscribe=service.subscribe(room.meeting.id,async answers=>{
    const turn=++revision
    const list=await Promise.allSettled(answers.map(async row=>{
      const vote=await openReply(room,row.cipher)
      if(row.version!==vote.version || row.seat!==await seatId(room.meeting.id,vote.name))
        throw new Error('응답 정보가 일치하지 않아요.')
      return vote
    }))
    if(turn!==revision)return
    const votes=list.flatMap(v=>v.status==='fulfilled'?[v.value]:[])
    update(votes,list.length-votes.length)
  },fail)
  return ()=>{revision++;unsubscribe()}
}
