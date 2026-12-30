import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const repo='jhp0505/TimeCap'
const policies=['main','gh-pages'].map(branch=>{
  const rule=JSON.parse(readFileSync(new URL('./rulesets/'+branch+'.json',import.meta.url),'utf8'))
  assert.equal(rule.enforcement,'active')
  assert.deepEqual(rule.conditions.ref_name,{include:['refs/heads/'+branch],exclude:[]})
  assert.deepEqual(rule.bypass_actors,[])
  for(const type of ['deletion','non_fast_forward'])assert.ok(rule.rules.some(r=>r.type===type))
  return rule
})
const check=policies[0].rules.find(r=>r.type==='required_status_checks')
assert.equal(check.parameters.required_status_checks[0].context,'verify')
assert.ok(policies[0].rules.some(r=>r.type==='pull_request'))
assert.equal(policies[1].rules.length,2)
if(process.argv[2]==='--check'){
  console.log('TimeCap ruleset files validated. No remote changes.')
  process.exit(0)
}
const api=(path,payload)=>JSON.parse(execFileSync('gh',['api','repos/'+repo+path,
  ...(payload?['--method','POST','--input','-']:[])],
  {input:payload?JSON.stringify(payload):undefined,encoding:'utf8',stdio:['pipe','pipe','inherit']}))
if(!api('').permissions?.admin)throw Error('TimeCap 관리자 권한이 있는 계정으로 gh auth login을 실행하세요.')
const existing=api('/rulesets?includes_parents=true&per_page=100')
for(const rule of policies){
  const match=existing.find(r=>r.name===rule.name)
  if(match) {
    console.log(rule.name+' 규칙이 이미 있어 변경하지 않았습니다. 상태 '+match.enforcement)
    continue
  }
  const result=api('/rulesets',rule)
  if(result.enforcement!=='active')throw Error(rule.name+' 활성화 여부를 확인하세요.')
  console.log(rule.name+' 활성화 완료')
}
for(const branch of ['main','gh-pages']) {
  const protectedBranch=api('/branches/'+branch).protected
  if(!protectedBranch)throw Error(branch+' 보호 상태를 다시 확인하세요.')
  console.log(branch+' protected')
}
