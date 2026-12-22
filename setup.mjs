import {unzipSync} from 'fflate'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join,dirname} from 'node:path'
import {homedir} from 'node:os'
const folder=process.argv[2]||join(homedir(),'Downloads')
for(const [name,hash,root] of [
 ['ai-interactive-interface-lite-v2','b705b43dfa655fbbdf38c9f5396c400edb0ebe940988f61de61c92b676e6b703','ai-interactive-interface-lite'],
 ['v8-engine-v4','93c36b3240c007f04b4f0df5152a4fbf09cfa16e41585fcedec64bd4e6188bb9','v8-engine']
]){
 const file=join(folder,name+'.zip')
 const bytes=await readFile(file)
 if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('Unexpected archive version: '+file)
 for(const [path,data] of Object.entries(unzipSync(bytes))){
 if(path.endsWith('/'))continue
 if(!path.startsWith(root+'/')||path.includes('..')||path.includes('\\'))throw Error('Invalid archive path')
 const dest=join('.local',path)
 await mkdir(dirname(dest),{recursive:true})
 await writeFile(dest,data)
 }
 console.log('Installed locally:',name)
}
