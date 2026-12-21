import {market} from './v1/feeds.mjs'
import fs from 'node:fs'
for(const s of ['NVDA','^GSPC','AAPL','TSLA','MSFT','AMZN','META','GOOGL','AMD']){
 try{const d=await market(s,'1h')
 if(d.provisional)d.bars.pop()
 console.log(s,d.bars.length,new Date(d.bars[0].time*1000));fs.writeFileSync('work/data/'+s+'-1h.json',JSON.stringify(d.bars))
 }catch(e){console.log(s,e.message)}
 await new Promise(r=>setTimeout(r,750))
}
