export function microphone(status,submit,button,options={}){
 let state='idle',session
 function set(next,msg){
 state=next
 if(button){
 button.textContent=({idle:'◉ Voice',opening:'Opening…',recording:'■ Send',waiting:'Working…'})[state]
 button.disabled=['opening','waiting'].includes(state)
 button.setAttribute('aria-pressed',String(state==='recording'))
 }
 status(msg)
 }
 function stop(cancel=false){
 if(!session)return
 if(cancel)session.cancelled=true
 if(state==='opening')session.early=true
 if(state==='recording'&&session.r.state==='recording'){
 set('waiting',cancel?'Cancelled':'Transcribing locally…')
 session.r.stop()
 }
 }
 async function start(){
 if(state!=='idle')return
 const s=session={parts:[]}
 set('opening','Allow microphone access in Chrome')
 function release(){
 clearTimeout(s.limit)
 cancelAnimationFrame(s.frame)
 s.stream?.getTracks().forEach(t=>t.stop())
 s.ctx?.close().catch(()=>{})
 }
 function finish(msg){session=null;set('idle',msg);options.idle?.(msg)}
 try{
 window.speechSynthesis?.cancel()
 s.ctx=new AudioContext()
 await s.ctx.resume()
 s.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})
 if(s.early){release();return finish('Microphone ready. Hold Space again to speak.')}
 const meter=s.ctx.createAnalyser(),samples=new Float32Array(1024)
 meter.fftSize=samples.length
 s.ctx.createMediaStreamSource(s.stream).connect(meter)
 const r=s.r=new MediaRecorder(s.stream)
 r.ondataavailable=e=>s.parts.push(e.data)
 r.onstop=async()=>{
 release()
 if(s.cancelled)return finish('Voice cancelled')
 set('waiting','Transcribing locally…')
 try{
 const raw=await new Blob(s.parts).arrayBuffer()
 const decoder=new OfflineAudioContext(1,1,16000)
 const decoded=await decoder.decodeAudioData(raw)
 const audio=decoded.getChannelData(0)
 const response=await fetch('/api/voice',{method:'POST',headers:{'X-Language':localStorage.fridayLanguage||'en'},body:audio,signal:AbortSignal.timeout(90000)})
 const data=await response.json()
 if(!response.ok)throw Error(data.error)
 if(s.cancelled)return finish('Voice cancelled')
 if(/[\u0900-\u097f]/.test(data.text)){
 const sara=await import('/sara/roman.js')
 data.text=(await sara.runRomanize(data.text)).text
 }
 if(s.cancelled)return finish('Voice cancelled')
 finish('Heard “'+data.text+'”')
 submit(data.text)
 }catch(e){finish(e.name==='EncodingError'?'Recording too short. Try again.':e.message)}
 }
 r.start()
 set('recording','Listening…')
 const since=performance.now()
 let last=0
 function draw(t){
 if(state!=='recording')return
 if(t-last>120){
 meter.getFloatTimeDomainData(samples)
 const level=Math.min(10,Math.round(Math.sqrt(samples.reduce((a,x)=>a+x*x,0)/samples.length)*105))
 if(options.auto?.()){
 if(level>=2){s.last=t;s.hits=(s.hits||0)+1}
 if(s.hits>=2&&t-s.last>1000)return stop()
 if(!s.last&&t-since>7000)return stop(true)
 }
 status('Listening '+Math.floor((t-since)/1000)+'s · '+'▰'.repeat(level)+'▱'.repeat(10-level)+(button?' · Send to finish':' · Release Space'))
 last=t
 }
 s.frame=requestAnimationFrame(draw)
 }
 draw(since)
 s.limit=setTimeout(()=>stop(),24000)
 }catch(e){
 release()
 finish(({NotAllowedError:'Microphone blocked. Allow it in site settings, then retry.',NotFoundError:'No microphone detected.',NotReadableError:'Microphone busy. Check system sound settings.'})[e.name]||'Cannot record: '+e.message)
 }
 }
 if(button)button.onclick=()=>state==='recording'?stop():start()
 addEventListener('keydown',e=>{if(e.key==='Escape')stop(true)})
 addEventListener('pagehide',()=>stop(true))
 addEventListener('blur',()=>{if(!button)stop(true)})
 return {start,cancel:()=>stop(true),stop:()=>stop(),holding:()=>state==='opening'||state==='recording'}
}
