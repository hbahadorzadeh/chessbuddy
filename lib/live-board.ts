import {gameSnapshotSchema,type GameSnapshot} from './game-snapshot';
import {initialTiming,commitTiming,restoreTiming,gameStats,GAME_RETENTION_MS,type GameTiming} from './game-stats';
import {randomUUID} from 'node:crypto';
import {describePosition, playMove, STANDARD_INITIAL_FEN, type Position, type PositionLineage, type LinkedSessionSummary} from './chess';

export type StoredBoard={moves:string[];revision:number;timing?:GameTiming;initialFen?:string;lineage?:PositionLineage;label?:string};
export interface BoardStore {create(key:string,value:StoredBoard):Promise<void>;read(key:string):Promise<StoredBoard|null>;compareAndSwap(key:string,revision:number,value:StoredBoard):Promise<boolean>}
type ForkReceipt={requestId:string;sourceGameId:string;sourceRevision:number;forkPly:number;childGameId:string};
const stateKey=Symbol.for('chessbuddy.practice.lineage.v1');
const globalState=globalThis as typeof globalThis & {[stateKey]?:{sessions:Map<string,StoredBoard>;receipts:Map<string,ForkReceipt>}};
function lineageState(){return globalState[stateKey]??= {sessions:new Map(),receipts:new Map()};}

export function liveBoards(store:BoardStore,now=Date.now){
 function remember(id:string,b:StoredBoard){lineageState().sessions.set(id,structuredClone(b));}
 function snapshot(id:string,b:StoredBoard):Position{
  const p=describePosition(b.moves,b.initialFen??STANDARD_INITIAL_FEN);const lineage=b.lineage;
  const linkedSessions:LinkedSessionSummary[]=lineage?Array.from(lineageState().sessions.entries()).filter(([,x])=>x.lineage?.lineageId===lineage.lineageId).map(([gameId,x])=>({gameId,parentSessionId:x.lineage?.parentSessionId,forkPly:x.lineage?.forkPly,label:x.label??(gameId===id?'Current analysis':'Linked analysis'),revision:x.revision,available:true})) : [];
  return {...p,gameId:id,initialFen:p.initialFen,lineage,linkedSessions,timing:b.timing,stats:gameStats(p.moves,b.timing,p.gameOver,now())};
 }
 const prefix=(a:string[],b:string[])=>a.every((m,i)=>b[i]===m);
 return {
  async open(moves:string[]=[],gameId?:string,initialFen=STANDARD_INITIAL_FEN){
   if(gameId)return this.read(gameId);const p=describePosition(moves,initialFen);const id=randomUUID();const record:StoredBoard={moves:p.moves,revision:p.revision,timing:initialTiming(p.moves.length,now()),initialFen:p.initialFen,lineage:{lineageId:randomUUID()},label:'Practice analysis'};if(p.gameOver)record.timing!.finishedAt=record.timing!.updatedAt;await store.create(id,record);remember(id,record);return snapshot(id,record);
  },
  async read(id:string,saved?:GameSnapshot):Promise<Position>{
   if(saved){const parsed=gameSnapshotSchema.parse(saved);if(parsed.gameId!==id)throw new Error('SNAPSHOT_MISMATCH: this history belongs to another game.');return this.recover(id,parsed.moves,parsed.moves.length,parsed.timing,parsed.expiresAt??undefined,parsed.initialFen,parsed.lineage);}
   const value=await store.read(id);if(!value)throw new Error('GAME_UNAVAILABLE: provide the latest snapshot (same gameId, complete moves and timing) or recover known history. Do not create a replacement game.');remember(id,value);return snapshot(id,value);
  },
  async recover(id:string,moves:string[],expectedRevision:number,recoveredTiming?:GameTiming,expiresAt?:number,initialFen=STANDARD_INITIAL_FEN,lineage?:PositionLineage):Promise<Position>{
   const p=describePosition(moves,initialFen);if(p.revision!==expectedRevision)throw new Error('INVALID_HISTORY: revision must match the complete history.');const known=restoreTiming(recoveredTiming,moves.length);if(recoveredTiming&&!known)throw new Error('INVALID_TIMING: move durations must match the history.');const timing=known??initialTiming(moves.length,now());if(p.gameOver&&timing.finishedAt===undefined)timing.finishedAt=timing.updatedAt;const record:StoredBoard={moves:p.moves,revision:expectedRevision,timing,initialFen:p.initialFen,lineage:lineage??{lineageId:randomUUID()},label:lineage?'Variation':'Practice analysis'};const existing=await store.read(id);
   if(existing){if(existing.initialFen&&existing.initialFen!==record.initialFen)throw new Error('HISTORY_CONFLICT: recovery initial FEN differs from the stored session.');if(existing.lineage&&lineage&&JSON.stringify(existing.lineage)!==JSON.stringify(lineage))throw new Error('HISTORY_CONFLICT: recovery lineage differs from the stored session.');if(existing.revision>=expectedRevision){if(!prefix(p.moves,existing.moves))throw new Error('HISTORY_CONFLICT: recovery cannot replace a different history.');remember(id,existing);return snapshot(id,existing);}if(!prefix(existing.moves,p.moves))throw new Error('HISTORY_CONFLICT: recovery cannot replace a different history.');if((expiresAt!==undefined&&expiresAt<=now())||timing.updatedAt+GAME_RETENTION_MS<=now())throw new Error('GAME_EXPIRED: the seven-day retention period has ended.');if(!await store.compareAndSwap(id,existing.revision,record))throw new Error('REVISION_CONFLICT: refresh before retrying recovery.');}
   else{if((expiresAt!==undefined&&expiresAt<=now())||timing.updatedAt+GAME_RETENTION_MS<=now())throw new Error('GAME_EXPIRED: the seven-day retention period has ended.');try{await store.create(id,record);}catch(error){if(!await store.read(id))throw error;return this.recover(id,moves,expectedRevision,recoveredTiming,expiresAt,initialFen,lineage);}}
   remember(id,record);return snapshot(id,record);
  },
  async play(id:string,expectedRevision:number,move:string,saved?:GameSnapshot){
   if(saved&&saved.moves.length!==expectedRevision)throw new Error('SNAPSHOT_MISMATCH: snapshot history must match expectedRevision.');const current=await this.read(id,saved);const repeated=(p:Position)=>{if(p.revision!==expectedRevision+1)return false;try{return JSON.stringify(playMove({moves:p.moves.slice(0,expectedRevision),move,initialFen:p.initialFen}).moves)===JSON.stringify(p.moves);}catch{return false;}};if(repeated(current))return current;if(current.revision!==expectedRevision)throw new Error('REVISION_CONFLICT: read_practice_board before retrying.');const next=playMove({moves:current.moves,move,initialFen:current.initialFen});const old=await store.read(id);const record:StoredBoard={moves:next.moves,revision:next.revision,timing:commitTiming(current.timing,current.revision,next.gameOver,now()),initialFen:current.initialFen,lineage:old?.lineage??current.lineage,label:old?.label};if(!await store.compareAndSwap(id,expectedRevision,record)){const latest=await this.read(id);if(repeated(latest))return latest;throw new Error('REVISION_CONFLICT: read_practice_board before retrying.');}remember(id,record);return snapshot(id,record);
  },
  async fork(sourceId:string,expectedRevision:number,forkPly:number,requestId:string){
   const state=lineageState();const prior=state.receipts.get(requestId);if(prior){if(prior.sourceGameId!==sourceId||prior.sourceRevision!==expectedRevision||prior.forkPly!==forkPly)throw new Error('REQUEST_CONFLICT: this requestId was used for different fork inputs.');const child=await store.read(prior.childGameId);if(!child)throw new Error('GAME_UNAVAILABLE: the linked analysis session is no longer in this instance.');return snapshot(prior.childGameId,child);}
   const source=await this.read(sourceId);if(source.revision!==expectedRevision)throw new Error('REVISION_CONFLICT: refresh the selected analysis before forking.');if(!Number.isInteger(forkPly)||forkPly<0||forkPly>source.moves.length)throw new Error('FORK_RANGE: fork ply is outside the selected history.');const parent=await store.read(sourceId);const lineage=parent?.lineage??{lineageId:randomUUID()};const moves=source.moves.slice(0,forkPly);const childId=randomUUID();const child:StoredBoard={moves,revision:moves.length,timing:initialTiming(moves.length,now()),initialFen:source.initialFen,lineage:{lineageId:lineage.lineageId,parentSessionId:sourceId,forkPly},label:`Variation from ply ${forkPly}`};child.timing!.approximate=true;await store.create(childId,child);remember(sourceId,parent??{...child,moves:source.moves,revision:source.revision,lineage});remember(childId,child);state.receipts.set(requestId,{requestId,sourceGameId:sourceId,sourceRevision:expectedRevision,forkPly,childGameId:childId});return snapshot(childId,child);
  },
 };
}
