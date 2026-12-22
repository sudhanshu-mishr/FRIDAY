import * as T from 'three'
import {OrbitControls} from '/v8/node_modules/three/examples/jsm/controls/OrbitControls.js'
const $=s=>document.querySelector(s)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
document.body.prepend(renderer.domElement)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,100)
camera.position.set(5,7,9)
const controls=new OrbitControls(camera,renderer.domElement)
controls.enableDamping=true;controls.enablePan=false;controls.minDistance=4;controls.maxDistance=23
const light=new T.DirectionalLight(0xffeed8,3)
light.position.set(3,7,4)
const rim=new T.DirectionalLight(0x55ceff,3)
rim.position.set(-3,2,-5)
scene.add(light,rim,new T.HemisphereLight(0xcceeff,0x495475,1.6))
const model=new T.Group()
scene.add(model)
const gold=0xf5bd67,mint=0x35deb1,blue=0x457cf6,navy=0x15365c
function part(x,y,z,w,h,d,color,name,detail,layer=0){
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.37,metalness:.42}))
 mesh.position.set(x,y,z)
 mesh.userData={y,layer,name,detail}
 if(h>.12)mesh.add(new T.LineSegments(new T.EdgesGeometry(mesh.geometry),new T.LineBasicMaterial({color:0xc2faff,opacity:.32,transparent:true})))
 model.add(mesh)
}
let selected,split=false
function select(m){
 selected?.material.emissive.setHex(0)
 selected=m
 m.material.emissive.setHex(0x12434c)
 $('h2').textContent=m.userData.name
 $('p').textContent=m.userData.detail
}
const mode=['cpu','pcb','npu'].includes(location.hash.slice(1))?location.hash.slice(1):'npu'
onhashchange=()=>location.reload()
$('a[href="#'+mode+'"]').classList.add('active')
part(0,-.32,0,6,.3,4.6,mode==='pcb'?0x086055:navy,mode==='pcb'?'Controller board':'Package substrate','Routes power and signals between the components. This is a conceptual model.')
for(let i=0;i<22;i++)for(const side of [-1,1]){
 const x=i*.26-2.73
 part(x,-.14,side*2.13,.13,.07,.27,gold,'Contact pad','Provides an electrical connection to the board.')
 part(x,-.15,side*1.55,.036,.015,1,gold,'Copper trace','Carries a signal across the substrate.')
}
if(mode==='npu'){
 for(let i=0;i<4;i++)for(let j=0;j<4;j++)
 part((i-1.5)*.73,.09,(j-1.5)*.73,.66,.43,.66,(i+j)%2?blue:mint,'MAC '+(4*j+i+1),'Multiplies two operands and adds the result to an accumulator. The 16 units form a 4 × 4 compute array.',1+(i+j)*.11)
 for(const x of [-2.15,2.15])part(x,.03,0,.92,.35,3.2,blue,'SRAM bank','Stores tiles near the compute units to reduce external memory traffic.',2)
 part(0,.1,1.72,3,.44,.35,gold,'Sequencer','Schedules operand reads, computation and writeback.',2.6)
}else if(mode==='cpu'){
 for(const x of [-1.23,1.23])for(const z of [-.93,.93]){
 part(x,.05,z,2.23,.36,1.64,blue,'CPU core','Fetches, decodes and executes instructions.',1)
 part(x-.48,.36,z,.92,.24,1.3,mint,'Execution units','Perform arithmetic, comparisons and logic.',2)
 part(x+.55,.36,z,.83,.24,1.3,gold,'L1 cache','Keeps frequently used data close to the core.',2.5)
 }
 part(0,.08,0,.18,.45,3.6,mint,'Interconnect','Transports requests between cores and memory.',1.6)
}else{
 part(0,.14,0,2,.56,2,0x263b52,'Microcontroller','Runs firmware and connects peripherals through GPIO, timers and serial buses.',1)
 for(let j=0;j<12;j++)for(const sign of [-1,1])part(sign*1.16,0,j*.15-.82,.34,.13,.07,gold,'IC lead','Connects a chip pin to a solder pad.',1)
 for(let i=0;i<6;i++)part(2.15,.04,i*.5-1.2,.65,.3,.23,i%2?gold:mint,'Decoupling network','Local capacitors help stabilize the supply rail.',1.6)
 part(-2.45,.17,0,1.12,.62,1.42,0xa7bace,'USB connector','Brings power and data into the board.',1.2)
}
select(model.children[89])
function fit(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 renderer.setSize(innerWidth,innerHeight)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
fit();onresize=fit
let down
const canvas=renderer.domElement
canvas.onpointerdown=e=>down=[e.clientX,e.clientY]
canvas.onpointerup=e=>{
 if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
 const ray=new T.Raycaster()
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 const hit=ray.intersectObjects(model.children,false)[0]
 if(hit)select(hit.object)
}
function orbit(v){controls.autoRotate=v;$('#spin').textContent=v?'Pause orbit':'Orbit'}
orbit(!matchMedia('(prefers-reduced-motion: reduce)').matches)
controls.autoRotateSpeed=.8
controls.addEventListener('start',()=>orbit(false))
$('#spin').onclick=()=>orbit(!controls.autoRotate)
$('#split').onclick=()=>{split=!split;$('#split').textContent=split?'Assemble':'Explode'}
$('#reset').onclick=()=>{controls.reset();if(split)$('#split').click()}
renderer.setAnimationLoop(()=>{
 for(const m of model.children)m.position.y+=.09*(m.userData.y+(split?m.userData.layer:0)-m.position.y)
 controls.update();renderer.render(scene,camera)
})
