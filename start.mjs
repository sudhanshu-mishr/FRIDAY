import {warmVoice,synthesize,streamReply} from './realtime.mjs'
import {transcribe} from './speech.mjs'
import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {execFile} from 'node:child_process'
import {buildDiagram} from './diagram.mjs'
const host='127.0.0.1:4818', url='http://'+host
const api='http://127.0.0.1:11434/api/'
const lite='.local/ai-interactive-interface-lite/'
const engine='.local/v8-engine/'
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',wasm:'application/wasm',json:'application/json',wav:'audio/wav'}
function resolveRoute(p){
 if(!/^\/[a-zA-Z0-9_./-]*$/.test(p)||p.includes('..'))return
 if(['/lab.js','/assistant.js','/commands.js'].includes(p))return p.slice(1)
 if(p==='/lab')return 'lab.html'
 if(p==='/sara/roman.js')return '.local/roman.js'
 if(p.startsWith('/sara/models/romanizer/'))return '.local/sara/web/public/'+p.slice(6)
 if(p.startsWith('/sara/onnx/ort-wasm-'))return 'node_modules/onnxruntime-web/dist/'+p.slice(11)
 if(p==='/')return 'index.html'
 if(['/voice.js','/app.js','/bridge.js','/style.css'].includes(p))return p.slice(1)
 if(p==='/diagrams')return lite+'public/index.html'
 if(/^\/(public|vendor)\//.test(p))return lite+p.slice(1)
 if(p==='/v8/')return engine+'index.html'
 if(p.startsWith('/v8/node_modules/three/'))return p.slice(4)
 if(/^\/v8\/(src|spec|audio|hands|cache)\//.test(p))return engine+p.slice(4)
 if(p==='/vision/hand.task')return lite+'vendor/hand_landmarker.task'
 const mp='node_modules/@mediapipe/tasks-vision/'
 if(p==='/vision/vision.mjs')return mp+'vision_bundle.mjs'
 if(p.startsWith('/vision/vision_wasm_'))return mp+'wasm/'+p.slice(8)
}
async function generate(prompt,isDiagram){
 const model=process.env.HALO_MODEL||'gemma3:4b'
 const system=isDiagram?'Return JSON {"title":"topic","steps":["step one","step two"]}. Give 4 to 7 ordered stages explaining the requested focus within its parent topic. Each stage must be a distinct short label of 1 to 3 words.':'Reply with JSON {"answer":"clear direct answer up to 100 words","steps":["short label","short label"]}. Include 3 to 5 ordered steps for a useful visual explanation.'
 if(/cloud/i.test(model))throw Error('Local models only')
 const r=await fetch(api+'generate',{method:'POST',signal:AbortSignal.timeout(180000),headers:{'Content-Type':'application/json'},body:JSON.stringify({model,prompt,stream:false,keep_alive:'10m',options:{num_ctx:2048,num_predict:320},format:'json',system})})
 if(!r.ok)throw Error()
 return {...JSON.parse((await r.json()).response),model}
}

http.createServer(async(req,res)=>{
 const send=(code,data,type='text/plain')=>res.writeHead(code,{'Content-Type':type,'X-Frame-Options':'DENY','Cache-Control':'no-cache'}).end(data)
 const json=(code,data)=>send(code,JSON.stringify(data),'application/json')
 if(req.headers.host!==host)return send(403,'Bad host')
 const p=req.url.split('?')[0], isDiagram=p==='/api/diagram'
 if(p==='/speak'&&req.method==='POST'){
 if(req.headers.origin!==url)return send(403,'Bad origin')
 let msg=''
 req.setEncoding('utf8')
 for await(const s of req){msg+=s;if(msg.length>900)return send(413,'Too long')}
 const audio=await synthesize(msg)
 if(!audio)return send(503,'Local speech failed. Check the server terminal or run bash install.sh.')
 return send(200,audio,'audio/wav')
 }
 if(p==='/api/voice'&&req.method==='POST'){
 if(req.headers.origin!==url)return send(403,'Bad origin')
 try{return await transcribe(req,json)}catch{return json(400,{error:'Recording interrupted'})}
 }
 if((p==='/ask'||p==='/conversation'||isDiagram)&&req.method==='POST'){
 if(req.headers.origin!==url)return send(403,'Bad origin')
 try{
 let prompt=''
 req.setEncoding('utf8')
 for await(const s of req){prompt+=s;if(prompt.length>8000)return json(413,{error:'Question too long'})}
 if(p==='/conversation')return streamReply(prompt,res,api,process.env.HALO_MODEL||'gemma3:4b')
 const t=Date.now()
 if(isDiagram){
 const {topic,path=[]}=JSON.parse(prompt)
 if(typeof topic!=='string'||!topic.trim()||!Array.isArray(path))return json(400,{error:'Invalid topic'})
 const d=await generate('Topic: '+topic+'\nFocus path: '+path.join(' > '),true)
 return json(200,{diagram:buildDiagram(d.title||path.at(-1)||topic,d.steps),ms:Date.now()-t,attempts:1,waitedMs:Date.now()-t})
 }
 const data=await generate(prompt,false)
 if(typeof data.answer!=='string')return send(502,'Unexpected model response. Try again.')
 return json(200,data)
 }catch{
 const error='Could not generate an answer. Check Ollama and the selected model, then retry.'
 return isDiagram?json(502,{error}):send(502,error)
 }
 }
 const file=resolveRoute(p)
 if(!file)return send(404,'Missing')
 try{
 let data=await readFile(new URL(file,import.meta.url))
 if(p==='/diagrams'||p==='/v8/')data=data.toString().replace('</body>','<script type="module" src="/bridge.js"></script></body>')
 if(p==='/public/voice.js')data=data.toString().split('const SR =')[0]+`
 import {microphone} from '/voice.js'
 const mic=microphone(msg=>showCaption(msg,true,5000),submitTopic)
 export const isHolding=mic.holding,startListening=mic.start,stopListening=mic.stop
 `
 if(p==='/public/levels.js')data=data.toString().replace(/\bprefetchChildren\(level\);/g,'')
 if(p.startsWith('/public/')&&file.endsWith('.js'))data=data.toString().replaceAll('Claude Code','Ollama')
 send(200,data,types[file.split('.').pop()]||'application/octet-stream')
 }catch{send(404,'Missing module. Run npm ci and npm run setup in FRIDAY.')}
}).listen(4818,'127.0.0.1',()=>{
 warmVoice()
 if(process.env.FRIDAY_PRELOAD!=='0'){
 const model=process.env.HALO_MODEL||'gemma3:4b'
 if(!/cloud/i.test(model))fetch(api+'generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,prompt:'',stream:false,keep_alive:'10m',options:{num_ctx:2048}}),signal:AbortSignal.timeout(60000)}).then(r=>r.text()).catch(()=>console.warn('Ollama preload unavailable. Check ollama list.'))
 }
 console.log('FRIDAY • '+url)
 if(!process.env.NO_OPEN)execFile(process.platform==='win32'?'explorer.exe':process.platform==='darwin'?'open':'xdg-open',[url],()=>{})
})
