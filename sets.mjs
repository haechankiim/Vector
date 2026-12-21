for(let term of ['yahoo_finance','stock_news','financial_news','benzinga']){
const list=await(await fetch('https://huggingface.co/api/datasets?search='+term+'&limit=80')).json()
console.log(list.filter(x=>!x.gated).map(x=>x.id).join(' '))}
