## ADDED Requirements

### Requirement: Arbitrary-FEN practice sessions
Practice sessions SHALL accept a legal canonical initial FEN and SHALL validate all moves from that position. When no FEN is supplied, the standard starting position SHALL remain the default.

#### Scenario: Start from a legal middle-game FEN
- **WHEN** a user starts practice with a legal FEN whose side to move is Black
- **THEN** the board opens with that position, Black to move, the FEN's castling/en-passant state, and the FEN's move number preserved

#### Scenario: Illegal initial FEN
- **WHEN** a user starts practice with an invalid or structurally illegal FEN
- **THEN** the request is rejected without creating a session

#### Scenario: Move from an arbitrary position
- **WHEN** a legal SAN or UCI move is submitted to an arbitrary-FEN session
- **THEN** the server validates it from the stored initial FEN and complete history and returns the resulting position

### Requirement: Linked fork sessions
The system SHALL create a new practice session when a user forks from an earlier ply. The source session SHALL remain unchanged, and the child SHALL retain lineage metadata and the complete history through the fork.

#### Scenario: Fork without overwriting
- **WHEN** the user forks session A at ply 8 using its current revision
- **THEN** session B receives a new UUID, records A as its parent and ply 8 as its fork point, and session A remains at its original revision and history

#### Scenario: Continue a fork
- **WHEN** the user makes a move in session B after forking
- **THEN** only B's revision and history advance, while A remains readable and selectable

#### Scenario: Stale fork request
- **WHEN** a fork targets an old source revision or a ply outside the source history
- **THEN** the server returns a revision or range conflict and creates no child session

#### Scenario: Fork from a terminal position
- **WHEN** the selected ply is already checkmate, stalemate, or another terminal position
- **THEN** the fork may display and review that position but rejects moves that would continue the finished game

### Requirement: Linked-session navigation
The practice widget SHALL display the selected session and available linked-session summaries in one mounted view. Switching sessions SHALL update the board in place and SHALL not create a replacement board resource.

#### Scenario: Switch to a linked session
- **WHEN** the user selects a parent, child, or locally known sibling session
- **THEN** the widget displays that session's FEN, history, revision, status, and lineage label and publishes that session as the current model context

#### Scenario: Ignore stale session results
- **WHEN** a result for a different session or an older revision arrives after switching
- **THEN** the widget preserves the selected session and does not replace its position

#### Scenario: Missing linked record
- **WHEN** a linked-session summary exists locally but its server record is unavailable
- **THEN** the widget preserves the selected local history, reports that the linked session needs recovery or re-import, and does not create a replacement session

### Requirement: Session-scoped model mutations
Practice reads, moves, forks, guidance, snapshots, and recovery SHALL identify the selected session UUID and expected revision. ChatGPT SHALL receive enough context to commit a move only to the selected session.

#### Scenario: Model commits to selected session
- **WHEN** ChatGPT submits a move with the selected session UUID and current revision
- **THEN** the server validates and commits it to that session only

#### Scenario: Cross-session mutation
- **WHEN** a move or fork uses a session UUID that is not the selected board session or uses a snapshot from another UUID
- **THEN** the request is rejected without mutating either session

#### Scenario: Repeated fork request
- **WHEN** a fork request is retried after the response is lost
- **THEN** the client can identify the already-created child from its request identity or linked metadata without creating duplicate equivalent sessions

### Requirement: Recoverable arbitrary-FEN state
Snapshots SHALL include the canonical initial FEN, complete session history, revision, timing metadata, expiry, and lineage identity. Recovery SHALL reconstruct the same session UUID only when the supplied state is compatible.

#### Scenario: Recover after cache loss
- **WHEN** a request reaches an empty process cache with a complete snapshot for an arbitrary-FEN session
- **THEN** the server reconstructs the same session UUID and position after validating the FEN, history, revision, expiry, and lineage

#### Scenario: Snapshot conflict
- **WHEN** a snapshot has a different UUID, initial FEN, lineage, or divergent history from an existing session
- **THEN** recovery is rejected without rewinding or overwriting the existing record

#### Scenario: Legacy standard-start snapshot
- **WHEN** a pre-feature snapshot omits initial FEN but contains valid practice history
- **THEN** the server treats it as standard-start state for compatibility and does not invent a different position

### Requirement: Best-effort linked-session retention
Linked practice sessions SHALL use the existing bounded process-memory policy and SHALL disclose that links may disappear after restart, cross-instance routing, expiry, or capacity limits.

#### Scenario: Retention and capacity
- **WHEN** a fork is created or a move commits
- **THEN** the session follows the configured bounded capacity and seven-day best-effort retention policy without evicting active sessions silently

#### Scenario: No durable-game claim
- **WHEN** the widget or ChatGPT describes linked sessions
- **THEN** it identifies them as temporary anonymous analysis sessions and does not claim durable saved-game or cross-instance continuity

### Requirement: Deployed plugin compatibility
The updated MCP endpoint and practice widget SHALL remain compatible with existing standard-start callers, deployed ChatGPT connections, and legacy snapshots. New behavior SHALL be additive and SHALL NOT require callers to provide new fields for existing flows.

#### Scenario: Existing new-game call
- **WHEN** an existing caller invokes `new_game` without `initialFen`
- **THEN** the server creates the same kind of standard-start practice session with the existing tool name and required input shape

#### Scenario: Existing move and reopen flow
- **WHEN** an existing caller uses `open_practice_board`, `read_practice_board`, or `play_practice_move` with the current game UUID, revision, and snapshot shape
- **THEN** the request continues to validate and update the standard-start session without requiring lineage fields

#### Scenario: Legacy snapshot
- **WHEN** the updated server receives a valid pre-feature snapshot without `initialFen` or linked-session metadata
- **THEN** it interprets the snapshot as standard-start state and preserves the existing UUID, history, and recovery behavior

#### Scenario: Existing ChatGPT connection
- **WHEN** ChatGPT invokes the deployed MCP resource using the existing board resource URI
- **THEN** MCP discovery, resource loading, board rendering, and ordinary move synchronization continue without requiring a new app connection

#### Scenario: Additive fork failure
- **WHEN** a new fork request is invalid, stale, unavailable, or exceeds capacity
- **THEN** it returns an explicit error and leaves the source session and existing plugin flows unchanged
