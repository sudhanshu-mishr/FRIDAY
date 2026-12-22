import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {existsSync} from 'node:fs'

let worker, pending
export function warmVoice(){
 if(worker||!existsSync('.local/piper/bin/python')||!existsSync('.local/amy.onnx'))return
 const child=spawn('.local/piper/bin/python',['-u','talk.py'],{stdio:['pipe','pipe','inherit']})
 worker=child
 function failed(){
  if(worker!==child)return
  worker=null
  pending?.(null)
  child.kill()
 }
 child.on('error',failed)
 child.on('exit',failed)
 child.stdin.on('error',failed)
 createInterface({input:child.stdout}).on('line',line=>{
  if(worker===child)pending?.(line.startsWith('UklG')?Buffer.from(line,'base64'):null)
 })
}
const clips=new Map()
export function synthesize(text){
 if(clips.has(text))return Promise.resolve(clips.get(text))
 warmVoice()
 if(!worker||pending)return Promise.resolve(null)
 return new Promise(resolve=>{
  const timeout=setTimeout(()=>{worker?.kill();worker=null;pending(null)},20000)
  pending=audio=>{
   clearTimeout(timeout)
   pending=null
   if(audio&&['I’m listening.','Hello! How can I help?'].includes(text))clips.set(text,audio)
   resolve(audio)
  }
  worker.stdin.write(JSON.stringify(text)+'\n')
 })
}
export async function streamReply(prompt,res,api,model){
 const abort=new AbortController()
 res.once('close',()=>abort.abort())
 res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'})
 const send=item=>res.write(JSON.stringify(item)+'\n')
 try{
  if(/cloud/i.test(model))throw Error('Choose an installed local Ollama model.')
  const r=await fetch(api+'generate',{method:'POST',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(60000)]),
   headers:{'Content-Type':'application/json'},body:JSON.stringify({
    model,prompt,stream:true,keep_alive:'10m',
    system:'You are Friday, a local voice assistant. Answer the latest question immediately in one or two short spoken sentences. No markdown, lists, labels or JSON. Never claim to have searched online.',
    options:{num_predict:80,num_ctx:2048,temperature:0.35}
   })})
  if(!r.ok)throw Error(r.status===404?'Model missing. Run ollama pull '+model:'Ollama returned '+r.status+'. Check ollama ps and available RAM.')
  let buffer='',heard=false
  for await(const part of r.body.pipeThrough(new TextDecoderStream())){
   buffer+=part
   const rows=buffer.split('\n')
   buffer=rows.pop()
   for(const row of rows){
    if(!row.trim())continue
    const data=JSON.parse(row)
    if(data.error)throw Error('Ollama could not finish this answer. Check available memory.')
    if(data.response){send({text:data.response});heard ||= !!data.response.trim()}
    if(data.done&&heard){send({done:true});return}
   }
  }
  throw Error('Ollama returned no complete answer. Retry or check ollama ps.')
 }catch(e){
  if(!abort.signal.aborted)send({error:e.name==='TimeoutError'?'Ollama took over 60 seconds. Try gemma3:1b.':e instanceof TypeError?'Cannot reach Ollama. Check ollama list.':e.message})
 }finally{res.end()}
}
