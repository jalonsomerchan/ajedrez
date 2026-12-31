import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {analyze,LEVELS,explainMove} from '../src/engine';
import {LESSONS,PUZZLES,lessonFen,solutionMoves,isSolution} from '../src/lessons';
describe('Contenido educativo',()=>{
 for(const lesson of [...LESSONS,...PUZZLES])it(lesson.id+' tiene solución legal y posición válida',()=>{
  const g=new Chess(lessonFen(lesson));
  const other=g.board().flat().find(p=>p?.type==='k'&&p.color!==g.turn());
  expect(other).toBeTruthy();
  expect(g.isAttacked(other!.square,g.turn())).toBe(false);
  const sol=solutionMoves(lesson);
  expect(sol.length).toBeGreaterThan(0);
  for(const m of sol){expect(isSolution(lesson,m.from,m.to,m.promotion)).toBe(true);if(lesson.mate){g.move(m);expect(g.isCheckmate()).toBe(true);g.undo()}}
 });
});
describe('Motor',()=>{
 it('incluye 12 niveles distintos y todos devuelven una jugada legal',()=>{expect(LEVELS.length).toBe(12);for(let n=0;n<12;n++){const g=new Chess();const a=analyze(g.fen(),n,false,.25);expect(a).not.toBeNull();expect(g.move(a!)).toBeTruthy()}},20000);
 it('elige mate en una y explica por qué',()=>{const g=new Chess('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1');const a=analyze(g.fen(),11,true);expect(a?.title).toBe('¡Jaque mate!');g.move(a!);expect(g.isCheckmate()).toBe(true)});
 it('respeta reglas especiales',()=>{const g=new Chess('4k3/8/8/8/8/8/8/4K2R w K - 0 1');expect(explainMove(g.fen(),{from:'e1',to:'g1'}).title).toBe('Enroque')});
 it('no propone jugadas en posición terminal',()=>expect(analyze('7k/6Q1/5K2/8/8/8/8/8 b - - 0 1')).toBeNull());
});
