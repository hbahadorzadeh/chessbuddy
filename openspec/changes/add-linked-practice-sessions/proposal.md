## Why

Replay mode can display an arbitrary FEN, but it is immutable, so players cannot interactively test ideas from a middle-game position. Practice mode also has no safe way to rewind and compare alternatives without overwriting the current line. Linked analysis sessions provide movable arbitrary positions while preserving every explored line.

## What Changes

- Allow a practice analysis session to start from any legal FEN, preserving side to move, castling rights, en-passant state, halfmove clock, and move number.
- Allow a player to rewind to an earlier ply and fork a new linked analysis session instead of deleting the later continuation.
- Show related sessions in the same board view with labels, parent/fork metadata, and switching between sessions without opening replacement boards.
- Keep each session independently revisioned, recoverable, and validated by the same chess rules service.
- Keep analysis sessions separate from multiplayer games and immutable replay recordings; do not introduce engine evaluation or durable storage.

## Capabilities

### New Capabilities

- `linked-practice-analysis`: Arbitrary-FEN practice positions, rewind-and-fork sessions, linked-session navigation, and model-context synchronization.

### Modified Capabilities

None.

## Impact

This affects the practice domain model, MCP tool schemas, snapshots and recovery, widget state, model-context messages, and tests. Practice records will need an authoritative initial FEN plus lineage metadata, while the existing bounded process-memory retention and same-UUID recovery limitations remain. The replay viewer and multiplayer access model remain unchanged.
