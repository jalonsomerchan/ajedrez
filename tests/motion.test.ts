import {describe,it,expect} from 'vitest';
import {Chess,type Move} from 'chess.js';
import {planTransition,boardPoint,motionDuration,type Snapshot} from '../src/motion';
const shot=(g:Chess):Snapshot=>({fen:g.fen(),last:g.history({verbose:true}).at(-1)});
const after=(fen:string|undefined,move:Pick<Move,'from'|'to'|'promotion'>)=>{
 const g=new Chess(fen);const prev=shot(g);g.move(move);return {prev,next:shot(g)};
};
describe('Animaciones sincronizadas con la posición real de ajedrez',()=>{
 it('muestra desplazamiento para las dos partes y deshace correctamente',()=>{
  const g=new Chess();const a=shot(g);g.move('e4');const b=shot(g);g.move('e5');const c=shot(g);
  expect(planTransition(a,b).travels).toEqual([{from:'e2',to:'e4',original:'p',final:'p',color:'w'}]);
  expect(planTransition(b,c).travels[0]).toMatchObject({from:'e7',to:'e5',color:'b'});
  expect(planTransition(c,b).travels[0]).toMatchObject({from:'e5',to:'e7',color:'b'});
 });
 it('captura normal elimina solo la pieza capturada, restaurándola al retroceder',()=>{
  const {prev,next}=after('4k3/8/8/4n3/3P4/8/8/4K3 w - - 0 1',{from:'d4',to:'e5'});
  expect(planTransition(prev,next).removed).toEqual([{square:'e5',piece:'n',color:'b'}]);
  expect(planTransition(next,prev).restored).toEqual([{square:'e5',piece:'n',color:'b'}]);
 });
 it('anima rey y torre juntos, enroque corto blanco',()=>{
  const {prev,next}=after('4k3/8/8/8/8/8/8/4K2R w K - 0 1',{from:'e1',to:'g1'});
  expect(planTransition(prev,next)).toMatchObject({kind:'castle',travels:[{from:'e1',to:'g1'},{from:'h1',to:'f1'}]});
  expect(planTransition(next,prev).travels).toMatchObject([{from:'g1',to:'e1'},{from:'f1',to:'h1'}]);
 });
 it('anima enroque largo negro',()=>{
  const {prev,next}=after('r3k3/8/8/8/8/8/8/4K3 b q - 0 1',{from:'e8',to:'c8'});
  expect(planTransition(prev,next)).toMatchObject({kind:'castle',travels:[{from:'e8',to:'c8'},{from:'a8',to:'d8'}]});
 });
 it('captura al paso blanca y negra elimina la pieza de su casilla real',()=>{
  let t=after('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2',{from:'e5',to:'d6'});
  expect(planTransition(t.prev,t.next).removed).toEqual([{square:'d5',piece:'p',color:'b'}]);
  t=after('4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 2',{from:'e4',to:'d3'});
  expect(planTransition(t.prev,t.next).removed).toEqual([{square:'d4',piece:'p',color:'w'}]);
 });
 it('promoción y promoción con captura mantienen la pieza original durante el viaje',()=>{
  let t=after('4k3/P7/8/8/8/8/8/4K3 w - - 0 1',{from:'a7',to:'a8',promotion:'q'});
  expect(planTransition(t.prev,t.next)).toMatchObject({kind:'promotion',travels:[{original:'p',final:'q'}]});
  expect(planTransition(t.next,t.prev)).toMatchObject({travels:[{original:'q',final:'p'}]});
  t=after('1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1',{from:'a7',to:'b8',promotion:'n'});
  expect(planTransition(t.prev,t.next)).toMatchObject({kind:'promotion',removed:[{square:'b8',piece:'r'}],travels:[{original:'p',final:'n'}]});
 });
 it('no inventa desplazamientos al saltar entre posiciones de lecciones o historial',()=>{
  const g=new Chess(),a=shot(g);g.move('e4');g.move('e5');const c=shot(g);
  expect(planTransition(a,c).kind).toBe('reset');
  expect(planTransition(c,c).kind).toBe('none');
 });
 it('coordenadas y velocidades responden a los ajustes',()=>{
  expect(boardPoint('a1',false)).toEqual({x:0,y:7});expect(boardPoint('a1',true)).toEqual({x:7,y:0});
  expect(motionDuration('off')).toBe(0);expect(motionDuration('normal')).toBeGreaterThan(motionDuration('fast'));
 });
});
