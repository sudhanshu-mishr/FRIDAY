import {assistant,speak} from './assistant.js'
const $=s=>document.querySelector(s), main=$('main'), input=$('input'), cam=$('#cam')
const say=s=>$('#notice').textContent=s, clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const sky=$('#sky').getContext('2d'), ctx=$('#hands').getContext('2d')
let W,H,z=0,playing=false,sound,tracker,frame=-1,active=[],lastClap=0
function move(a,x,y){
 a.style.left=clamp(x,0,W-a.offsetWidth)+'px'
 a.style.top=clamp(y,78,H-120-a.offsetHeight)+'px'
}
function fit(){
 W=innerWidth;H=innerHeight
 for(const c of [sky,ctx]){c.canvas.width=W;c.canvas.height=H}
 for(const a of main.children)move(a,a.offsetLeft,a.offsetTop)
}
onresize=fit;fit()
function panel(label,title,body,x=40+z*30%(W/3),y=100+z*34%(H/3)){
 const a=document.createElement('article')
 a.innerHTML='<nav><span></span><button title="Expand">⤢</button><button title="Close">×</button></nav><section><h2></h2></section>'
 const [bar,s]=a.children
 bar.firstChild.textContent=label
 s.firstChild.textContent=title;s.append(body)
 main.append(a);move(a,x,y)
 a.style.zIndex=++z
 a.close=()=>{a.querySelector('video')?.srcObject?.getTracks().forEach(t=>t.stop());a.remove()}
 a.expand=()=>{
 a.style.width=a.style.width?'':'min(640px,94vw)'
 move(a,a.offsetLeft,a.offsetTop)
 }
 bar.lastChild.onclick=a.close;bar.children[1].onclick=a.expand
 bar.ondblclick=e=>{if(!e.target.closest('button'))a.expand()}
 a.onpointerdown=()=>a.style.zIndex=++z
 bar.onpointerdown=e=>{
 if(e.target.closest('button'))return
 bar.setPointerCapture(e.pointerId)
 const dx=e.clientX-a.offsetLeft,dy=e.clientY-a.offsetTop
 bar.onpointermove=p=>move(a,p.clientX-dx,p.clientY-dy)
 bar.onlostpointercapture=()=>bar.onpointermove=null
 }
 s.action=(name,fn)=>{const b=document.createElement('button');b.textContent=name;b.onclick=fn;s.append(b);move(a,a.offsetLeft,a.offsetTop)}
 return s
}
function guide(){
 const s=panel('01   /   WORKSPACE','Explore FRIDAY','Pinch your thumb and index finger over a panel to grab it. Release to drop, or flick sideways to dismiss. Pinch with both hands on one panel to resize.',W*.055,H*.27)
 s.action('Try a sample diagram  →',()=>diagram('How a gesture works',['Camera frame','21 hand landmarks','Pinch detection','Panel movement']))
}
function diagram(title,steps){
 const s=panel('FLOW   /   DIAGRAM',title,'',W*.65,H*.23)
 steps.forEach((step,j)=>{if(j){const i=document.createElement('i');i.textContent='↓';s.append(i)}
 const b=document.createElement('b');b.textContent=step;s.append(b)})
 move(s.parentNode,s.parentNode.offsetLeft,s.parentNode.offsetTop)
}
guide();$('#help').onclick=guide
if(W>850){
 const s=panel('02   /   SOUND','Play the air','Draw across the strings with your fingertips or mouse. Clap once in camera mode to switch back.',W*.94-330,H*.39)
 s.action('♫   Enter strings',()=>toggle())
}
const history=[]
$('form').onsubmit=async e=>{
 e.preventDefault()
 const q=input.value.trim();if(!q)return
 input.value=''
 await ask(q)
}
async function conversation(prompt,voice,node){
 const response=await fetch('/conversation',{method:'POST',body:prompt,signal:voice.signal})
 if(!response.ok)throw Error(await response.text())
 let answer='',buffer='',pending='',done=false,failed
 let playback=Promise.resolve()
 const queue=chunk=>{
 playback=playback.then(()=>{if(!failed&&!voice.signal.aborted)return voice.sayChunk(chunk)}).catch(e=>{failed=e})
 }
 for await(const part of response.body.pipeThrough(new TextDecoderStream())){
 buffer+=part
 const rows=buffer.split('\n')
 buffer=rows.pop()
 for(const row of rows){
 if(!row.trim())continue
 const event=JSON.parse(row)
 if(event.error)throw Error(event.error)
 if(event.done)done=true
 if(!event.text)continue
 answer+=event.text
 pending+=event.text
 node.textContent=answer
 const boundary=pending.search(/[.!?](?:\s|$)/)
 if(boundary>=0){
 queue(pending.slice(0,boundary+1).trim())
 pending=pending.slice(boundary+1)
 }
 }
 }
 if(!done)throw Error('Voice response interrupted.')
 if(pending.trim())queue(pending.trim())
 await playback
 return {answer,model:'Local voice',failed}
}
async function ask(q,voice){
 let answer
 const s=panel('LOCAL   /   AI',q,'Thinking…')
 try{
 const prompt=[...history,'User: '+q].join('\n')
 let d
 if(voice)d=await conversation(prompt,voice,s.lastChild)
 else{
 const r=await fetch('/ask',{method:'POST',body:prompt})
 if(!r.ok)throw Error(await r.text())
 d=await r.json()
 }
 answer=d.answer
 history.push('User: '+q.slice(0,450),'Friday: '+answer.slice(0,550));if(history.length>8)history.splice(0,2)
 s.lastChild.textContent=d.answer+'\n\n'+d.model
 if(Array.isArray(d.steps)&&d.steps.length)s.action('Quick flow ↗',()=>diagram(q,d.steps))
 s.action('Explore interactive diagram ↗',()=>{sessionStorage.setItem('topic',q.slice(0,300));location.href='/diagrams'})
 s.action('Read aloud',()=>speak(d.answer).catch(e=>say(e.message)))
 if(d.failed)throw d.failed
 }catch(err){
 if(!answer)s.lastChild.textContent=err.name==='AbortError'?'Cancelled':err.message
 s.action('Restore question',()=>input.value=q)
 if(voice)throw err
 }
 move(s.parentNode,s.parentNode.offsetLeft,s.parentNode.offsetTop)
 return answer
}
assistant($('#controls'),say,ask)
$('#share').onclick=async()=>{
 try{
 const stream=await navigator.mediaDevices.getDisplayMedia({video:true})
 const v=document.createElement('video');v.autoplay=v.muted=true;v.srcObject=stream
 const s=panel('LIVE   /   SCREEN','',v)
 s.parentNode.expand()
 stream.getVideoTracks()[0].onended=()=>s.parentNode.close()
 }catch{say('Screen sharing cancelled or unavailable')}
}
const notes=[48,50,52,55,57,60,62,64,67,69], hits=notes.map(()=>-1000)
function toggle(){
 sound??=new AudioContext();sound.resume()
 playing=!playing;main.hidden=playing
 $('#music').textContent=playing?'Exit strings':'♫ Strings'
 say(playing?'Sweep across the strings · Clap to exit':'Workspace ready')
}
$('#music').onclick=()=>toggle()
function strum(prev,x,y){
 if(!playing||y<105||y>H-155)return
 notes.forEach((n,j)=>{
 const cx=W*(j+1)/11,t=performance.now()
 if((prev-cx)*(x-cx)>0||t-hits[j]<115)return
 hits[j]=t
 const o=sound.createOscillator(),g=sound.createGain(),now=sound.currentTime
 o.type='triangle';o.frequency.value=440*2**((n-69)/12)
 g.gain.setValueAtTime(.17,now);g.gain.exponentialRampToValueAtTime(.0001,now+1.4)
 o.connect(g).connect(sound.destination);o.start();o.stop(now+1.5)
 })
}
onpointermove=e=>strum(e.clientX-e.movementX,e.clientX,e.clientY)
function draw(t){
 sky.clearRect(0,0,W,H)
 sky.fillStyle='#8bd8ee30'
 for(let x=12;x<W;x+=32)for(let y=12;y<H;y+=32)sky.fillRect(x,y,1,1)
 if(playing){
 notes.forEach((n,j)=>{
 const x=W*(j+1)/11,k=Math.exp((hits[j]-t)/260)
 sky.strokeStyle=j%2?'#89f9df':'#8bcaff';sky.lineWidth=1.5+5*k
 sky.beginPath();sky.moveTo(x,100);sky.quadraticCurveTo(x+40*k*Math.sin(t/18),H/2,x,H-155);sky.stroke()
 sky.fillStyle='#caefef';sky.fillText(['C','D','E','G','A'][j%5]+(j<5?3:4),x-6,H-135)
 })
 }else if(!cam.srcObject){
 sky.save();sky.translate(W/2,H*.46)
 const R=Math.min(W*.15,H*.23)
 for(let j=0;j<64;j++){
 sky.beginPath();sky.strokeStyle='hsla('+(166+j)+',96%,72%,.32)';sky.lineWidth=.85
 for(let i=0;i<=180;i++){
 const a=i*Math.PI/90,r=R*(.77+.19*Math.sin(a*3+t*.0007+j*.043)+.05*Math.cos(a*6-j*.04))
 sky.lineTo(r*Math.cos(a+j*.009),r*Math.sin(a+j*.009))
 }
 sky.stroke()
 }
 sky.restore()
 }
 requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function gestures(list,t){
 ctx.clearRect(0,0,W,H)
 const scale=Math.max(W/cam.videoWidth,H/cam.videoHeight)
 const old=[...active]
 active=list.map(hand=>{
 const pts=hand.map(p=>({x:W/2+(.5-p.x)*cam.videoWidth*scale,y:H/2+(p.y-.5)*cam.videoHeight*scale}))
 const tip=pts[8],thumb=pts[4],palm=pts[9]
 const h={x:(tip.x+thumb.x)/2,y:(tip.y+thumb.y)/2,tip,palm,t}
 old.sort((a,b)=>dist(a.palm,palm)-dist(b.palm,palm))
 const prev=old.shift()
 h.down=dist(tip,thumb)<dist(pts[0],palm)*(prev?.down ? .49 : .34)
 if(prev){
 strum(prev.tip.x,tip.x,tip.y)
 h.v=.45*(prev.v||0)+.55*(h.x-prev.x)/Math.max(1,t-prev.t)
 }
 ctx.strokeStyle='#85ffe5aa';ctx.lineWidth=2
 for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]){
 ctx.beginPath();for(const j of chain)ctx.lineTo(pts[j].x,pts[j].y);ctx.stroke()
 }
 ctx.fillStyle=h.down?'#ffe995':'#92ffee'
 for(const p of [...pts,h]){ctx.beginPath();ctx.arc(p.x,p.y,p===h?11:3,0,7);ctx.fill()}
 if(playing)return h
 if(h.down&&!prev?.down){
 const target=document.elementFromPoint(h.x,h.y)
 if(target?.closest('article button'))target.closest('button').click()
 else h.a=target?.closest('article')
 if(h.a)h.a.style.zIndex=++z
 }else if(prev?.a?.isConnected){
 const a=prev.a
 if(h.down){h.a=a;move(a,a.offsetLeft+h.x-prev.x,a.offsetTop+h.y-prev.y)}
 else if(Math.abs(prev.v)>1.25)a.close()
 }
 return h
 })
 if(active.length===2){
 const [a,b]=active,d=dist(a.palm,b.palm)
 if(a.a&&a.a===b.a){
 const el=a.a
 el.style.width=clamp(dist(a,b)+100,250,W*.94)+'px'
 move(el,(a.x+b.x-el.offsetWidth)/2,Math.min(a.y,b.y)-40)
 }else if(d<Math.min(W*.14,120)&&t-lastClap>1300&&t-(window.apart||-1000)<500&&!a.down&&!b.down){
 lastClap=t;toggle()
 }else if(d>W*.32)window.apart=t
 }
}
let lastFrame=0
function track(t){
 if(!cam.srcObject)return
 if(cam.readyState>=2&&cam.currentTime!==frame&&t-lastFrame>=48){
 lastFrame=t
 frame=cam.currentTime
 try{gestures(tracker.detectForVideo(cam,t).landmarks,t)}
 catch(err){stop();say('Tracking stopped: '+err.message);return}
 }
 requestAnimationFrame(track)
}
function stop(){
 cam.srcObject?.getTracks().forEach(t=>t.stop());cam.srcObject=null
 active=[];ctx.clearRect(0,0,W,H);$('#state').textContent='POINTER MODE';$('#camera').textContent='Enable camera'
}
$('#camera').onclick=async e=>{
 if(cam.srcObject)return stop()
 const button=e.currentTarget;button.disabled=true
 say('Starting local hand tracking…')
 try{
 const {FilesetResolver,HandLandmarker}=await import('./vision/vision.mjs')
 tracker??=await HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/vision'),{baseOptions:{modelAssetPath:'/vision/hand.task'},runningMode:'VIDEO',numHands:2})
 cam.srcObject=await navigator.mediaDevices.getUserMedia({video:{width:640,height:480},audio:false})
 await cam.play();$('#state').textContent='TRACKING ON';button.textContent='Stop camera'
 say('Pinch to grab · Flick to dismiss · Clap for strings')
 requestAnimationFrame(track)
 }catch(err){stop();say('Camera unavailable: '+err.message)}
 finally{button.disabled=false}
}
