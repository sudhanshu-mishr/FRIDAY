const diagram=location.pathname==='/diagrams'
const bar=document.createElement('div')
bar.style.cssText='position:fixed;bottom:14px;left:14px;z-index:2147483647;background:#061823e8;color:#cbefef;border:1px solid #70decd66;border-radius:14px;padding:10px 14px;font:13px system-ui;pointer-events:auto'
function link(label,path){
 const a=document.createElement('a')
 a.href=path;a.textContent=label;a.style.cssText='color:#8cfade;margin-right:14px'
 bar.append(a)
}
link('← FRIDAY','/')
link(diagram?'V8 engine':'Diagrams',diagram?'/v8/':'/diagrams')
bar.append(diagram?'W demo · T ask · K music':'A show · Enter ignition · M finish')
document.body.append(bar)
if(diagram){
 const topic=sessionStorage.getItem('topic')
 sessionStorage.removeItem('topic')
 if(topic){
 const {requestRoot}=await import('/public/levels.js')
 await requestRoot(topic)
 }
}
if(!diagram){
 const {assistant}=await import('/assistant.js')
 const tip=document.createElement('div')
 bar.append(tip)
 const status=t=>tip.textContent=t
 assistant(bar,status,null,true)
 const action=sessionStorage.v8action
 delete sessionStorage.v8action
 if(action){
 const {engineAction}=await import('/commands.js')
 const check=setInterval(async()=>{
 if(!window.engine)return
 clearInterval(check)
 status(await engineAction(action))
 },350)
 setTimeout(()=>clearInterval(check),120000)
 }
}
