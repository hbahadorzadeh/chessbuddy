import {z} from 'zod';
import {timingSchema} from './game-stats';
import {type Position, STANDARD_INITIAL_FEN} from './chess';

export const gameSnapshotSchema=z.object({
 gameId:z.string().uuid(),moves:z.array(z.string().min(2).max(12)).max(400),
 initialFen:z.string().max(160).optional(),timing:timingSchema.optional(),expiresAt:z.number().int().nonnegative().nullable().optional(),
 lineage:z.object({lineageId:z.string().uuid(),parentSessionId:z.string().uuid().optional(),forkPly:z.number().int().min(0).max(400).optional()}).optional(),
 linkedSessions:z.array(z.object({gameId:z.string().uuid(),parentSessionId:z.string().uuid().optional(),forkPly:z.number().int().min(0).max(400).optional(),label:z.string().max(120),revision:z.number().int().min(0).max(400),available:z.boolean()})).max(100).optional(),
});
export type GameSnapshot=z.infer<typeof gameSnapshotSchema>;
export function gameSnapshot(position:Position):GameSnapshot {
 if(!position.gameId)throw new Error('This position has no game UUID.');
 return {gameId:position.gameId,moves:[...position.moves],initialFen:position.initialFen??STANDARD_INITIAL_FEN,timing:position.timing,expiresAt:position.stats.expiresAt,lineage:position.lineage,linkedSessions:position.linkedSessions};
}
