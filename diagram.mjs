export function buildDiagram(title,steps){
 if(!Array.isArray(steps)) throw Error('Missing steps')
 const labels=steps.filter(s=>typeof s==='string'&&s.trim()).slice(0,7)
 if(labels.length<2)throw Error('Incomplete steps')
 const boxes=labels.map((s,i)=>({id:'b'+(i+1),label:s.trim().split(/\s+/).slice(0,3).join(' ').slice(0,32)}))
 const links=boxes.slice(1).map((b,i)=>({from:boxes[i].id,to:b.id}))
 return {title:String(title).slice(0,52),boxes,links}
}
