import {readFile,mkdir,writeFile,rename} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('./.local/models/',import.meta.url))
const id='Xenova/whisper-tiny.en'
const models={}
let busy=false
async function load(name=id){
 const {env,pipeline}=await import('@huggingface/transformers')
 env.localModelPath=root
 env.allowRemoteModels=false
 return pipeline('automatic-speech-recognition',name,{dtype:'q8',device:'cpu',session_options:{intraOpNumThreads:3,interOpNumThreads:1}})
}
export async function install(){
 const files=await readFile(new URL('./voice.sha256',import.meta.url),'utf8')
 for(const line of files.trim().split('\n')){
 const [hash,file]=line.split(/\s+/)
 const out=join(root,id,file)
 const valid=b=>createHash('sha256').update(b).digest('hex')===hash
 if(valid(await readFile(out).catch(()=>Buffer.alloc(0))))continue
 await mkdir(dirname(out),{recursive:true})
 console.log('Downloading',file)
 const r=await fetch('https://huggingface.co/'+id+'/resolve/main/'+file)
 if(!r.ok)throw Error('Model download failed: '+r.status+' '+file)
 const bytes=Buffer.from(await r.arrayBuffer())
 if(!valid(bytes))throw Error('Model checksum mismatch: '+file)
 await writeFile(out+'.part',bytes)
 await rename(out+'.part',out)
 }
 await load()
 console.log('Offline English voice ready')
}
export async function transcribe(req,json){
 if(busy)return json(429,{error:'Already transcribing. Try again shortly.'})
 const chunks=[]
 let size=0
 for await(const b of req){
 size+=b.length
 if(size>16000*4*26)return json(413,{error:'Recording too long'})
 chunks.push(b)
 }
 if(size%4||size<16000)return json(400,{error:'Hold a little longer and speak.'})
 const audio=new Float32Array(Uint8Array.from(Buffer.concat(chunks)).buffer)
 let energy=0
 for(const x of audio)energy+=x*x
 if(!Number.isFinite(energy)||energy/audio.length<1e-6)return json(422,{error:'No sound detected. Check your microphone input.'})
 if(busy)return json(429,{error:'Already transcribing.'})
 busy=true
 try{
 const hi=req.headers?.['x-language']==='hi'
 const name=hi?'onnx-community/whisper-base':id
 const model=models[name]??=await load(name)
 const {text}=await model(audio,{max_new_tokens:110,...(hi?{language:"hindi",task:"transcribe"}:{})})
 const transcript=text.trim()
 if(!transcript||/^\[.*\]$/.test(transcript))return json(422,{error:'No speech detected. Try again.'})
 return json(200,{text:transcript})
 }catch(err){
 console.error(err.message)
 return json(503,{error:'Voice model unavailable. Run bash install.sh and restart FRIDAY.'})
 }finally{busy=false}
}
