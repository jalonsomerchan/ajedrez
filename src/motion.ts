import type {Color, Move, PieceSymbol, Square} from 'chess.js';

export type MotionMode='normal'|'fast'|'off';
export type Snapshot={fen:string,last?:Move};
export type PieceTravel={from:Square,to:Square,original:PieceSymbol,final:PieceSymbol,color:Color};
export type PieceEffect={square:Square,piece:PieceSymbol,color:Color};
export type Transition={travels:PieceTravel[],removed:PieceEffect[],restored:PieceEffect[],kind:'move'|'capture'|'castle'|'promotion'|'reset'|'none'};

export function motionDuration(mode:MotionMode){return mode==='off'?0:mode==='fast'?155:310}
export function boardPoint(square:Square,flipped:boolean){
 const file=square.charCodeAt(0)-97, rank=Number(square[1])-1;
 return {x:flipped?7-file:file,y:flipped?rank:7-rank};
}
export function planTransition(previous:Snapshot|undefined,current:Snapshot):Transition{
 const out:Transition={travels:[],removed:[],restored:[],kind:'none'};
 if(!previous||previous.fen===current.fen)return out;
 let m:Move|undefined,reverse=false;
 if(current.last?.before===previous.fen&&current.last.after===current.fen)m=current.last;
 else if(previous.last?.before===current.fen&&previous.last.after===previous.fen){m=previous.last;reverse=true}
 if(!m){out.kind='reset';return out}
 const add=(from:Square,to:Square,original:PieceSymbol,final:PieceSymbol)=>out.travels.push({from:reverse?to:from,to:reverse?from:to,original:reverse?final:original,final:reverse?original:final,color:m!.color});
 add(m.from,m.to,m.piece,m.promotion??m.piece);
 out.kind=m.promotion?'promotion':m.captured?'capture':'move';
 if(m.isKingsideCastle()||m.isQueensideCastle()){
  const rank=m.from[1];const from=(m.isKingsideCastle()?'h':'a')+rank as Square;const to=(m.isKingsideCastle()?'f':'d')+rank as Square;
  add(from,to,'r','r');out.kind='castle';
 }
 if(m.captured){
  const square=m.isEnPassant()?((m.to[0]+m.from[1]) as Square):m.to;
  const effect:PieceEffect={square,piece:m.captured,color:m.color==='w'?'b':'w'};
  (reverse?out.restored:out.removed).push(effect);
 }
 return out;
}
