import {restoreTiming,GAME_RETENTION_MS,gameStats} from './game-stats';
import {describePosition,positionInput,type Position} from './chess';

/** Restore only a matching game's legal, non-regressing history. Never use a global last-game ID. */
export function restoreSession(incoming:Position,saved:unknown):Position {
  try{
    if(!saved || typeof saved!=='object' || !incoming.gameId)return incoming;
    const value=saved as {gameId?:unknown;moves?:unknown;initialFen?:unknown;timing?:unknown;expiresAt?:unknown;lineage?:unknown;linkedSessions?:unknown};
    if(value.gameId!==incoming.gameId || !Array.isArray(value.moves))return incoming;
    if(typeof value.expiresAt==='number' && value.expiresAt<=Date.now())return incoming;
    const {moves,initialFen}=positionInput.parse({moves:value.moves,initialFen:typeof value.initialFen==='string'?value.initialFen:undefined});
    const position=describePosition(moves,initialFen);
    const timing=restoreTiming(value.timing,moves.length);
    if(timing && timing.updatedAt+GAME_RETENTION_MS<=Date.now())return incoming;
    const restored={...position,gameId:incoming.gameId,lineage:position.lineage??(value.lineage as typeof position.lineage),linkedSessions:Array.isArray(value.linkedSessions)?value.linkedSessions:position.linkedSessions,timing,stats:gameStats(moves,timing,position.gameOver)};
    if(restored.revision<incoming.revision || !incoming.moves.every((m,i)=>restored.moves[i]===m))return incoming;
    return restored.revision===incoming.revision?incoming:restored;
  }catch{return incoming;}
}
export function sessionSnapshot(position:Position){return {gameId:position.gameId,moves:position.moves,initialFen:position.initialFen,lineage:position.lineage,linkedSessions:position.linkedSessions,timing:position.timing,expiresAt:position.stats.expiresAt};}
