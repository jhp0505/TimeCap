// Run locally or in Google Cloud Shell. Do not print the API key.
import {spawnSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline/promises'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const stateFile='.timecap-setup.json'
const cli=(args,json=false)=>{
  const result=spawnSync('npx',['-y','firebase-tools@latest',...args,...(json?['--json']:[])],{
    stdio:json?['ignore','pipe','inherit']:'inherit',encoding:'utf8',shell:process.platform==='win32'
  })
  if(result.status!==0)throw new Error(args[0]+' 실행 실패. 오류를 해결한 뒤 같은 폴더에서 node setup.mjs를 다시 실행하세요.')
  if(json)return JSON.parse(result.stdout).result
}
const ask=async text=>{
  const prompt=createInterface({input:process.stdin,output:process.stdout})
  try {return (await prompt.question(text)).trim()}finally{prompt.close()}
}
function publicSettings(data) {
  const {projectId,appId,apiKey}=data.sdkConfig??data
  if(![projectId,appId,apiKey].every(v=>typeof v==='string'&&v.length))
    throw new Error('웹 앱 설정을 가져오지 못했습니다.')
  return {projectId,appId}
}
async function run() {
  const previous=existsSync(stateFile)
  const state=previous?JSON.parse(readFileSync(stateFile,'utf8')):{id:'timecap-'+randomBytes(6).toString('hex')}
  const id=state.id
  if(!/^timecap-[a-f0-9]{12}$/.test(id))throw Error('설정 파일을 확인하세요.')
  const save=()=>writeFileSync(stateFile,JSON.stringify(state))
  if(!state.created && previous) throw Error('프로젝트 생성 상태가 불확실합니다. Firebase 콘솔에서 '+id+' 생성 여부를 확인하세요.')
  cli(['--version'])
  cli(['login','--no-localhost'])
  if(!state.created){
    console.log('새 전용 프로젝트 '+id+'와 서울 리전의 기본 Firestore를 준비합니다. 결제 계정은 연결하지 않습니다.')
    if(await ask('새로 만들려면 y를 입력하세요 [y/N] ')!=='y')return
    save()
    cli(['projects:create',id,'--display-name','SnuTIme'])
    state.created=true
    save()
  }
  const project=(args,json=false)=>cli([...args,'--project',id],json)
  if(!state.web){
    const apps=project(['apps:list','WEB'],true)
    if(!apps.length)project(['apps:create','WEB','SnuTIme','--non-interactive'])
    state.web=true
    save()
  }
  if(!state.auth){
    project(['deploy','--only','auth'])
    state.auth=true
    save()
  }
  project(['deploy','--only','firestore:rules'])
  const config=publicSettings(project(['apps:sdkconfig','WEB'],true))
  assert.equal(config.projectId,id)
  console.log('두 식별자만 public/firebase.json에 저장하세요. 키와 토큰을 공유하지 마세요.')
  console.log(JSON.stringify(config))
}
if(process.argv[2]==='--check'){
  const example={projectId:'p',apiKey:'a',appId:'i'}
  assert.deepEqual(publicSettings({sdkConfig:{...example,extra:'omit'}}),{projectId:'p',appId:'i'})
  assert.throws(()=>publicSettings({apiKey:'missing-fields'}))
  console.log('Public config allowlist verified')
}else run().catch(error=>{console.error(error.message);process.exitCode=1})
