import {useRef} from 'react';
import type {Chess,Square,Color,PieceSymbol,Move} from 'chess.js';
import {PIECE_NAMES} from './engine';
const shapes:Record<PieceSymbol,React.ReactNode>={
 p:<><circle cx="32" cy="19" r="9"/><path d="M25 29h14l4 15 7 6v5H14v-5l7-6z"/></>,
 r:<><path d="M14 12h10v9h5v-9h7v9h5v-9h9v16l-7 5 2 15 6 3v6H13v-6l6-3 2-15-7-5z"/><path className="detail" d="M20 33h24M19 48h26"/></>,
 n:<><path d="M13 54h39v-7l-6-4c-2-9-1-18-8-25L30 9l-3 8-7 2-9 12 4 7 12-6 4 6c-7 2-12 5-15 10z"/><path className="detail" d="m27 19 2 3M17 29l4 1M32 36l4 6"/></>,
 b:<><path d="M32 7c7 9 15 16 15 25 0 7-5 11-10 13l7 5h6v7H14v-7h6l7-5c-5-2-10-6-10-13 0-9 8-16 15-25Z"/><path className="detail" d="m28 18 10 14M20 48h24"/><circle cx="32" cy="7" r="3"/></>,
 q:<><path d="M11 20l9 23 1 5-6 4v5h34v-5l-6-4 1-5 9-23-14 12-7-19-7 19z"/><circle cx="11" cy="17" r="4"/><circle cx="32" cy="10" r="4"/><circle cx="53" cy="17" r="4"/><path className="detail" d="M20 43h24M21 49h22"/></>,
 k:<><path d="M32 4v16M24 11h16" fill="none" strokeWidth="5"/><path d="M32 21c-7-8-18-3-18 6 0 8 7 13 10 17l-3 6-7 2v5h36v-5l-7-2-3-6c3-4 10-9 10-17 0-9-11-14-18-6Z"/><path className="detail" d="M24 44h16M21 50h22"/></>,
};
export function Piece({type,color}:{type:PieceSymbol,color:Color}){return <svg viewBox="0 0 64 64" className={'piece '+color} aria-hidden="true"><g strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.1">{shapes[type]}</g></svg>}
type Props={game:Chess,flipped?:boolean,selected:Square|null,targets:Square[],last?:Pick<Move,'from'|'to'>|null,hint?:{from:Square,to:Square}|null,locked?:boolean,onSquare:(s:Square)=>void,onDrag:(a:Square,b:Square)=>void};
export function Board({game,flipped,selected,targets,last,hint,locked,onSquare,onDrag}:Props){
 const start=useRef<{s:Square,x:number,y:number,id:number}|null>(null);
 const files=flipped?'hgfedcba':'abcdefgh';const ranks=flipped?'12345678':'87654321';
 const xy=(s:Square)=>({x:files.indexOf(s[0])*100+50,y:ranks.indexOf(s[1])*100+50});
 const h1=hint?xy(hint.from):null,h2=hint?xy(hint.to):null;
 return <div className="board-frame"><div className="board" aria-label="Tablero de ajedrez" onPointerCancel={()=>start.current=null} onPointerDown={e=>{if(locked||e.button!==0)return;const s=(e.target as HTMLElement).closest<HTMLElement>('[data-square]')?.dataset.square as Square|undefined;if(!s)return;start.current={s,x:e.clientX,y:e.clientY,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerUp={e=>{const a=start.current;start.current=null;if(!a||locked||a.id!==e.pointerId)return;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-square]')?.dataset.square as Square|undefined;if(!target)return;if(a.s!==target&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>12)onDrag(a.s,target);else onSquare(target);}}>
 {Array.from(ranks).flatMap((rank,r)=>Array.from(files).map((file,c)=>{const s=(file+rank) as Square,p=game.get(s);const checked=p?.type==='k'&&p.color===game.turn()&&game.isCheck();return <button key={s} type="button" data-square={s} aria-label={s+(p?' '+PIECE_NAMES[p.type]+' '+(p.color==='w'?'blanco':'negro'):' vacía')} aria-pressed={selected===s} className={'square '+((r+c)%2?'dark':'light')+(selected===s?' selected':'')+(last&&(last.from===s||last.to===s)?' last':'')+(checked?' check':'')+(hint&&(hint.from===s||hint.to===s)?' hinted':'')} onClick={e=>{if(e.detail===0&&!locked)onSquare(s)}}>{c===0&&<span className="rank">{rank}</span>}{r===7&&<span className="file">{file}</span>}{p&&<Piece type={p.type} color={p.color}/ >}{targets.includes(s)&&<span className={p?'capture-dot':'move-dot'}/>}</button>}))}
 {h1&&h2&&<svg className="hint-arrow" viewBox="0 0 800 800" aria-hidden="true"><defs><marker id="arrow" markerWidth="4" markerHeight="4" refX="2.4" refY="1.5" orient="auto"><path d="M0,0 L3,1.5 L0,3z" fill="#fdc65f"/></marker></defs><path d={'M '+h1.x+' '+h1.y+' L '+(h1.x+(h2.x-h1.x)*.83)+' '+(h1.y+(h2.y-h1.y)*.83)} stroke="#fdc65f" strokeWidth="18" strokeLinecap="round" markerEnd="url(#arrow)" opacity=".86"/></svg>}
 </div></div>
}
