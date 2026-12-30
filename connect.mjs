// Run in the owner's Cloud Shell. Never write the browser key to a checkout or logs.
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const {projectId,appId}=JSON.parse(readFileSync(new URL('./public/firebase.json',import.meta.url)))
const origin='https://jhp0505.github.io'
const site=projectId+'-config'
const target='https://'+site+'.web.app/timecap.json'
const services=['identitytoolkit.googleapis.com','securetoken.googleapis.com','firestore.googleapis.com']
const referrer=origin+'/*'
function restricted(data) {
  const r=data?.restrictions
  const refs=r?.browserKeyRestrictions?.allowedReferrers
  return refs?.length===1 && refs[0]===referrer && r.apiTargets?.length===services.length &&
    services.every(name=>r.apiTargets.some(t=>t.service===name && !t.methods?.length))
}
function verifyConfig(data) {
  const result=data.sdkConfig??data
  if(result.projectId!==projectId||result.appId!==appId||!result.apiKey)
    throw Error('Firebase 앱 주소와 프로젝트 설정을 확인하세요.')
  return {projectId,appId,apiKey:result.apiKey}
}
async function run(dir) {
  const project='--project='+projectId
  function exec(cmd,args,interactive=false){
    const res=spawnSync(cmd,args,{cwd:dir,encoding:'utf8',
      stdio:interactive?'inherit':['ignore','pipe','pipe']})
    if(res.status!==0){
      const safe=(res.stderr||'').split('\n').filter(line=>/PERMISSION_DENIED|NOT_FOUND|not logged|not authenticated|not currently|reauthentication|has not been used/i.test(line)).slice(0,1).join('').replace(/AIza[\w-]+/g,'[비공개]')
      throw Error(cmd+' '+args.slice(0,3).join(' ')+' 실패. Cloud Shell 계정과 프로젝트 권한을 확인하세요. '+safe)
    }
    return res.stdout
  }
  const gcloud=(...args)=>exec('gcloud',[...args,project,'--quiet'])
  const keys=(...args)=>JSON.parse(gcloud('services','api-keys',...args,'--format=json'))
  const fb=(...args)=>exec('npx',['-y','firebase-tools@latest',...args,project,'--non-interactive'])
  console.log('대상 프로젝트',projectId,'· TimeCap 전용 웹 키와 별도 설정 사이트를 준비합니다.')
  const config=verifyConfig(JSON.parse(fb('apps:sdkconfig','WEB',appId,'--json')).result)
  gcloud('services','enable','apikeys.googleapis.com')
  const candidates=keys('list').filter(k=>k.name.startsWith('projects/'+appId.split(':')[1]+'/locations/global/keys/'))
  const key=candidates.find(k=>keys('get-key-string',k.name).keyString===config.apiKey)
  if(!key)throw Error('해당 웹 앱과 일치하는 키를 찾지 못했어요. 프로젝트를 확인하세요.')
  if(!restricted(keys('describe',key.name))) {
    console.log('이 웹 키의 허용 범위를 GitHub Pages와 Firebase 인증, Firestore로 제한합니다.')
    gcloud('services','api-keys','update',key.name,'--allowed-referrers='+referrer,...services.map(s=>'--api-target=service='+s))
  }
  if(!restricted(keys('describe',key.name)))throw Error('사용 제한 검증 실패. 설정을 배포하지 않았어요.')
  console.log('TimeCap 웹 키 제한 확인 완료')
  // Create an isolated site. Do not replace an existing site owned by another app.
  const sites=JSON.parse(fb('hosting:sites:list','--json')).result
  if(!(sites.sites??sites).some(s=>s.name?.endsWith('/sites/'+site)||s.siteId===site)){
    fb('hosting:sites:create',site)
  }else{
    const r=await fetch(target)
    if(r.status!==404&&(!r.ok||(await r.json()).appId!==appId))throw Error('기존 설정 사이트가 일치하지 않아요.')
    const root=await fetch('https://'+site+'.web.app/')
    if(root.status!==404)throw Error('기존 홈페이지가 있어 중단했어요.')
  }
  mkdirSync(join(dir,'web'))
  writeFileSync(join(dir,'web/timecap.json'),JSON.stringify(config),{mode:0o600})
  const headers=[{source:'/timecap.json',headers:[
    {key:'Access-Control-Allow-Origin',value:origin},
    {key:'Cache-Control',value:'no-store'}
  ]}]
  writeFileSync(join(dir,'firebase.json'),JSON.stringify({hosting:{site,public:'web',headers}}))
  fb('deploy','--only','hosting')
  for(let i=0;i<10;i++){
    const r=await fetch(target,{headers:{Origin:origin}})
    if(r.ok&&r.headers.get('access-control-allow-origin')===origin&&
      verifyConfig(await r.json()).apiKey===config.apiKey){
      console.log('TimeCap 연결 완료 · 설정값을 공유하지 마세요.');return
    }
    await new Promise(resolve=>setTimeout(resolve,3000))
  }
  throw Error('설정 사이트 반영이 지연되고 있어요. 잠시 후 다시 실행해 주세요.')
}

if(process.argv[2]==='--check'){
  const r={browserKeyRestrictions:{allowedReferrers:[referrer]},apiTargets:services.map(service=>({service}))}
  assert.ok(restricted({restrictions:r}))
  assert.ok(!restricted({restrictions:{...r,apiTargets:[...r.apiTargets,{service:'other'}]}}))
  assert.ok(!restricted({restrictions:{...r,browserKeyRestrictions:{allowedReferrers:['*']}}}))
  assert.throws(()=>verifyConfig({projectId,appId:'other',apiKey:'test'}))
  assert.ok(!('apiKey' in JSON.parse(readFileSync(new URL('./public/firebase.json',import.meta.url)))))
  console.log('Browser config restrictions verified')
}else{
  const dir=mkdtempSync(join(tmpdir(),'timecap-'))
  try{await run(dir)}catch(e){console.error(e.message.replace(/AIza[\w-]+/g,'[비공개]'));process.exitCode=1}
  finally{rmSync(dir,{force:true,recursive:true})}
}
