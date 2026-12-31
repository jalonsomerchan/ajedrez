import {analyze} from './engine';
self.onmessage=(ev:MessageEvent<{id:number,fen:string,level:number,hint:boolean}>)=>{
 const {id,fen,level,hint}=ev.data;
 try{self.postMessage({id,advice:analyze(fen,level,hint)})}catch(e){self.postMessage({id,error:String(e)})}
};
