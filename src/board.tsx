import {useLayoutEffect,useRef,useId,type PointerEvent as ReactPointerEvent} from 'react';
import {boardPoint,motionDuration,planTransition,type MotionMode,type Snapshot} from './motion';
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
type Props={game:Chess,flipped?:boolean,selected:Square|null,targets:Square[],last?:Pick<Move,'from'|'to'>|null,hint?:{from:Square,to:Square}|null,locked?:boolean,motion?:MotionMode,demo?:{from:Square,to:Square,token:number}|null,onSquare:(s:Square)=>void,onDrag:(a:Square,b:Square)=>void};
export function Board({game,flipped=false,selected,targets,last,hint,locked,motion='normal',demo,onSquare,onDrag}:Props){
 const boardRef=useRef<HTMLDivElement>(null),effectsRef=useRef<HTMLDivElement>(null);
 const previous=useRef<{snapshot:Snapshot,flipped:boolean}|undefined>(undefined);
 const anims=useRef<Animation[]>([]),timers=useRef<number[]>([]);
 const pointer=useRef<{s:Square,x:number,y:number,id:number,dragging:boolean}|null>(null);
 const ghost=useRef<HTMLDivElement|null>(null);
 const dragLanding=useRef<{from:Square,to:Square,x:number,y:number}|null>(null);
 const id=useId().replace(/:/g,'');
 const fen=game.fen(),lastMove=game.history({verbose:true}).at(-1);
 const files=flipped?'hgfedcba':'abcdefgh';const ranks=flipped?'12345678':'87654321';
 const xy=(s:Square)=>{const a=boardPoint(s,flipped);return {x:a.x*100+50,y:a.y*100+50}};
 const h1=hint?xy(hint.from):null,h2=hint?xy(hint.to):null;
 const hintKnight=hint&&game.get(hint.from)?.type==='n';
 const hintPath=(()=>{if(!h1||!h2)return '';const dx=h2.x-h1.x,dy=h2.y-h1.y;
  if(hintKnight){const horizontal=Math.abs(dx)>Math.abs(dy);const corner=horizontal?{x:h2.x,y:h1.y}:{x:h1.x,y:h2.y};const end=horizontal?{x:h2.x,y:h1.y+dy*.82}:{x:h1.x+dx*.82,y:h2.y};return 'M '+h1.x+' '+h1.y+' L '+corner.x+' '+corner.y+' L '+end.x+' '+end.y}
  return 'M '+h1.x+' '+h1.y+' L '+(h1.x+dx*.83)+' '+(h1.y+dy*.83)
 })();
 const duration=motionDuration(motion);
 function sq(s:Square){return boardRef.current?.querySelector<HTMLButtonElement>('[data-square="'+s+'"]')??null}
 function animate(el:Element,frames:Keyframe[],opts:KeyframeAnimationOptions,onEnd?:()=>void){
  if(typeof el.animate!=='function'||!duration){onEnd?.();return}
  const a=el.animate(frames,opts);anims.current.push(a);
  a.onfinish=()=>{onEnd?.();anims.current=anims.current.filter(v=>v!==a)};
  a.oncancel=()=>{onEnd?.();anims.current=anims.current.filter(v=>v!==a)};
 }
 function clearAnimations(){
  const old=anims.current.slice();anims.current=[];old.forEach(a=>a.cancel());timers.current.forEach(clearTimeout);timers.current=[];
  effectsRef.current?.replaceChildren();
  boardRef.current?.querySelectorAll('.piece-travel,.piece-arrive,.capture-flash,.promotion-flash').forEach(el=>el.classList.remove('piece-travel','piece-arrive','capture-flash','promotion-flash'));
 }
 function overlayFrom(svg:SVGElement|null,at:Square,cls:string){
  const layer=effectsRef.current,button=sq(at),board=boardRef.current;if(!svg||!layer||!button||!board)return null;
  const a=button.getBoundingClientRect(),b=board.getBoundingClientRect();const wrapper=document.createElement('div');wrapper.className='piece-effect '+cls;
  wrapper.style.left=(a.left+a.width/2-b.left)+'px';wrapper.style.top=(a.top+a.height/2-b.top)+'px';
  wrapper.style.width=a.width+'px';wrapper.style.height=a.height+'px';wrapper.append(svg.cloneNode(true));layer.append(wrapper);return wrapper;
 }
 function visualPiece(type:PieceSymbol,color:Color){
  // The drawing is identical to Piece; use an SVG DOM node from the same
  // vector definitions through a hidden, inert template rendered below.
  return boardRef.current?.querySelector<SVGElement>('[data-template="'+color+type+'"] svg')??null;
 }
 function flash(s:Square,cls:string){
  const el=sq(s);if(!el)return;el.classList.add(cls);const t=window.setTimeout(()=>el.classList.remove(cls),duration+230);timers.current.push(t);
 }
 function clearDrag(){ghost.current?.remove();ghost.current=null;boardRef.current?.querySelectorAll('.drag-source,.drag-target').forEach(el=>el.classList.remove('drag-source','drag-target'));}
 useLayoutEffect(()=>{
  const prev=previous.current;const current:Snapshot={fen,last:lastMove};previous.current={snapshot:current,flipped};
  clearAnimations();clearDrag();
  const landing=dragLanding.current;dragLanding.current=null;
  if(!duration||!prev||!boardRef.current)return;
  if(prev.flipped!==flipped){animate(boardRef.current,[{opacity:.55,transform:'scale(.985)'},{opacity:1,transform:'scale(1)'}],{duration,easing:'ease-out'});return}
  const plan=planTransition(prev.snapshot,current);
  if(plan.kind==='reset'){animate(boardRef.current,[{opacity:.4,transform:'scale(.985)'},{opacity:1,transform:'scale(1)'}],{duration,easing:'ease-out'});return}
  const board=boardRef.current,rect=board.getBoundingClientRect();
  const center=(s:Square)=>{const b=boardPoint(s,flipped);return {x:(b.x+.5)*rect.width/8,y:(b.y+.5)*rect.height/8}};
  for(const p of plan.removed){
   const captured=overlayFrom(visualPiece(p.piece,p.color),p.square,'captured');
   if(captured)animate(captured,[{opacity:1,transform:'translate(-50%,-50%) scale(1)'},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.43},{opacity:0,transform:'translate(-50%,-64%) scale(.48) rotate(-12deg)'}],{duration:duration+90,easing:'cubic-bezier(.3,.7,.25,1)',fill:'both'},()=>captured.remove());
   flash(p.square,'capture-flash');
  }
  for(const p of plan.restored){const el=sq(p.square)?.querySelector('.piece');if(el)animate(el,[{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'scale(1)'}],{duration,delay:duration*.25,fill:'both',easing:'ease-out'})}
  for(const t of plan.travels){
   const from=landing&&landing.from===t.from&&landing.to===t.to?landing:center(t.from),to=center(t.to);
   const target=sq(t.to),piece=target?.querySelector<SVGElement>('.piece');if(!target||!piece)continue;
   target.classList.add('piece-travel');const dx=from.x-to.x,dy=from.y-to.y;
   const frames:Keyframe[]=[{transform:'translate3d('+dx+'px,'+dy+'px,0) scale(1.055)'},...(t.original==='n'?[{transform:'translate3d('+(dx*.45)+'px,'+(dy*.45-rect.width*.022)+'px,0) scale(1.13)',offset:.48}]:[]),{transform:'translate3d(0,0,0) scale(1)',offset:.88},{transform:'translate3d(0,0,0) scale(1)'}];
   const opts={duration,easing:'cubic-bezier(.22,.8,.25,1)',fill:'both' as const};
   if(t.original!==t.final){
    const moving=overlayFrom(visualPiece(t.original,t.color),t.to,'promoting');
    if(moving){animate(moving,[{transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) scale(1.06)',opacity:1},{transform:'translate(-50%,-50%) scale(1)',opacity:1,offset:.87},{transform:'translate(-50%,-50%) scale(.75)',opacity:0}],opts,()=>moving.remove());animate(piece,[{opacity:0,transform:'scale(.65)'},{opacity:0,transform:'scale(.65)',offset:.75},{opacity:1,transform:'scale(1.12)',offset:.94},{opacity:1,transform:'scale(1)'}],{...opts,duration:duration+110},()=>target.classList.remove('piece-travel'));flash(t.to,'promotion-flash');continue}
   }
   animate(piece,frames,opts,()=>target.classList.remove('piece-travel'));
  }
  return clearAnimations;
 // A new board position or orientation is the only trigger. Selection, hints
 // and unrelated state must not restart or interrupt an ongoing movement.
 },[fen,flipped,motion]);
 useLayoutEffect(()=>{
  if(!demo||locked||!duration||!boardRef.current)return;
  const piece=game.get(demo.from);if(!piece)return;
  const g=overlayFrom(visualPiece(piece.type,piece.color),demo.from,'demo-ghost');if(!g)return;
  const a=boardPoint(demo.from,flipped),b=boardPoint(demo.to,flipped),r=boardRef.current.getBoundingClientRect();
  const dx=(b.x-a.x)*r.width/8,dy=(b.y-a.y)*r.height/8;
  const end='translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px))';
  animate(g,[{opacity:0,transform:'translate(-50%,-50%) scale(.9)'},{opacity:.83,transform:'translate(-50%,-50%) scale(1.05)',offset:.12},{opacity:.83,transform:end+' scale(1)',offset:.72},{opacity:0,transform:end+' scale(1.1)'}],{duration:Math.max(500,duration*2.7),easing:'ease-in-out',fill:'both'},()=>g.remove());
  return ()=>g.remove();
 },[demo?.token,fen,flipped,motion]);
 useLayoutEffect(()=>{if(locked){pointer.current=null;clearDrag()}},[locked]);
 function down(e:ReactPointerEvent<HTMLDivElement>){
  if(locked||e.button!==0||pointer.current)return;
  const s=(e.target as HTMLElement).closest<HTMLElement>('[data-square]')?.dataset.square as Square|undefined;if(!s)return;
  pointer.current={s,x:e.clientX,y:e.clientY,id:e.pointerId,dragging:false};e.currentTarget.setPointerCapture(e.pointerId);
 }
 function move(e:ReactPointerEvent<HTMLDivElement>){
  const a=pointer.current;if(!a||a.id!==e.pointerId||locked)return;
  const p=game.get(a.s);if(!p||p.color!==game.turn())return;
  if(!a.dragging&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>8){
   a.dragging=true;
   // Dragging a visually in-flight piece should immediately take control.
   clearAnimations();const source=sq(a.s);ghost.current=overlayFrom(source?.querySelector('.piece')??null,a.s,'drag-ghost');source?.classList.add('drag-source');
   game.moves({square:a.s,verbose:true}).forEach(m=>sq(m.to)?.classList.add('drag-target'));
  }
  if(a.dragging&&ghost.current&&boardRef.current){
   const r=boardRef.current.getBoundingClientRect();ghost.current.style.left=(e.clientX-r.left)+'px';ghost.current.style.top=(e.clientY-r.top)+'px';
  }
 }
 function cancel(){pointer.current=null;clearDrag()}
 function up(e:ReactPointerEvent<HTMLDivElement>){
  const a=pointer.current;if(!a||a.id!==e.pointerId)return;pointer.current=null;
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-square]')?.dataset.square as Square|undefined;
  const r=boardRef.current?.getBoundingClientRect();
  if(locked){clearDrag();return}
  if(a.dragging&&target&&target!==a.s&&game.moves({square:a.s,verbose:true}).some(m=>m.to===target)){
   if(r&&!game.moves({square:a.s,verbose:true}).some(m=>m.to===target&&m.promotion))dragLanding.current={from:a.s,to:target,x:e.clientX-r.left,y:e.clientY-r.top};
   clearDrag();onDrag(a.s,target);
  }else if(a.dragging){
   const wrapper=ghost.current,src=sq(a.s),board=boardRef.current;
   if(duration&&wrapper&&src&&board){const dest=src.getBoundingClientRect(),base=board.getBoundingClientRect();const x=e.clientX-base.left,y=e.clientY-base.top;
    const dx=dest.left+dest.width/2-base.left-x,dy=dest.top+dest.height/2-base.top-y;
    ghost.current=null;board.querySelectorAll('.drag-target').forEach(el=>el.classList.remove('drag-target'));
    animate(wrapper,[{transform:'translate(-50%,-50%) scale(1.13)'},{transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) scale(1)'}],{duration:Math.min(duration,180),easing:'ease-out'},()=>{wrapper.remove();src.classList.remove('drag-source')});
   }else clearDrag();
  }else{clearDrag();if(target&&a.s!==target&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>12)onDrag(a.s,target);else if(target)onSquare(target)}
 }
 return <div className="board-frame"><div ref={boardRef} className="board" aria-label="Tablero de ajedrez" onPointerCancel={cancel} onLostPointerCapture={()=>{if(pointer.current)cancel()}} onPointerDown={down} onPointerMove={move} onPointerUp={up}>
 {Array.from(ranks).flatMap((rank,r)=>Array.from(files).map((file,c)=>{const s=(file+rank) as Square,p=game.get(s);const checked=p?.type==='k'&&p.color===game.turn()&&game.isCheck();return <button key={s} type="button" data-square={s} aria-label={s+(p?' '+PIECE_NAMES[p.type]+' '+(p.color==='w'?'blanco':'negro'):' vacía')} aria-pressed={selected===s} className={'square '+((r+c)%2?'dark':'light')+(selected===s?' selected':'')+(last&&(last.from===s||last.to===s)?' last':'')+(checked?' check':'')+(checked&&game.isCheckmate()?' mate':'')+(hint&&(hint.from===s||hint.to===s)?' hinted':'')} onClick={e=>{if(e.detail===0&&!locked)onSquare(s)}}>{c===0&&<span className="rank">{rank}</span>}{r===7&&<span className="file">{file}</span>}{p&&<Piece type={p.type} color={p.color}/ >}{targets.includes(s)&&<span className={p?'capture-dot':'move-dot'}/>}</button>}))}
 <div ref={effectsRef} className="board-effects" aria-hidden="true"/>
 <div className="piece-templates" aria-hidden="true">{(['w','b'] as Color[]).flatMap(color=>(['p','n','b','r','q','k'] as PieceSymbol[]).map(type=><span key={color+type} data-template={color+type}><Piece type={type} color={color}/></span>))}</div>
 {h1&&h2&&<svg key={hint!.from+hint!.to} className="hint-arrow" viewBox="0 0 800 800" aria-hidden="true"><defs><marker id={'arrow-'+id} markerWidth="4" markerHeight="4" refX="2.4" refY="1.5" orient="auto"><path d="M0,0 L3,1.5 L0,3z" fill="#fdc65f"/></marker></defs><path className="hint-line" fill="none" pathLength="1" d={hintPath} stroke="#fdc65f" strokeWidth="18" strokeLinecap="round" markerEnd={'url(#arrow-'+id+')'} opacity=".86"/></svg>}
 </div></div>
}
