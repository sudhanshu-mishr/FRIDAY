export function parse(text){
 const clean=text.toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim()
 const wake=/^(hey|hi|hello|he) (friday|freida|frida|friday s|fraiday|fride|phraide|fraide)\b/
 const body=clean.replace(wake,'').trim()
 const commands={
 show:/^(?:show|open|summon|bring up|load) (?:the )?(?:v ?(?:8|eight)(?: engine)?|engine)$|^engine kholo$/,
 start:/^(?:start|ignite|turn on)(?: (?:the )?(?:v ?8 )?engine)?$|^engine chalu karo$/,
 stop:/^(?:stop|turn off|shut down)(?: (?:the )?(?:v ?8 )?engine)?$|^engine band karo$/,
 rev:/^(?:rev|accelerate)(?: the engine| it| engine)?$/,
 apart:/^(?:explode|disassemble|take apart)(?: the engine| engine)?$/,
 assemble:/^(?:assemble|reassemble)(?: the engine| engine)?$/,
 look:/^(?:change look|change material|change finish)$/,
 home:/^(?:go home|home|back home)$/,
 cpu:/^(?:show|open) (?:the )?cpu$/,
 npu:/^(?:show|open) (?:the )?(?:accelerator|npu|ai accelerator)$/,
 pcb:/^(?:show|open) (?:the )?(?:electronics|pcb|circuit board)$/,
 sleep:/^(?:stop listening|go to sleep|goodbye)$/
 }
 return {wake:wake.test(clean),body,action:Object.keys(commands).find(k=>commands[k].test(body))}
}
export async function engineAction(action,engine=window.engine){
 if(!engine)return 'Engine loading. Try again shortly.'
 const state=()=>engine.getState()
 if(state().empty&&['show','start'].includes(action))engine.summon()
 if(action==='start'){
 for(let i=0;i<120&&(!state().formed||state().busy);i++)await new Promise(r=>setTimeout(r,150))
 if(state().busy||!state().formed||state().explodeTarget>.2)return 'Wait for assembly before starting.'
 if(!state().on&&!state().starting)engine.handSnap()
 }
 if(action==='stop'&&(state().on||state().starting))engine.startStop()
 if(action==='rev'){
 if(!state().on)return 'Start the engine first.'
 engine.throttle(true);setTimeout(()=>engine.throttle(false),1800)
 }
 if(action==='apart')engine.takeApart()
 if(action==='assemble')engine.putTogether()
 if(action==='look')engine.cycleLook()
 return 'V8 · '+action
}
