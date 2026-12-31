import { Chess, type Move, type Color, type Square, type PieceSymbol } from 'chess.js';

export const PIECE_NAMES:Record<PieceSymbol,string>={p:'peón',n:'caballo',b:'alfil',r:'torre',q:'dama',k:'rey'};
const values:Record<PieceSymbol,number>={p:100,n:320,b:330,r:500,q:900,k:0};
export const LEVELS = [
 {name:'Primeros pasos',depth:1,noise:400,ms:100,desc:'Juega sin miedo a equivocarte.'},
 {name:'Aprendiz',depth:1,noise:220,ms:120,desc:'Reconoce movimientos y capturas.'},
 {name:'Principiante',depth:1,noise:90,ms:150,desc:'Empieza a proteger tus piezas.'},
 {name:'Explorador',depth:1,noise:35,ms:180,desc:'Aprovecha piezas indefensas.'},
 {name:'Aficionado',depth:2,noise:100,ms:260,desc:'Piensa también en la respuesta rival.'},
 {name:'Competidor',depth:2,noise:45,ms:320,desc:'Menos errores tácticos.'},
 {name:'Avanzado',depth:2,noise:12,ms:420,desc:'Castiga jugadas imprecisas.'},
 {name:'Estratega',depth:3,noise:35,ms:550,desc:'Combina desarrollo y táctica.'},
 {name:'Experto',depth:3,noise:0,ms:700,desc:'Busca secuencias de varias jugadas.'},
 {name:'Maestro',depth:4,noise:12,ms:900,desc:'Analiza líneas más largas.'},
 {name:'Gran maestro',depth:4,noise:0,ms:1300,desc:'Amplía el tiempo de cálculo.'},
 {name:'Leyenda',depth:5,noise:0,ms:1900,desc:'Máximo esfuerzo del motor local.'},
] as const;
export type Advice = {from:Square,to:Square,promotion?:PieceSymbol,san:string,title:string,reason:string,score:number,depth:number,reply?:{san:string,reason:string},alternatives:{san:string,score:number}[]};
function center(r:number,c:number){return 3.5-Math.max(Math.abs(r-3.5),Math.abs(c-3.5))}
export function evaluate(g:Chess):number{
 if(g.isCheckmate())return g.turn()==='w'?-100000:100000;
 if(g.isDraw())return 0;
 let score=0; const board=g.board();
 const nonPawn=board.flat().reduce((s,p)=>s+(p&&p.type!=='p'&&p.type!=='k'?values[p.type]:0),0);
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=board[r][c];if(!p)continue;
 const dir=p.color==='w'?1:-1;const advance=p.color==='w'?6-r:r-1;
 let pos=0;
 switch(p.type){
 case 'p':pos=advance*8+center(r,c)*10;break;
 case 'n':pos=center(r,c)*25;break;
 case 'b':pos=center(r,c)*15+advance*2;break;
 case 'r':pos=advance*3;break;
 case 'q':pos=center(r,c)*5;break;
 case 'k':pos=nonPawn>2000?((c===1||c===2||c===6)&& (r===0||r===7)?28:0)-center(r,c)*12:center(r,c)*18;break;
 }
 score+=dir*(values[p.type]+pos);
 }
 return score;
}
type Ranked={move:Move,score:number}
function priority(m:Move){return (m.captured?10*values[m.captured]-values[m.piece]:0)+(m.promotion?values[m.promotion]:0)+(m.san.includes('#')?100000:m.san.includes('+')?80:0)}
export function analyze(fen:string,levelIndex=11,forHint=false,seed=Math.random()):Advice|null{
 const g=new Chess(fen);if(g.isGameOver())return null;
 const level=LEVELS[Math.max(0,Math.min(11,levelIndex))];const start=performance.now();const deadline=start+(forHint?1400:level.ms);
 let nodes=0;const limit=forHint?20000:Math.max(300,Math.round(level.ms*12));
 const TIMEOUT=Symbol('timeout');
 function search(d:number,alpha:number,beta:number,ply:number):number{
   if(++nodes>limit||performance.now()>deadline)throw TIMEOUT;
   if(g.isCheckmate())return -100000+ply;
   if(g.isDraw())return 0;
   if(d<=0)return (g.turn()==='w'?1:-1)*evaluate(g);
   let best=-Infinity;
   const moves=g.moves({verbose:true}).sort((a,b)=>priority(b)-priority(a));
   for(const m of moves){g.move(m);let val:number;try{val=-search(d-1,-beta,-alpha,ply+1)}finally{g.undo()}
      best=Math.max(best,val);alpha=Math.max(alpha,val);if(alpha>=beta)break;}
   return best;
 }
 const side=g.turn()==='w'?1:-1;
 const legal=g.moves({verbose:true}).sort((a,b)=>priority(b)-priority(a));
 let ranked:Ranked[]=legal.map(move=>{g.move(move);const score=side*evaluate(g);g.undo();return {move,score}}).sort((a,b)=>b.score-a.score);
 let completedDepth=1;
 for(let depth=2;depth<=(forHint?4:level.depth);depth++){
   const next:Ranked[]=[];
   try{for(const r of ranked){g.move(r.move);let score:number;try{score=-search(depth-1,-Infinity,Infinity,1)}finally{g.undo()}next.push({move:r.move,score});}
   ranked=next.sort((a,b)=>b.score-a.score);completedDepth=depth;
   }catch(e){if(e!==TIMEOUT)throw e;break}
 }
 const rand=(n:number)=>{const x=Math.sin((n+1)*127.1+seed*311.7)*43758.5453;return x-Math.floor(x)};
 const noise=forHint?0:level.noise;
 let chosen=ranked[0];
 if(noise&&chosen.score<90000)chosen=ranked.map((r,i)=>({...r,weighted:r.score+rand(i)*noise})).sort((a,b)=>b.weighted-a.weighted)[0];
 const explanation=explainMove(fen,chosen.move);
 let reply:Advice['reply'];
 if(forHint&&chosen.score<90000){g.move(chosen.move);const replyFen=g.fen();const rivalSide=g.turn()==='w'?1:-1;const response=g.moves({verbose:true}).map(m=>{g.move(m);const score=rivalSide*evaluate(g);g.undo();return {m,score}}).sort((a,b)=>b.score-a.score)[0];if(response)reply={san:response.m.san,reason:explainMove(replyFen,response.m).reason};g.undo()}
 return {from:chosen.move.from,to:chosen.move.to,promotion:chosen.move.promotion,san:chosen.move.san,title:explanation.title,reason:explanation.reason,score:chosen.score,depth:completedDepth,reply,alternatives:ranked.slice(0,3).map(r=>({san:r.move.san,score:r.score}))};
}
export function explainMove(fen:string,move:Pick<Move,'from'|'to'|'promotion'>):{title:string,reason:string}{
 const g=new Chess(fen);const piece=g.get(move.from);if(!piece)return {title:'Jugada',reason:'Revisa la posición.'};
 const prevCheck=g.isCheck();
 let m:Move;try{m=g.move(move)}catch{return {title:'Jugada no válida',reason:'Tu rey debe quedar protegido.'}}
 const opponent=g.turn();const attack=g.isAttacked(m.to,opponent);
 if(g.isCheckmate())return {title:'¡Jaque mate!',reason:'El rey rival está en jaque y no tiene ninguna respuesta legal.'};
 if(m.isKingsideCastle()||m.isQueensideCastle())return {title:'Enroque',reason:'Protege el rey y acerca la torre al centro con un único movimiento.'};
 if(m.promotion)return {title:'Promoción',reason:'El peón llega a la última fila y se transforma en '+PIECE_NAMES[m.promotion]+'.'};
 if(m.isEnPassant())return {title:'Captura al paso',reason:'Captura el peón rival que acaba de avanzar dos casillas, como si hubiera avanzado una.'};
 if(prevCheck)return {title:'Salir del jaque',reason:'Esta jugada deja a tu rey fuera de peligro inmediato.'};
 if(m.captured)return {title:'Captura de '+PIECE_NAMES[m.captured],reason:'Ganas '+PIECE_NAMES[m.captured]+(attack?'; la casilla está atacada, ten en cuenta una posible recaptura.': ' sin que la casilla de llegada esté atacada por el rival.')};
 if(g.isCheck())return {title:'Jaque',reason:'Obligas al rival a responder al ataque contra su rey.'+(attack?' Ten cuidado: tu pieza de llegada está atacada.':'')};
 if(attack&&piece.type!=='k')return {title:'Pieza bajo ataque',reason:'La casilla '+m.to+' está atacada por el rival. Comprueba si es un intercambio favorable o si puedes perder la pieza.'};
 if((piece.type==='n'||piece.type==='b')&&['1','8'].includes(m.from[1]))return {title:'Desarrollar una pieza',reason:'Sacas el '+PIECE_NAMES[piece.type]+' de la fila inicial y le das actividad. Desarrollar piezas facilita atacar y defender.'};
 if(['d4','e4','d5','e5','c4','f4','c5','f5'].includes(m.to))return {title:'Control del centro',reason:'Ocupas una casilla central con tu '+PIECE_NAMES[piece.type]+'. Desde el centro las piezas suelen controlar más rutas.'};
 const attacks=[...g.board().flat()].filter(p=>p&&p.color===opponent&&p.type!=='k'&&g.attackers(p.square,piece.color).includes(m.to));
 if(attacks.length>1)return {title:'Ataque múltiple',reason:'Desde '+m.to+' tu pieza ataca '+attacks.length+' piezas rivales. Observa si alguna queda sin defensa.'};
 if(attacks.length===1)return {title:'Presión sobre una pieza',reason:'Desde '+m.to+' atacas '+PIECE_NAMES[attacks[0]!.type]+' en '+attacks[0]!.square+'.'};
 return {title:'Mejorar la posición',reason:'Mueves el '+PIECE_NAMES[piece.type]+' a '+m.to+'. La casilla no está atacada directamente; observa las nuevas líneas y la respuesta rival.'};
}
export function material(g:Chess,c:Color){return g.board().flat().filter(p=>p?.color===c).reduce((a,p)=>a+values[p!.type],0)}
