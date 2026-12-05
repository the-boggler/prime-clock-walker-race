import {decompose, parseN, round} from './mr-math.js';
const $=id=>document.getElementById(id);
const svgNS='http://www.w3.org/2000/svg';
const fmt=n=>n.toLocaleString('en-US');
const short=n=>String(n).length>16?String(n).slice(0,7)+'…'+String(n).slice(-5):fmt(n);
const cases={
  '341':'341 is a false friend. Its final Fermat landing is 1, but 32 squared to 1 even though 32 is neither 1 nor 340.',
  '17':'17 passes base 2: the trace reaches 16 (−1). A pass at one base is not, by itself, a proof.',
  '91':'91 fails base 2: it starts at 57 with no allowed squaring rounds left. The final Fermat landing is shown for comparison.',
};
const reasons={
  'trivial-base':'This base reduces to 0, 1, or −1, so it does not distinguish this candidate.',
  'base-factor':'The base shares a nontrivial factor with the clock size.',
  'start-pass':'The first landing is 1 or −1. This base passes.',
  'minus-one':'An allowed square landed at −1. This base passes.',
  'unexpected-one':'A position other than 1 or −1 squared to 1. That proves composite.',
  'fermat-failure':'No allowed landing passed, and the final Fermat check did not land on 1. That proves composite.',
};
function svg(tag,attrs={},text){
  const node=document.createElementNS(svgNS,tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
  if(text!==undefined)node.textContent=text;
  return node;
}
function point(value,n,r=119){
  const angle=2*Math.PI*Number(value*10000000n/n)/1e7;
  return [160+r*Math.sin(angle),160-r*Math.cos(angle)];
}
function ring(host,n,steps,last,fail){
  const board=svg('svg',{viewBox:'0 0 320 320',class:'mr-ring',role:'img',
    'aria-label':'Clock of size '+fmt(n)+(last===null?', before the first landing':', current residue '+fmt(last))});
  board.append(svg('circle',{cx:160,cy:160,r:119,class:'orbit'}));
  const ticks=n<=360n?Number(n):60;
  for(let k=0;k<ticks;k++){
    const [x,y]=point(BigInt(k),BigInt(ticks),119);
    const [u,v]=point(BigInt(k),BigInt(ticks),k%5===0?111:115);
    board.append(svg('line',{x1:x,y1:y,x2:u,y2:v,class:'mark'}));
    if(n<=24n && k){
      const [a,b]=point(BigInt(k),n,137);
      board.append(svg('text',{x:a,y:b+4},k));
    }
  }
  if(steps.length>1){
    const hops=steps.slice(-40).map(v=>point(v,n).join(',')).join(' ');
    board.append(svg('polyline',{points:hops,class:'path'}));
  }
  board.append(svg('circle',{cx:160,cy:41,r:4,class:'drain'}),svg('text',{x:160,y:22},'0 · drain'));
  if(last!==null){
    const [x,y]=point(last,n);
    board.append(svg('circle',{cx:x,cy:y,r:7,class:'pin'+(fail?' alarm':'')}));
  }
  board.append(svg('text',{x:160,y:153,class:'mute'},'CLOCK SIZE'),svg('text',{x:160,y:172},short(n)),
    svg('text',{x:160,y:196,class:'mute'},n>360n?'LANDINGS TO SCALE':'ONE MARK PER POSITION'));
  host.replaceChildren(board);
}
function trace(which,getN,getRound,doneText=''){
  let cursor=-1;
  const prev=$('mr-'+which+'-prev'),next=$('mr-'+which+'-next');
  const jump=$('mr-'+which+'-last');
  function paint(){
    const n=getN(),r=getRound(),ds=decompose(n);
    const value=cursor<0?null:r.steps[cursor];
    const ended=cursor===r.steps.length-1;
    ring($('mr-'+which+'-ring'),n,r.steps.slice(Math.max(0,cursor-39),cursor+1),value,ended&&!r.pass);
    $('mr-'+which+'-setup').textContent=fmt(n-1n)+' = '+fmt(ds.d)+' × 2^'+ds.s+' · base '+fmt(r.base);
    const line=$('mr-'+which+'-step');
    if(!r.steps.length){
      line.textContent=reasons[r.reason];
    }else if(cursor<0){
      line.textContent='Find the first landing: '+fmt(r.a)+' raised to '+fmt(ds.d)+', wrapped around the clock.';
    }else if(cursor===0){
      line.textContent='First landing: '+fmt(r.a)+'^'+fmt(ds.d)+' wraps to '+fmt(value)+'.';
    }else{
      line.textContent=(cursor===ds.s?'Final Fermat check: ':'Square and wrap: ')+fmt(r.steps[cursor-1])+'² wraps to '+fmt(value)+'.';
    }
    if(ended&&r.steps.length)line.textContent+=' '+reasons[r.reason];
    if(which==='demo')$('mr-demo-result').textContent=ended?doneText:'';
    const strip=$('mr-'+which+'-trace');
    strip.replaceChildren();
    for(let i=Math.max(0,cursor-13);i<=cursor;i++){
      const li=document.createElement('li');
      li.textContent=(i===0?'Start · ':i===ds.s?'Fermat · ':'Square '+i+' · ')+fmt(r.steps[i]);
      if(i===cursor)li.setAttribute('aria-current','step');
      strip.append(li);
    }
    prev.disabled=cursor<0;next.disabled=ended;
    if(jump)jump.disabled=ended;
  }
  prev.onclick=()=>{cursor=Math.max(-1,cursor-1);paint();};
  next.onclick=()=>{cursor=Math.min(getRound().steps.length-1,cursor+1);paint();};
  if(jump)jump.onclick=()=>{cursor=getRound().steps.length-1;paint();};
  if(which==='demo')$('mr-demo-reset').onclick=()=>{cursor=-1;paint();};
  paint();
}

function learner(size){
  const n=BigInt(size),r=round(n,2n,true);
  for(const b of document.querySelectorAll('[data-example]'))b.setAttribute('aria-pressed',String(b.dataset.example===size));
  trace('demo',()=>n,()=>r,cases[size]+(r.factor?' Factor found: '+fmt(r.factor)+' × '+fmt(n/r.factor)+'.':''));
  const {d}=decompose(n), powers=$('mr-power');
  powers.replaceChildren();
  let residue=2n%n, used=1n;
  for(let weight=1n;weight<=d;weight*=2n){
    const selected=(d&weight)!==0n, li=document.createElement('li');
    if(selected)used=used*residue%n;
    li.textContent='2^'+weight+' wraps to '+residue+(selected?' · use it → running product '+used:' · skip it');
    powers.append(li);
    residue=residue*residue%n;
  }
}
for(const b of document.querySelectorAll('[data-example]'))b.onclick=()=>learner(b.dataset.example);
learner('341');

const form=$('mr-form'),status=$('mr-status'),cancel=$('mr-cancel'),roundList=$('mr-rounds'),resultBox=$('mr-lab-results'),traceBox=$('mr-lab-trace-box');
roundList.className='transport mr-controls';
let worker;
function stop(){worker?.terminate();worker=null;cancel.disabled=true;}
function say(message,kind=''){status.textContent=message;status.dataset.kind=kind;}
function request(data,receive){
  stop();
  const local=new Worker(new URL('./mr-worker.js',import.meta.url),{type:'module'});
  worker=local;cancel.disabled=false;
  local.onmessage=({data:event})=>{
    if(worker!==local)return;
    if(event.type!=='progress')stop();
    if(event.type==='error'){say(event.message);return;}
    receive(event);
  };
  local.onerror=()=>{if(worker===local){stop();say('Could not start the arithmetic worker. Try reloading the page.');}};
  local.postMessage(data);
}
cancel.onclick=()=>{stop();say('Stopped. An unfinished test is not a proof.');};
$('mr-mode').onchange=()=>{
  const useCustom=$('mr-mode').value==='custom';
  $('mr-custom-box').hidden=!useCustom;$('mr-count-box').hidden=useCustom;
};
for(const b of document.querySelectorAll('[data-lab]'))b.onclick=()=>{
  const key=b.dataset.lab;
  $('mr-number').value=key==='1279'?((1n<<1279n)-1n).toString():key==='64'?'18446744073709551557':key;
  if(key==='2047'){$('mr-mode').value='custom';$('mr-custom').value='2, 3';}
  else $('mr-mode').value='auto';
  $('mr-mode').onchange();
};
function output(n,result){
  const {kind,rounds,reason,factor}=result;
  const names={prime:'Proven prime',composite:'Composite',probable:'Probable prime',passes:'Passed the selected bases',neither:'Neither prime nor composite'};
  let message=names[kind]+'. ';
  if(factor)message+='Factor found: '+fmt(n)+' = '+fmt(factor)+' × '+fmt(n/factor)+'. ';
  if(reason==='exact')message+='All required bases passed within the proven range.';
  if(kind==='composite'&&rounds.length)message+='Base '+fmt(rounds.at(-1).base)+' is a witness.';
  if(kind==='probable')message+=rounds.length+' independent random rounds passed. A fixed composite could pass with probability at most 1 in '+fmt(4n**BigInt(rounds.length))+'.';
  if(kind==='passes')message+='A pass on hand-picked bases is not a primality proof.';
  say(message,kind);
  resultBox.hidden=!rounds.length;
  roundList.replaceChildren();traceBox.hidden=true;
  const buttons=rounds.map((r,i)=>{
    const b=document.createElement('button');b.type='button';
    b.textContent='Base '+short(r.base)+' · '+(r.pass?'pass':'witness');
    b.setAttribute('aria-label','Inspect base '+fmt(r.base)+', '+(r.pass?'passes':'composite witness'));
    b.setAttribute('aria-pressed','false');
    b.onclick=()=>{
      buttons.forEach((other,j)=>other.setAttribute('aria-pressed',String(i===j)));
      traceBox.hidden=true;
      $('mr-lab-step').textContent='';
      const restore=()=>say(message,kind);
      say(message+' Preparing trace…',kind);
      request({type:'trace',number:String(n),base:String(r.base)},event=>{
        restore();traceBox.hidden=false;trace('lab',()=>n,()=>event.result);
      });
    };
    return b;
  });
  roundList.append(...buttons);
  if(buttons.length)buttons[buttons.length-1].click();
}
form.onsubmit=event=>{
  event.preventDefault();stop();
  resultBox.hidden=true;traceBox.hidden=true;
  try{
    const n=parseN($('mr-number').value);
    say('Checking the clock…');
    request({type:'check',number:String(n),mode:$('mr-mode').value,custom:$('mr-custom').value,count:Number($('mr-count').value)},event=>{
      if(event.type==='progress')say('Checked '+event.done+' of '+event.total+' planned bases…');
      else output(n,event.result);
    });
  }catch(error){say(error.message);}
};
