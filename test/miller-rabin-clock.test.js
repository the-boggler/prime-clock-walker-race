import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {check,decompose,EXACT_LIMIT,parseN,round} from '../dist/mr-math.js';

test('learner clocks show the actual squaring jumps and witness reasons',()=>{
  assert.deepEqual(decompose(341n),{d:85n,s:2});
  const a=round(341n,2n,true);
  assert.deepEqual(a.steps,[32n,1n]);assert.equal(a.reason,'unexpected-one');
  assert.equal(a.factor,31n);
  const b=round(17n,2n,true);
  assert.deepEqual(b.steps,[2n,4n,16n]);assert.equal(b.pass,true);
  const c=round(91n,2n,true);
  assert.deepEqual(c.steps,[57n,64n]);assert.equal(c.reason,'fermat-failure');
  assert.equal(c.factor,7n);
});
test('a custom pass never silently becomes a proof',()=>{
  assert.equal(check(2047n,'custom','2').kind,'passes');
  const result=check(2047n,'custom','2, 3');
  assert.equal(result.kind,'composite');
  assert.equal(result.rounds.at(-1).base,3n);
  assert.throws(()=>check(17n,'custom','1'));
  assert.throws(()=>check(17n,'custom','17'));
});
test('deterministic checks agree with trial division up to 12,000',()=>{
  function trial(n){
    if(n<2)return false;
    for(let k=2;k*k<=n;k++)if(n%k===0)return false;
    return true;
  }
  for(let n=0;n<=12000;n++)assert.equal(check(BigInt(n)).kind==='prime',trial(n),String(n));
  assert.equal(check(18446744073709551629n).kind,'prime');
  assert.equal(check(EXACT_LIMIT-20n).kind,'prime');
  assert.equal(check(EXACT_LIMIT,'custom','2,3,5,7,11,13,17,19,23,29,31,37').kind,'passes');
});
test('huge inputs use exact integers and random passes only yield a probable result',()=>{
  const big=(1n<<1279n)-1n;
  const result=check(big,'auto','',8,undefined,()=>2n);
  assert.equal(String(big).length,386);
  assert.equal(result.kind,'probable');assert.equal(result.rounds.length,8);
  const huge=parseN('1'+'0'.repeat(2046)+'1');
  assert.equal(String(huge).length,2048);
  const composite=check(huge,'custom','11');
  assert.equal(composite.kind,'composite');assert.equal(composite.factor,11n);
  assert.throws(()=>parseN('9'.repeat(2049)));
});
test('all page controls exist and the homepage retains its original destination',()=>{
  const page=readFileSync(new URL('../dist/miller-rabin.html',import.meta.url),'utf8');
  const home=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
  const view=readFileSync(new URL('../dist/mr-clock.js',import.meta.url),'utf8');
  const ids=new Set([...page.matchAll(/id="([^"]+)"/g)].map(match=>match[1]));
  for(const match of view.matchAll(/\$\('([\w-]+)'\)/g))assert.ok(ids.has(match[1]),match[1]);
  assert.match(home,/href="\.\/miller-rabin\.html"/);
  assert.match(home,/the-boggler.github.io\/bucks-horn/);
});
test('learner Next and lab Test buttons reveal the 341 encounter',async()=>{
  class Element{
    constructor(){this.children=[];this.attrs={};this.dataset={};}
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    setAttribute(key,val){this.attrs[key]=String(val);}
    click(){this.onclick?.();}
  }
  const ids={};
  const el=id=>ids[id]??=new Element();
  globalThis.document={getElementById:el,createElement:()=>new Element(),createElementNS:()=>new Element(),querySelectorAll:()=>[]};
  globalThis.Worker=class{
    terminate(){}
    postMessage(data){
      const n=parseN(data.number);
      queueMicrotask(()=>this.onmessage({data:data.type==='trace'
        ?{type:'trace',result:round(n,BigInt(data.base),true)}
        :{type:'result',result:check(n,data.mode,data.custom,data.count)}}));
    }
  };
  try{
    await import('../dist/mr-clock.js');
    assert.match(el('mr-demo-step').textContent,/first landing/);
    el('mr-demo-next').click();assert.match(el('mr-demo-step').textContent,/wraps to 32/);
    el('mr-demo-next').click();assert.match(el('mr-demo-step').textContent,/32² wraps to 1/);
    assert.match(el('mr-demo-result').textContent,/31 × 11/);
    assert.match(el('mr-power').children.at(-1).textContent,/running product 32/);
    el('mr-number').value='341';el('mr-mode').value='auto';
    el('mr-custom').value='2';el('mr-count').value='16';
    el('mr-form').onsubmit({preventDefault(){}});
    await new Promise(resolve=>setImmediate(resolve));
    assert.match(el('mr-status').textContent,/Composite.*31 × 11/);
    assert.equal(el('mr-lab-trace-box').hidden,false);
    el('mr-lab-last').click();assert.match(el('mr-lab-step').textContent,/32² wraps to 1/);
  }finally{delete globalThis.document;delete globalThis.Worker;}
});
test('homepage places the flute link under its hero, and embeds the same clock after the walker race',()=>{
  const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
  const home=read('index.html'),standalone=read('miller-rabin.html');
  const position=id=>home.indexOf('id="'+id+'"');
  assert.ok(position('page-title')<position('free-comparison'));
  assert.ok(position('free-comparison')<position('ring-explainer'));
  assert.ok(position('comparison')<position('miller-rabin'));
  assert.ok(position('miller-rabin')<position('mr-demo-title')&&position('mr-demo-title')<position('mr-lab'));
  const links=home.match(/id="free-comparison"[\s\S]*?<\/section>/)[0];
  assert.match(links,/href="https:\/\/the-boggler.github.io\/bucks-horn\/needle\.html"/);
  assert.equal((home.match(/src="\.\/mr-clock\.js"/g)||[]).length,1);
  const ids=text=>[...text.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids(home)).size,ids(home).length);
  for(const id of ids(standalone))assert.ok(ids(home).includes(id),id);
});
