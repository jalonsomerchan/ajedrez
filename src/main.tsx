import {StrictMode,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Chess,type Square,type Color,type PieceSymbol,type Move} from 'chess.js';
import {ArrowLeft,ArrowRight,BookOpen,BrainCircuit,Check,ChevronRight,CircleHelp,Clock3,Flag,GraduationCap,History,Lightbulb,Menu,Play,RotateCcw,Settings2,Swords,Target,TrendingUp,Trophy,X} from 'lucide-react';
import {Board,Piece} from './board';
import {LEVELS,analyze,explainMove,material,PIECE_NAMES,type Advice} from './engine';
import {LESSONS,PUZZLES,lessonFen,solutionMoves,isSolution,type Lesson} from './lessons';
import './style.css';

type Page='home'|'setup'|'play'|'learn'|'lesson'|'puzzles'|'stats'|'settings'|'tips';
type Saved={moves:string[],level:number,color:Color,local:boolean,result?:string};
type Progress={done:string[],games:number,wins:number,draws:number,losses:number,hints:number};
const defaultProgress:Progress={done:[],games:0,wins:0,draws:0,losses:0,hints:0};
const read=<T,>(key:string,initial:T):T=>{try{return JSON.parse(localStorage.getItem('chess:'+key)||'null')??initial}catch{return initial}};
const save=(key:string,value:unknown)=>{try{localStorage.setItem('chess:'+key,JSON.stringify(value))}catch{}};
const uci=(m:Move)=>m.from+m.to+(m.promotion||'');
const build=(moves:string[],fen?:string)=>{const g=new Chess(fen);for(const move of moves){try{g.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move.slice(4)||undefined})}catch{break}}return g};
const resultOf=(g:Chess,player:Color)=>g.isCheckmate()?(g.turn()===player?'loss':'win'):g.isDraw()?'draw':null;
const groupTitles=['Las piezas','Reglas especiales','Estrategia','Táctica','Finales'];
const tips=[
 ['El centro primero','Controla d4, e4, d5 y e5. Un caballo central tiene más destinos que uno en una esquina.','opening'],
 ['Desarrolla tus piezas','Saca caballos y alfiles. Evita mover repetidamente la misma pieza sin necesidad.','development'],
 ['Protege al rey','Enrócate cuando sea seguro. No abras los peones delante de tu rey sin motivo.','castle'],
 ['Busca piezas indefensas','Antes de mover, pregunta qué amenaza el rival y qué piezas están sin defender.','hanging'],
 ['Jaque, captura, amenaza','Revisa en este orden tus posibles jugadas forzadas. Luego imagina la mejor respuesta del rival.','fork'],
 ['Clavadas','Una pieza clavada contra su rey no puede descubrir un ataque sobre ese rey.','pin'],
 ['El valor no es todo','Peón 1, caballo y alfil 3, torre 5, dama 9. El rey es invaluable. Valora también actividad y seguridad.','pawn-capture'],
 ['Mates básicos','Aprende a encerrar el rey rival; una ventaja de material no gana sola.','mate-queen'],
];
function App(){
 const [page,setPage]=useState<Page>('home');
 const [progress,setProgress]=useState<Progress>(read('progress',defaultProgress));
 const [saved,setSaved]=useState<Saved|null>(read('game',null));
 const [level,setLevel]=useState(()=>read('level',3));
 const [color,setColor]=useState<Color>('w');
 const [local,setLocal]=useState(false);
 const [moves,setMoves]=useState<string[]>([]);
 const [gameResult,setGameResult]=useState<string|null>(null);
 const [selected,setSelected]=useState<Square|null>(null);
 const [hint,setHint]=useState<Advice|null>(null);
 const [coach,setCoach]=useState(true);
 const [thinking,setThinking]=useState(false);
 const [hintBusy,setHintBusy]=useState(false);
 const [message,setMessage]=useState<{title:string,reason:string}|null>(null);
 const [rivalMessage,setRivalMessage]=useState<{title:string,reason:string}|null>(null);
 const [lesson,setLesson]=useState<Lesson>(LESSONS[0]);
 const [lessonReturn,setLessonReturn]=useState<'learn'|'puzzles'>('learn');
 const [lessonMove,setLessonMove]=useState<string[]>([]);
 const [lessonDone,setLessonDone]=useState(false);
 const [promotion,setPromotion]=useState<{from:Square,to:Square}|null>(null);
 const [confirm,setConfirm]=useState<'resign'|'restart'|null>(null);
 const [replay,setReplay]=useState<number|null>(null);
 const [flipped,setFlipped]=useState(false);
 const [theme,setTheme]=useState(read('theme','verde'));
 const [legalDots,setLegalDots]=useState(read('dots',true));
 const [autoCoach,setAutoCoach]=useState(read('coach',true));
 const workerRef=useRef<Worker|null>(null);const req=useRef(0);const counted=useRef(false);
 const isLesson=page==='lesson';
 const active=build(isLesson?lessonMove:moves,isLesson?lessonFen(lesson):undefined);
 const visible=page==='play'&&replay!==null?build(moves.slice(0,replay)):active;
 const hist=active.history({verbose:true});
 const last=visible.history({verbose:true}).at(-1);
 const human=isLesson||local||active.turn()===color;
 const blocked=isLesson?lessonDone:page!=='play'||!human||!!gameResult||replay!==null||active.isGameOver();
 const targets=selected&&legalDots&&!blocked?visible.moves({square:selected,verbose:true}).map(m=>m.to):[];
 const updateProgress=(fn:(p:Progress)=>Progress)=>setProgress(p=>{const v=fn(p);save('progress',v);return v});
 function stop(){req.current++;workerRef.current?.terminate();workerRef.current=null;setThinking(false);setHintBusy(false)}
 function navigate(next:Page){stop();setSelected(null);setHint(null);setMessage(null);setRivalMessage(null);setPromotion(null);setReplay(null);setConfirm(null);setPage(next)}
 function startGame(resume=false,forceLocal=false){const s=resume?saved:null;const localMode=s?.local??(forceLocal||local);stop();setMoves(s?.moves??[]);setColor(s?.color??color);setLevel(s?.level??level);setLocal(localMode);setGameResult(s?.result??null);setFlipped((s?.color??color)==='b'&&!localMode);setSelected(null);setHint(null);setMessage(null);setRivalMessage(null);setReplay(null);setConfirm(null);counted.current=!!s?.result;setPage('play');save('level',s?.level??level)}
 function startLesson(item:Lesson,back:'learn'|'puzzles'){stop();setLesson(item);setLessonReturn(back);setLessonMove([]);setLessonDone(false);setSelected(null);setHint(null);setPromotion(null);setMessage(null);setPage('lesson')}
 useEffect(()=>{if(page!=='play')return;const s={moves,level,color,local,result:gameResult??undefined};setSaved(s);save('game',s)},[page,moves,level,color,local,gameResult]);
 useEffect(()=>{if(page!=='play'||gameResult)return;const g=build(moves);const result=resultOf(g,color);if(result){setGameResult(result);if(!counted.current&&!local){counted.current=true;updateProgress(p=>({...p,games:p.games+1,wins:p.wins+(result==='win'?1:0),losses:p.losses+(result==='loss'?1:0),draws:p.draws+(result==='draw'?1:0)}))}}},[page,moves,color,local,gameResult]);
 function request(fen:string,isHint:boolean,cb:(a:Advice|null)=>void){const id=++req.current;workerRef.current?.terminate();let done=false;let w:Worker;const finish=(a:Advice|null)=>{if(done||req.current!==id)return;done=true;w?.terminate();workerRef.current=null;cb(a)};
 try{w=new Worker(new URL('./engine.worker.ts',import.meta.url),{type:'module'});workerRef.current=w;w.onmessage=e=>{if(e.data.id===id)finish(e.data.advice??null)};w.onerror=()=>finish(analyze(fen,0,isHint));w.postMessage({id,fen,level,hint:isHint});setTimeout(()=>{if(!done&&req.current===id)finish(analyze(fen,0,false))},3500)}catch{finish(analyze(fen,0,false))}}
 useEffect(()=>{if(page!=='play'||local||gameResult||replay!==null)return;const g=build(moves);if(g.turn()===color||g.isGameOver())return;setThinking(true);
 const timer=setTimeout(()=>request(g.fen(),false,a=>{setThinking(false);if(!a)return;try{const m=g.move(a);setMoves(prev=>[...prev,uci(m)]);if(autoCoach)setRivalMessage({title:'IA · '+a.title,reason:a.reason});setSelected(null);setHint(null)}catch{}}),220);
 return ()=>{clearTimeout(timer);stop()}},[page,moves,level,color,local,gameResult,replay]);
 function perform(from:Square,to:Square,p?:PieceSymbol){
 if(blocked)return;
 const legal=active.moves({square:from,verbose:true}).filter(m=>m.to===to);
 if(!legal.length){setSelected(null);return}
 if(legal.some(m=>m.promotion)&&!p){setPromotion({from,to});return}
 const chosen=legal.find(m=>!m.promotion||m.promotion===p);if(!chosen)return;
 setPromotion(null);setSelected(null);setHint(null);
 if(isLesson){if(!isSolution(lesson,from,to,p)){setMessage({title:'Prueba otra vez',reason:'El movimiento es legal, pero no resuelve este ejercicio. '+lesson.task});return}setLessonMove([uci(chosen)]);setLessonDone(true);setMessage({title:'¡Ejercicio superado!',reason:lesson.success});updateProgress(a=>({...a,done:a.done.includes(lesson.id)?a.done:[...a.done,lesson.id]}));return}
 if(hintBusy){stop()}
 const explain=explainMove(active.fen(),chosen);setMoves(x=>[...x,uci(chosen)]);
 if(autoCoach)setMessage(explain);else setMessage(null);
 }
 function square(s:Square){if(blocked)return;const p=active.get(s);
 if(selected===s){setSelected(null);return}if(selected&&active.moves({square:selected,verbose:true}).some(m=>m.to===s)){perform(selected,s);return}setSelected(p&&p.color===active.turn()?s:null)}
 function askHint(){if(blocked||hintBusy)return;setSelected(null);
 if(isLesson){const m=solutionMoves(lesson)[0];if(!m)return;setHint({...m,score:0,depth:0,title:'Mira la flecha',reason:lesson.task,alternatives:[]});setMessage({title:'Pista',reason:lesson.task});return}
 setHintBusy(true);setCoach(true);updateProgress(p=>({...p,hints:p.hints+1}));request(active.fen(),true,a=>{setHintBusy(false);if(a){setHint(a);setMessage({title:a.title,reason:a.reason})}});
 }
 function undo(){if(!moves.length)return;stop();setGameResult(null);counted.current=false;setMoves(p=>p.slice(0,Math.max(0,p.length-(local||p.length%2===(color==='w'?1:0)?1:2))));setSelected(null);setHint(null);setMessage(null);setRivalMessage(null);setReplay(null)}
 function resign(){stop();setGameResult('loss');setConfirm(null);if(!local&&!counted.current){counted.current=true;updateProgress(p=>({...p,games:p.games+1,losses:p.losses+1}))}}
 const header=<header className="top"><button className="brand" onClick={()=>navigate('home')}><div className="brand-icon"><Piece type="n" color="w"/></div><span>Ajedrez<small>APRENDE JUGANDO</small></span></button><button className="icon-btn" aria-label="Ajustes" onClick={()=>navigate('settings')}><Settings2 size={21}/></button></header>;
 const back=(label:string,action:()=>void)=><button className="back" onClick={action}><ArrowLeft size={18}/>{label}</button>;
 const card=(icon:React.ReactNode,title:string,description:string,action:()=>void,cls='')=><button className={'mode-card '+cls} onClick={action}><span className="tile-icon">{icon}</span><div><h3>{title}</h3><p>{description}</p></div><ChevronRight className="chev" size={20}/></button>;
 const bottom=<nav className="bottom"><button onClick={()=>navigate('home')} className={page==='home'?'current':''}><Swords/><span>Jugar</span></button><button onClick={()=>navigate('learn')} className={page==='learn'?'current':''}><GraduationCap/><span>Aprender</span></button><button onClick={()=>navigate('puzzles')} className={page==='puzzles'?'current':''}><Target/><span>Desafíos</span></button><button onClick={()=>navigate('stats')} className={page==='stats'?'current':''}><TrendingUp/><span>Progreso</span></button></nav>;
 const isBoard=page==='play'||page==='lesson';
 return <div data-theme={theme} className="app">{!isBoard&&header}
 {page==='home'&&<main className="home content"><section className="hero"><div><span className="eyebrow"><span className="gold-dot"/> TU ESCUELA DE AJEDREZ</span><h1>Tu próxima<br/>gran jugada.</h1><p>Aprende desde cero. Practica a tu ritmo.</p><button className="primary" onClick={()=>{setLocal(false);navigate('setup')}}><Play size={19} fill="currentColor"/> Nueva partida</button></div><div className="hero-art"><div className="hero-grid"/><Piece type="n" color="w"/><Piece type="p" color="b"/></div></section>{saved&&!saved.result&&<button className="resume" onClick={()=>startGame(true)}><History/><span><b>Continuar partida</b><small>{saved.moves.length} medias jugadas · {saved.local?'2 jugadores':LEVELS[saved.level]?.name}</small></span><ChevronRight/></button>}<div className="section-title"><h2>Explora y practica</h2><span>{progress.done.length} completados</span></div><div className="cards">{card(<GraduationCap/>,'Aprende desde cero',LESSONS.length+' lecciones interactivas',()=>navigate('learn'),'learn-card')}{card(<Target/>,'Desafíos tácticos','Resuelve posiciones en el tablero',()=>navigate('puzzles'),'puzzle-card')}{card(<Lightbulb/>,'Trucos de ajedrez','Ideas para pensar como un jugador',()=>navigate('tips'),'tips-card')}{card(<Swords/>,'Dos jugadores','Partida local en el mismo dispositivo',()=>{startGame(false,true)},'local-card')}</div></main>}
 {page==='setup'&&<main className="content setup">{back('Inicio',()=>navigate('home'))}<h1>Nueva partida</h1><p>Elige tu ritmo. Puedes pedir una pista cuando quieras.</p><div className="section-title"><h2>Rival</h2><span>12 niveles</span></div><div className="level-feature"><BrainCircuit size={34}/><div><span>NIVEL {level+1}</span><h2>{LEVELS[level].name}</h2><p>{LEVELS[level].desc}</p></div></div><div className="levels">{LEVELS.map((l,i)=><button key={l.name} className={i===level?'active':''} onClick={()=>setLevel(i)}><b>{i+1}</b><span>{l.name}</span></button>)}</div><h2>Juega con</h2><div className="segmented"><button className={color==='w'?'active':''} onClick={()=>setColor('w')}><Piece type="k" color="w"/> Blancas</button><button className={color==='b'?'active':''} onClick={()=>setColor('b')}><Piece type="k" color="b"/> Negras</button></div><button className="primary wide" onClick={()=>startGame()}><Play fill="currentColor" size={18}/> Empezar partida</button></main>}
 {(page==='learn'||page==='puzzles')&&<main className="content library">{back('Inicio',()=>navigate('home'))}<span className="eyebrow">{page==='learn'?'ESCUELA':'ENTRENAMIENTO'}</span><h1>{page==='learn'?'Aprende a jugar':'Desafíos tácticos'}</h1><p>{page==='learn'?'Aprende cada regla moviendo las piezas tú mismo.':'Encuentra la jugada correcta. Sin límite de tiempo.'}</p><div className="progress-summary"><Trophy size={23}/><div><b>{(page==='learn'?LESSONS:PUZZLES).filter(l=>progress.done.includes(l.id)).length} de {(page==='learn'?LESSONS:PUZZLES).length} completados</b><div className="meter"><i style={{width:100*(page==='learn'?LESSONS:PUZZLES).filter(l=>progress.done.includes(l.id)).length/(page==='learn'?LESSONS:PUZZLES).length+'%'}}/></div></div></div>{(page==='learn'?groupTitles:Array.from(new Set(PUZZLES.map(l=>l.group)))).map((group,idx)=><section key={group}><div className="section-title"><h2>{group}</h2><span>0{idx+1}</span></div><div className="lesson-list">{(page==='learn'?LESSONS:PUZZLES).filter(l=>l.group===group).map((l,i)=><button key={l.id} onClick={()=>startLesson(l,page)}><span className={'lesson-num '+(progress.done.includes(l.id)?'complete':'')}>{progress.done.includes(l.id)?<Check size={18}/>:i+1}</span><div><b>{l.title}</b><small>{l.task}</small></div><ChevronRight size={18}/></button>)}</div></section>)}</main>}
 {page==='tips'&&<main className="content library">{back('Inicio',()=>navigate('home'))}<h1>Trucos de ajedrez</h1><p>Ocho hábitos que mejoran tus partidas.</p>{tips.map(([title,desc,id],i)=><article className="tip" key={id}><span>{String(i+1).padStart(2,'0')}</span><div><h2>{title}</h2><p>{desc}</p><button className="text-button" onClick={()=>startLesson(LESSONS.find(l=>l.id===id)!,'learn')}>Practicar en el tablero <ArrowRight size={15}/></button></div></article>)}</main>}
 {page==='stats'&&<main className="content library">{back('Inicio',()=>navigate('home'))}<h1>Tu progreso</h1><p>Todo lo que aprendes queda guardado en este dispositivo.</p><div className="stat-grid">{[['Lecciones',LESSONS.filter(l=>progress.done.includes(l.id)).length+'/'+LESSONS.length],['Desafíos',PUZZLES.filter(l=>progress.done.includes(l.id)).length+'/'+PUZZLES.length],['Partidas',progress.games],['Victorias',progress.wins],['Tablas',progress.draws],['Pistas',progress.hints]].map(([k,v])=><div key={k}><strong>{v}</strong><span>{k}</span></div>)}</div><h2>Tu camino</h2>{groupTitles.map(g=>{const all=LESSONS.filter(l=>l.group===g);return <div className="group-progress" key={g}><b>{g}</b><span>{all.filter(l=>progress.done.includes(l.id)).length}/{all.length}</span><div className="meter"><i style={{width:100*all.filter(l=>progress.done.includes(l.id)).length/all.length+'%'}}/></div></div>})}</main>}
 {page==='settings'&&<main className="content library">{back('Inicio',()=>navigate('home'))}<h1>Ajustes</h1><h2>Tablero</h2><div className="segmented">{['verde','azul','madera'].map(t=><button key={t} className={theme===t?'active':''} onClick={()=>{setTheme(t);save('theme',t)}}>{t[0].toUpperCase()+t.slice(1)}</button>)}</div><button className="setting" onClick={()=>{setLegalDots(!legalDots);save('dots',!legalDots)}}><div><b>Mostrar movimientos legales</b><small>Marca destinos posibles al seleccionar una pieza</small></div><span className={'toggle '+(legalDots?'on':'')}/></button><button className="setting" onClick={()=>{setAutoCoach(!autoCoach);save('coach',!autoCoach)}}><div><b>Explicación automática</b><small>Consejos después de cada jugada</small></div><span className={'toggle '+(autoCoach?'on':'')}/></button><p className="muted">Las reglas se comprueban localmente. La IA no usa internet ni tiene una puntuación Elo certificada.</p></main>}
 {isBoard&&<main className="game-shell"><div className="game-top">{back(isLesson?'Volver':'Inicio',()=>navigate(isLesson?lessonReturn:'home'))}<div><b>{isLesson?lesson.title:local?'Dos jugadores':LEVELS[level].name}</b><small>{isLesson?lesson.group:'Partida libre'}</small></div><button className="icon-btn" aria-label="Voltear tablero" title="Voltear tablero" onClick={()=>setFlipped(v=>!v)}><RotateCcw size={20}/></button></div><div className="game-layout"><section className="board-column">{isLesson?<div className="instruction"><span className="eyebrow">APRENDE HACIENDO</span><b>{lesson.task}</b></div>:<div className="player-row"><div className="avatar rival"><Piece type="k" color={flipped?'w':'b'}/></div><div><b>{local?(flipped?'Blancas':'Negras'):((flipped?'w':'b')===color?'Tú':'Rival')}</b><small>{!local?((flipped?'w':'b')===color?'Jugador':LEVELS[level].name):'Jugador local'}</small></div><span className={'turn-dot '+(visible.turn()===(flipped?'w':'b')?'on':'')}/></div>}
 <Board game={visible} flipped={isLesson?false:flipped} selected={selected} targets={targets} last={last} hint={hint} locked={blocked} onSquare={square} onDrag={perform}/>
 {isLesson?<div className="lesson-actions"><button className="secondary" onClick={()=>startLesson(lesson,lessonReturn)}><RotateCcw size={18}/> Repetir</button><button className="primary" disabled={lessonDone} onClick={askHint}><CircleHelp size={20}/> Pista</button></div>:<><div className="player-row"><div className="avatar"><Piece type="k" color={flipped?'b':'w'}/></div><div><b>{local?(flipped?'Negras':'Blancas'):((flipped?'b':'w')===color?'Tú':'Rival')}</b><small>{thinking?'El rival está pensando…':gameResult?'Partida terminada':local?'Turno de '+(active.turn()==='w'?'blancas':'negras'):human?'Tu turno':'Turno rival'}</small></div><span className={'turn-dot '+(visible.turn()===(flipped?'b':'w')?'on':'')}/></div><div className="game-actions"><button onClick={undo} disabled={!moves.length||!!gameResult}><RotateCcw/><span>Deshacer</span></button><button className="hint-button" onClick={askHint} disabled={blocked||hintBusy}><CircleHelp/><span>{hintBusy?'Pensando':'Pista'}</span></button><button onClick={()=>{setSelected(null);setHint(null);setReplay(replay===null?Math.max(0,moves.length-1):null)}} disabled={!moves.length||thinking}><History/><span>{replay===null?'Jugada':'Volver'}</span></button><button onClick={()=>setConfirm('resign')} disabled={!!gameResult}><Flag/><span>Rendirse</span></button></div></>}
 </section><aside className="coach-column">{isLesson?<><div className="panel lesson-panel"><div className="panel-head"><GraduationCap size={22}/><h2>{lesson.title}</h2></div><p>{lesson.intro}</p><div className="coach-tip"><Lightbulb size={19}/><span>{lesson.task}</span></div></div>{message&&<div className={'feedback '+(lessonDone?'success':'')}><h3>{message.title}</h3><p>{message.reason}</p></div>}{lessonDone&&<button className="primary wide" onClick={()=>{const list=lessonReturn==='learn'?LESSONS:PUZZLES;const next=list[list.findIndex(l=>l.id===lesson.id)+1];if(next)startLesson(next,lessonReturn);else navigate(lessonReturn)}}>Siguiente <ArrowRight size={18}/></button>}</>:<><div className="panel coach-panel"><div className="panel-head"><BrainCircuit size={22}/><h2>Entrenador</h2><button className="tiny" onClick={()=>setCoach(v=>!v)}>{coach?'Ocultar':'Mostrar'}</button></div>{coach&&<><h3>{message?.title??'Piensa antes de mover'}</h3><p>{message?.reason??'Pulsa el botón ? para ver una sugerencia en el tablero, con su explicación. Las pistas se calculan para tu posición actual.'}</p>{hint&&<div className="hint-detail"><span>Jugada sugerida</span><strong>{hint.san} · {hint.from} → {hint.to}</strong><small>Motor local · profundidad {hint.depth}</small>{hint.reply&&<small>Posible respuesta rival: {hint.reply.san}</small>}{hint.alternatives.length>1&&<small>Otras opciones: {hint.alternatives.slice(1).map(a=>a.san).join(' · ')}</small>}</div>}{hint&&<button className="secondary wide" onClick={()=>perform(hint.from,hint.to,hint.promotion)}>Jugar sugerencia <ChevronRight size={17}/></button>}{rivalMessage&&<div className="rival-explanation"><b>{rivalMessage.title}</b><p>{rivalMessage.reason}</p></div>}</>}</div><div className="panel history-panel"><div className="panel-head"><History size={20}/><h2>Jugadas</h2><span>{hist.length}</span></div><div className="material-balance"><span>Material blancas: {material(visible,'w')/100}</span><span>Negras: {material(visible,'b')/100}</span></div><div className="move-list">{hist.length?Array.from({length:Math.ceil(hist.length/2)},(_,i)=><div key={i}><span>{i+1}.</span><button className={replay===i*2+1?'chosen':''} onClick={()=>{setHint(null);setSelected(null);setReplay(i*2+1)}}>{hist[i*2]?.san}</button>{hist[i*2+1]&&<button className={replay===i*2+2?'chosen':''} onClick={()=>{setHint(null);setSelected(null);setReplay(i*2+2)}}>{hist[i*2+1].san}</button>}</div>):<p className="muted">Aún no hay jugadas.</p>}</div>{replay!==null&&<div className="replay"><button aria-label="Anterior" onClick={()=>setReplay(v=>Math.max(0,(v??0)-1))}><ArrowLeft/></button><span>{replay}/{moves.length}</span><button aria-label="Siguiente" onClick={()=>setReplay(v=>Math.min(moves.length,(v??0)+1))}><ArrowRight/></button><button onClick={()=>setReplay(null)}>Salir</button></div>}</div>{gameResult&&<div className="feedback success"><Trophy/><h3>{active.isCheckmate()?(local?'Jaque mate':gameResult==='win'?'¡Has ganado!':'Jaque mate'):active.isDraw()?'Tablas':'Partida terminada'}</h3><p>{active.isDraw()?'La posición cumple una condición de tablas.':'Puedes revisar las jugadas o empezar otra partida.'}</p><button className="primary wide" onClick={()=>{setLocal(false);navigate('setup')}}>Nueva partida</button></div>}</>}
 </aside></div></main>}
 {!isBoard&&bottom}
 {promotion&&<div className="overlay" onClick={()=>setPromotion(null)}><div className="modal" onClick={e=>e.stopPropagation()}><h2>Coronar peón</h2><p>Elige una pieza</p><div className="promotion">{(['q','r','b','n'] as const).map(p=><button key={p} onClick={()=>perform(promotion.from,promotion.to,p)}><Piece type={p} color={active.turn()}/><small>{PIECE_NAMES[p]}</small></button>)}</div><button className="secondary wide" onClick={()=>setPromotion(null)}>Cancelar</button></div></div>}
 {confirm&&<div className="overlay"><div className="modal"><Flag size={28}/><h2>¿Rendirse?</h2><p>La partida se dará por terminada.</p><button className="primary wide" onClick={resign}>Rendirse</button><button className="secondary wide" onClick={()=>setConfirm(null)}>Seguir jugando</button></div></div>}
 </div>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
if(import.meta.env.PROD&&'serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}))}
