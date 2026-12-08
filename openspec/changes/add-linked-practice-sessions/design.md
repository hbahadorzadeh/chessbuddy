## Context

Practice boards currently reconstruct from the standard starting position and append moves to one UUID. Replay accepts arbitrary FEN and supports seeking, but is intentionally immutable. The requested experience needs movable arbitrary positions and safe exploration of alternatives without mutating the original line.

The feature remains an anonymous prototype: process-global app memory, seven-day best-effort retention, per-process atomic revisions, and browser/widget recovery are retained. It does not add a database, authentication, engine analysis, or multiplayer access.

## Goals / Non-Goals

**Goals:**

- Start a practice analysis session from any legal FEN.
- Fork a new linked session from any already-known ply, preserving the parent session.
- Show and switch among related sessions in one mounted board view.
- Validate every move against the selected session's initial position and complete history.
- Keep ChatGPT context, snapshots, revisions, and recovery scoped to the selected session.

**Non-Goals:**

- A general-purpose variation tree stored inside one record.
- Rewinding or deleting moves from an existing session.
- Automatic engine replies or engine evaluation.
- Cross-instance durable synchronization on Vercel.
- Linking multiplayer games or replay records into practice analysis sessions.

## Decisions

1. **Use separate session records for forks.** A fork receives a fresh UUID and immutable lineage metadata (`lineageId`, `parentSessionId`, and `forkPly`). The parent is never truncated. This preserves current revision and recovery guarantees while giving the user alternatives. A tree embedded in one record was rejected because it would complicate compare-and-swap mutations and snapshot recovery.

2. **Persist the authoritative initial FEN.** Practice state becomes `initialFen + moves[]`, rather than assuming the standard start. FEN is canonicalized and validated by chess.js. Forked sessions retain the root initial FEN and the full prefix through the fork so repetition and move-count history are not lost. The selected session's complete SAN history remains the source for legal reconstruction.

3. **Expose one board resource with a session switcher.** Forking and switching update the existing widget in place. The widget shows the selected session, parent/fork label, and sibling/child summaries, and ignores results for a different selected session. No ordinary move renders a replacement board.

4. **Separate creation, forking, and moving tools.** `new_game` gains an optional `initialFen` for a fresh practice session. A new `fork_practice_session` tool accepts a source session, source revision, and fork ply, then returns the child session and linked-session metadata with board UI metadata. Existing move/read/recovery tools remain session-scoped and require the selected UUID and revision.

5. **Use session-scoped snapshots.** Snapshots carry `initialFen`, full moves, timing, expiry, and lineage metadata. Recovery reconstructs only the same session UUID and rejects mismatched or divergent lineage. A linked-session list is advisory and can be incomplete after process loss; the selected session's local history remains recoverable.

6. **Keep clocks and retention explicit.** A newly forked session starts approximate analysis timing at the fork, with no fabricated historical durations for the prefix. Each session has its own seven-day deadline from its last committed move, and memory loss can remove any linked record sooner. The UI labels analysis timing as approximate and does not present it as a competition clock.

7. **Preserve the deployed plugin contract.** Existing MCP tool names, required inputs, response fields, board resource URI, and standard-start behavior remain valid. New fields are optional/additive, `initialFen` defaults to the standard position, and the fork operation is a new tool. The widget must tolerate responses from older servers and old snapshots without FEN or lineage metadata. This is preferred over versioning or replacing the deployed resource because ChatGPT may retain an existing app connection.

## Risks / Trade-offs

- **[Risk]** Forking creates more records and can hit the 1,000-game process limit sooner. → Apply the same bounded capacity, prune expired records, and reject creation at capacity rather than evicting active sessions.
- **[Risk]** A forked session may be reconstructed on another Vercel instance without its sibling list. → Preserve the selected session through its full snapshot and disclose that linked-session discovery is best-effort.
- **[Risk]** Derived FEN alone would lose repetition context. → Store the complete root-to-fork prefix in the child session.
- **[Risk]** ChatGPT could accidentally move the parent after the user switches. → Include selected session ID/revision in model context and reject stale or cross-session mutations.
- **[Risk]** Existing callers omit `initialFen`. → Keep the standard starting position as the default and treat the new field as additive.

## Migration Plan

Existing stored practice records are in-memory and may be discarded on restart, so no database migration is needed. New records include the canonical standard-start FEN when callers use the old shape. Existing browser snapshots without `initialFen` are interpreted as standard-start sessions; snapshots with an unknown schema are rejected or ignored without replacing the visible board.

Rollback is code rollback: old clients continue to use standard-start sessions and do not call fork tools. New arbitrary-FEN sessions are best-effort memory records and may become unavailable after rollback or restart.

The rollout must first verify the existing standard-start flow against the updated MCP endpoint. A partial rollout must not require new fields from old callers, and a failed fork must not mutate an existing session. The implementation must include compatibility checks for MCP discovery, the existing board resource, legacy snapshots, old move payloads, and ordinary reads/reopens.

## Open Questions

- Whether the UI should show all descendants or only the direct parent and children; the first implementation will show the selected session, its parent, and direct children/siblings available from the local linked-session index.
- Whether a fork should inherit the parent title; the first implementation will generate a concise variation label from the fork ply and first child move.
