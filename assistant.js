import {microphone} from './voice.js'
import {parse,engineAction} from './commands.js'
let audio,controller
function quiet(){
 controller?.abort()
 if(audio){audio.pause();audio.dispatchEvent(new Event('ended'))}
}
export async function speak(text){
 quiet()
 controller=new AbortController()
 const r=await fetch('/speak',{method:'POST',body:text.slice(0,880),signal:controller.signal})
 if(!r.ok)throw Error('Run bash install.sh to enable local speech')
 const url=URL.createObjectURL(await r.blob())
 const a=audio=new Audio(url)
 try{
 const done=new Promise(resolve=>{a.onended=a.onerror=resolve})
 await a.play();await done
 }finally{if(audio===a)audio=null;URL.revokeObjectURL(url)}
}
export function assistant(host,status,ask,engine=false){
 const button=(name,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;host.append(b);return b}
 let mode='off',busy=false,timer,epoch=0
 const lang=button('',()=>{localStorage.fridayLanguage=localStorage.fridayLanguage==='hi'?'en':'hi';language()})
 function language(){lang.textContent=localStorage.fridayLanguage==='hi'?'SARA · Hinglish':'English'}
 language()
 const direct=engine?null:button('Talk',()=>begin('chat'))
 const talk=button(engine?'Voice loop':'Hey Friday',()=>begin(engine?'chat':'wake'))
 function begin(next){
 if(mode!=='off')return end()
 mode=next
 if(direct)direct.hidden=true
 talk.textContent='■ Stop listening'
 cycle()
 }
 const manual=engine?button('Voice'):document.querySelector('#mic')
 const mic=microphone(msg=>status(mode==='wake'?'Say “Hey Friday” · '+msg:msg),handle,manual,{
 auto:()=>mode!=='off',
 idle:msg=>{
 if(/blocked|busy|unavailable|cannot record|no microphone|failed to fetch|error loading/i.test(msg))return end(msg)
 clearTimeout(timer);timer=setTimeout(cycle,500)
 }
 })
 function cycle(){if(mode!=='off'&&!busy&&!document.hidden)mic.start()}
 function end(msg='Listening off'){
 mode='off';epoch++;clearTimeout(timer);quiet();mic.cancel();talk.textContent=engine?'Voice loop':'Hey Friday';if(direct)direct.hidden=false;status(msg)
 }
 addEventListener('keydown',e=>{if(e.key==='Escape')end()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)end()})
 async function handle(text){
 const {wake,body,action}=parse(text)
 if(mode==='wake'&&!wake)return
 const turn=epoch
 if(mode==='wake')mode='chat'
 busy=true;manual.disabled=true
 try{
 if(action==='sleep')return end()
 if(action==='home'){location.href='/';return}
 if(['npu','cpu','pcb'].includes(action)){location.href='/lab#'+action;return}
 if(action&&(engine||!['stop','start'].includes(action)||/engine/i.test(text))){
 if(engine)status(await engineAction(action))
 else {sessionStorage.v8action=action;location.href='/v8/'}
 return
 }
 if(engine){status('Try “show engine”, “start”, “rev”, “stop”, or “disassemble”.');return}
 const reply=wake&&!body?'I’m listening.':await ask(wake?body:text)
 if(reply&&turn===epoch){
 status('Speaking locally · Esc to stop')
 await speak(reply)
 status('Ready')
 }
 }catch(err){if(turn===epoch)status(err.message)}
 finally{busy=false;manual.disabled=false;cycle()}
 }
}
