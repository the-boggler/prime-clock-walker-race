import {check,parseN,round} from './mr-math.js';
self.onmessage=({data})=>{
  try{
    const n=parseN(data.number);
    if(data.type==='trace'){
      self.postMessage({type:'trace',result:round(n,BigInt(data.base),true)});
    }else{
      const result=check(n,data.mode,data.custom,data.count,(done,total)=>self.postMessage({type:'progress',done,total}));
      self.postMessage({type:'result',result});
    }
  }catch(error){self.postMessage({type:'error',message:error.message});}
};
