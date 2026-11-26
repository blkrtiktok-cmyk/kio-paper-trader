// KIO hosted PAPER bot: SIMULATION ONLY. Never trades real money.
import fs from 'node:fs';
const FILE='data/state.json';
const PAIRS=[['BTC/USD','XBTUSD'],['ETH/USD','ETHUSD']];
const fresh=()=>({mode:'PAPER_ONLY',initial:1000,cash:1000,positions:{},prices:{},lastCandle:{},trades:[],daily:{day:'',equityStart:1000},cycles:0,lastRun:null});
const load=()=>fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE,'utf8')):fresh();
const save=s=>{fs.mkdirSync('data',{recursive:true});fs.writeFileSync(FILE+'.tmp',JSON.stringify(s,null,2));fs.renameSync(FILE+'.tmp',FILE)};
function equity(s){return s.cash+Object.entries(s.positions).reduce((a,[k,v])=>a+v.qty*(s.prices[k]??v.entry),0)}
function ema(a,n){let out=Array(a.length).fill(null);if(a.length<n)return out;let v=a.slice(0,n).reduce((x,y)=>x+y,0)/n;out[n-1]=v;for(let i=n;i<a.length;i++){v+=(a[i]-v)*2/(n+1);out[i]=v}return out}
function signal(cs){if(cs.length<29)return'HOLD';let a=cs.map(x=>x.close),f=ema(a,12),s=ema(a,26),i=a.length-1;if(f[i-1]<=s[i-1]&&f[i]>s[i])return'BUY';if(f[i-1]>=s[i-1]&&f[i]<s[i])return'SELL';return'HOLD'}
async function kraken(path){
 let last;for(let n=0;n<3;n++){try{let r=await fetch('https://api.kraken.com/0/public/'+path,{signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('HTTP '+r.status);let j=await r.json();if(j.error?.length)throw Error(j.error.join(', '));return j.result}catch(e){last=e;if(n<2)await new Promise(r=>setTimeout(r,1500*(n+1)))}}throw last
}
async function market(pair){
 let o=await kraken('OHLC?pair='+pair+'&interval=60');let key=Object.keys(o).find(k=>k!=='last');if(!key)throw Error('OHLC missing');let cs=o[key].slice(0,-1).map(x=>({time:+x[0],close:+x[4]})).filter(x=>x.time>0&&x.close>0);
 let t=await kraken('Ticker?pair='+pair);let price=+(t[Object.keys(t)[0]]?.c?.[0]);if(cs.length<40||!Number.isFinite(price)||price<=0)throw Error('Invalid public price');return {cs,price}
}
function transact(s,name,side,price,time,reason){
 let slip=.001,fee=.003,rec;
 if(side==='BUY'){
   if(s.positions[name])return null;
   let usd=Math.min(s.cash,equity(s)*.20);if(usd<20)return null;
   let fill=price*(1+slip),qty=usd/(fill*(1+fee));s.cash=+(s.cash-usd).toFixed(8);s.positions[name]={entry:fill,qty,cost:usd};
   rec={side,name,price:fill,usd,reason,time};
 }else{
   let p=s.positions[name];if(!p)return null;
   let fill=price*(1-slip),usd=p.qty*fill*(1-fee);s.cash=+(s.cash+usd).toFixed(8);delete s.positions[name];
   rec={side,name,price:fill,usd,pnl:usd-p.cost,reason,time};
 }
 s.trades.push(rec);if(s.trades.length>1000)s.trades=s.trades.slice(-1000);return rec
}
function step(s,name,cs,price){
 let c=cs.at(-1),sig=signal(cs);s.prices[name]=price;
 let day=new Date().toISOString().slice(0,10);if(s.daily?.day!==day)s.daily={day,equityStart:equity(s)};
 if((s.lastCandle[name]??0)>=c.time)return;
 let pos=s.positions[name],t=null;
 if(pos&&price<=pos.entry*.96)t=transact(s,name,'SELL',price,c.time,'STOP_LOSS');
 else if(pos&&price>=pos.entry*1.08)t=transact(s,name,'SELL',price,c.time,'TAKE_PROFIT');
 else if(pos&&sig==='SELL')t=transact(s,name,'SELL',price,c.time,'EMA');
 else if(!pos&&sig==='BUY'&&equity(s)>=s.daily.equityStart*.95)t=transact(s,name,'BUY',price,c.time,'EMA');
 s.lastCandle[name]=c.time;
 console.log(name,price.toFixed(2),sig,t?('VIRTUAL '+t.side):'NO TRADE');
}
async function run(){
 const s=load();if(s.mode!=='PAPER_ONLY')throw Error('Refusing to run non-paper state');
 let ok=0;
 for(const [name,pair] of PAIRS){try{let m=await market(pair);step(s,name,m.cs,m.price);ok++}catch(e){console.error(name,e.message)}}
 if(!ok)throw Error('No market data: state unchanged');
 s.lastRun=new Date().toISOString();s.cycles=(s.cycles??0)+1;save(s);
 console.log('PAPER ONLY | Virtual equity USD',equity(s).toFixed(2),'| Virtual P/L USD',(equity(s)-s.initial).toFixed(2),'| Real profit $0');
}
let cmd=process.argv[2]||'once';
if(cmd==='selftest'){let s=fresh();if(ema(Array(30).fill(100),12)[11]!==100||signal(Array.from({length:40},(_,i)=>({time:i,close:100})))!=='HOLD')throw Error('Bad EMA');transact(s,'TEST','BUY',100,1,'test');transact(s,'TEST','SELL',100,2,'test');if(!(s.cash<1000))throw Error('Fee check failed');console.log('SELFTEST OK — 0 real trades')}
else if(cmd==='status'){let s=load();console.log(JSON.stringify({mode:s.mode,equity:equity(s),virtualProfit:equity(s)-s.initial,cycles:s.cycles,lastRun:s.lastRun},null,2))}
else if(cmd==='once')await run();
