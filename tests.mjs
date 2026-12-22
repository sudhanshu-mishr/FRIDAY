import test from 'node:test'
import assert from 'node:assert/strict'
import {buildDiagram} from './diagram.mjs'
import {existsSync} from 'node:fs'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
test('turn a four-stroke cycle into connected panes',()=>{
 const graph=buildDiagram('V8',['Intake','Compression','Power','Exhaust'])
 assert.equal(graph.boxes.length,4)
 assert.deepEqual(graph.links.map(e=>[e.from,e.to]),[['b1','b2'],['b2','b3'],['b3','b4']])
})
test('ignore malformed steps and constrain labels',()=>{
 assert.throws(()=>buildDiagram('test',[false,'']))
 assert.equal(buildDiagram('test',['one two three four',null,'end']).boxes[0].label,'one two three')
})
for(const name of ['core','snap-audio']){
 const path='.local/v8-engine/hands/test/'+name+'.test.mjs'
 test('V8 '+name,{skip:!existsSync(path)},async()=>{await promisify(execFile)(process.execPath,[path],{timeout:120000})})
}
import {transcribe} from './speech.mjs'
test('silent or malformed recordings never trigger transcription',async()=>{
 for(const [size,expected] of [[20,400],[32000,422],[1700000,413]]){
 const result=await transcribe([Buffer.alloc(size)],code=>code)
 assert.equal(result,expected)
 }
})
import {parse,engineAction} from './commands.js'
test('wake word, command routing and ordinary questions',()=>{
 assert.deepEqual(parse('Hey Friday, show the V8 engine!'),{wake:true,action:'show',body:'show the v8 engine'})
 assert.equal(parse('How do I start an engine?').action,undefined)
 assert.equal(parse('engine chalu karo').action,'start')
 assert.equal(parse('Open AI accelerator').action,'npu')
 assert.equal(parse('Goodbye').action,'sleep')
 assert.equal(parse('Hey, Freida!').wake,true)
})
test('voice commands do not toggle an already running or stopped engine',async()=>{
 let n=0
 const e={getState:()=>({on:true,formed:true}),handSnap:()=>n++,startStop:()=>n++}
 await engineAction('start',e)
 assert.equal(n,0)
 await engineAction('stop',e)
 assert.equal(n,1)
 e.getState=()=>({on:false,formed:true})
 await engineAction('stop',e)
 assert.equal(n,1)
 await engineAction('start',e)
 assert.equal(n,2)
})

import {streamReply} from './realtime.mjs'
import {EventEmitter} from 'node:events'
async function replyWith(t,upstream){
 const packets=[]
 const res=Object.assign(new EventEmitter(),{
  writeHead(){},write(line){packets.push(JSON.parse(line))},end(){}
 })
 t.mock.method(globalThis,'fetch',upstream)
 await streamReply('question',res,'http://127.0.0.1:11434/api/','gemma3:4b')
 return packets
}
test('spoken turns stream short answers without diagram generation',async t=>{
 const packets=await replyWith(t,async(url,opts)=>{
  const body=JSON.parse(opts.body)
  assert.equal(body.stream,true)
  assert.equal(body.format,undefined)
  assert.ok(body.options.num_predict<=80)
  return new Response('{"response":"Hi."}\n{"done":true}\n')
 })
 assert.deepEqual(packets,[{text:'Hi.'},{done:true}])
})
test('a missing local model names the exact pull command',async t=>{
 const [packet]=await replyWith(t,async()=>new Response('',{status:404}))
 assert.match(packet.error,/ollama pull gemma3:4b/)
})
test('connection failures reach the voice UI',async t=>{
 const [packet]=await replyWith(t,async()=>{throw new TypeError('unreachable')})
 assert.match(packet.error,/Cannot reach Ollama/)
})
