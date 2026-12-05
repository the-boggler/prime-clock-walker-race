import {gcdBig, modularPower, randomBase, U64_LIMIT} from './proof-math.js';
const U64=[2n,325n,9375n,28178n,450775n,9780504n,1795265022n];
const TWELVE=[2n,3n,5n,7n,11n,13n,17n,19n,23n,29n,31n,37n];
export const EXACT_LIMIT=318665857834031151167461n;
export function parseN(text){
  const raw=text.trim();
  if(!/^[0-9]+$/.test(raw)||raw.length>2048)throw Error('Enter a whole decimal number with 1–2,048 digits.');
  return BigInt(raw);
}
export function decompose(n){
  if(n<3n||n%2n===0n)return null;
  let d=n-1n,s=0;
  while(d%2n===0n){d/=2n;s++;}
  return {d,s};
}
export function round(n,base,trace=false){
  const {d,s}=decompose(n);
  const a=base%n, r={base,a,reason:'',pass:false,factor:null,steps:[]};
  const land=x=>{if(trace)r.steps.push(x);};
  const factor=x=>{const g=gcdBig(x,n);return g>1n&&g<n?g:null;};
  if(a===0n||a===1n||a===n-1n)return {...r,reason:'trivial-base',pass:true};
  const shared=factor(a);
  if(shared)return {...r,reason:'base-factor',factor:shared};
  let x=modularPower(a,d,n);land(x);
  if(x===1n||x===n-1n)return {...r,reason:'start-pass',pass:true};
  for(let i=1;i<=s;i++){
    const prior=x;
    x=x*x%n;land(x);
    // The final Fermat landing is for illustration, not another chance to pass.
    if(i<s&&x===n-1n)return {...r,reason:'minus-one',pass:true};
    if(x===1n)return {...r,reason:'unexpected-one',factor:factor(prior-1n)};
  }
  return {...r,reason:'fermat-failure',factor:factor(x-1n)};
}
export function check(n,mode='auto',custom='',count=16,onRound=()=>{},draw=randomBase){
  if(n<2n)return {kind:'neither',reason:'below-two',rounds:[]};
  if(n===2n||n===3n)return {kind:'prime',reason:'small-prime',rounds:[]};
  if(n%2n===0n)return {kind:'composite',reason:'even',factor:2n,rounds:[]};
  const exact=mode==='auto'&&n<EXACT_LIMIT;
  let bases;
  if(mode==='custom'){
    const fields=custom.trim().split(/[\s,]+/).filter(Boolean);
    if(!fields.length||fields.length>32)throw Error('Enter between 1 and 32 bases.');
    bases=[...new Set(fields.map(parseN))];
    if(bases.some(b=>b<2n||b>n-2n))throw Error('Each custom base must be between 2 and n − 2.');
  }else if(exact){
    bases=n<U64_LIMIT?U64:TWELVE;
  }else{
    if(![8,16,32].includes(count))throw Error('Choose 8, 16 or 32 random rounds.');
    bases=Array.from({length:count},()=>draw(n));
  }
  const rounds=[];
  for(const b of bases){
    const r=round(n,b);
    rounds.push(r);onRound(rounds.length,bases.length);
    if(!r.pass)return {kind:'composite',reason:r.reason,factor:r.factor,rounds};
  }
  return {kind:exact?'prime':mode==='custom'?'passes':'probable',reason:exact?'exact':'passed',rounds};
}
