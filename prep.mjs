import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {polarity,tone} from '../outputs/Vector/engine.mjs'
const news={},seen=new Set()
for(const line of read('work/archive.jsonl','utf8').trim().split('\n').reverse()){
 const [s,t,title]=JSON.parse(line),key=s+'-'+title.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,60)
 if(seen.has(key))continue
 seen.add(key);(news[s]??=[]).push([t*1000+900000,polarity(title)])
}
const data={}
for(const interval of ['1d','1h']){
 data[interval]={}
 for(const [s,events] of Object.entries(news)){
 const bars=JSON.parse(read('work/data/'+s+(interval==='1h'?'-1h':'')+'.json'))
 const scores=data[interval][s]={}
 for(const b of bars){
 if(b.end< Date.parse('2025-04-08')/1000||b.end>=Date.parse('2025-05-24')/1000)continue
 scores[b.end]=tone(events,b.end*1000)
 }
 console.log(interval,s,events.length,Object.keys(scores).length)
 }
}
write('outputs/Vector/news-factors.json',JSON.stringify(data))
