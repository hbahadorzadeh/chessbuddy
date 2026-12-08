## 1. Domain model and validation

- [x] 1.1 Extend practice position and stored-board models with canonical `initialFen`, lineage metadata, selected-session summaries, and backward-compatible standard-start defaults.
- [x] 1.2 Update chess reconstruction, move validation, status detection, repetition context, and timing initialization to operate from arbitrary initial FEN plus complete history.
- [x] 1.3 Add bounded linked-session storage with atomic creation, source revision checks, fork-ply validation, capacity handling, and no parent mutation.
- [x] 1.4 Add session-scoped snapshot parsing, validation, recovery, conflict handling, and legacy snapshot compatibility.

## 2. MCP contract

- [x] 2.1 Add optional `initialFen` to new practice-session creation and return canonical FEN plus session lineage metadata.
- [x] 2.2 Add `fork_practice_session` with source session UUID, expected revision, fork ply, and idempotent request identity; return the child without rendering a replacement board after ordinary moves.
- [x] 2.3 Add linked-session summaries and selected-session identity to practice reads, moves, guidance, recovery, and model-context payloads.
- [x] 2.4 Ensure stale, cross-session, divergent, repeated, unavailable, and out-of-range requests return explicit structured errors without mutation.

## 3. Widget experience

- [x] 3.1 Add arbitrary-FEN input to the practice-board creation flow and display the canonical starting position, side to move, and preserved move number.
- [x] 3.2 Add an in-place linked-session navigator showing the selected session, parent/fork relationship, and locally known related sessions.
- [x] 3.3 Add rewind-and-fork controls that create a linked child from the selected ply while preserving the parent view and history.
- [x] 3.4 Switch sessions safely in place, reject stale or cross-session results, publish the selected session to ChatGPT, and preserve local snapshots per UUID.
- [x] 3.5 Explain best-effort retention, incomplete linked-session discovery after cache loss, approximate analysis timing, and recovery actions in the UI.

## 4. Tests and verification

- [x] 4.1 Test legal/illegal arbitrary FENs, side-to-move, castling, en-passant, move numbering, terminal positions, and repetition-aware reconstruction.
- [x] 4.2 Test fork creation, parent immutability, child continuation, stale revisions, invalid plies, duplicate requests, capacity, and cross-session isolation.
- [x] 4.3 Test snapshot recovery and conflicts for arbitrary-FEN sessions, lineage metadata, legacy standard-start snapshots, expiry, and missing linked records.
- [x] 4.4 Test MCP tool discovery/structured payloads and widget session switching, stale-result rejection, model-context updates, and no replacement board rendering.
- [x] 4.5 Run typecheck, lint, unit/integration tests, strict OpenSpec validation, production build, and the HTTP/MCP smoke test; document any ChatGPT-host verification that remains pending.

## 5. Deployed-plugin compatibility

- [x] 5.1 Preserve existing MCP tool names, required inputs, response fields, board resource URI, standard-start defaults, and ordinary board-opening behavior.
- [x] 5.2 Accept legacy snapshots and old move/read/reopen payloads without requiring FEN or lineage metadata, and tolerate older server responses in the updated widget.
- [x] 5.3 Add regression tests for MCP discovery, existing board rendering, standard-start moves, reopen/recovery, legacy snapshots, and additive fork failures.
- [x] 5.4 Verify rollout and rollback documentation, including the limitation that new temporary arbitrary-FEN sessions may disappear after rollback while existing standard-start flows remain usable.
