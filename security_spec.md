# Security Specification — Sala de Jogos

## 1. Data Invariants
1. **Identity Integrity**: A `PlayerProfile` at `/players/{playerId}` can only be created or updated by the authenticated, email-verified user whose `request.auth.uid == playerId` and `incoming().uid == request.auth.uid` (except atomic ±1 social counter updates).
2. **PII Isolation**: `/players/{playerId}` stores zero PII (no email, phone, or address). `gender` is strictly limited to `['unspecified', 'male', 'female', 'other']`. Public leaderboard visibility is explicitly gated by `isPublic == true`.
3. **Progression Anti-Cheat**: Newly created `PlayerProfile` documents must start with `pts == 0, wins == 0, ludoWins == 0, streak == 0, lvl == 0, sp == 0, followersCount == 0, likesCount == 0`. Updates can increment `wins`, `ludoWins`, `lvl` by at most `1` and `pts` by at most `5` per update.
4. **Social Atomicity (Follows & Likes)**: A player cannot follow or like their own profile (`followerUid != playerId`, `likerUid != playerId`). Every like/follow edge doc must be written atomically with a ±1 update to `likesCount` or `followersCount` on `/players/{playerId}` (verified via `existsAfter` / `getAfter`).
5. **Room Ownership, Visibility & Join Approval**: A `GameRoom` at `/rooms/{roomId}` must be created with `status == 'waiting'`, `hostUid == request.auth.uid`, `playerUids == [request.auth.uid]`, `visibility in ['public', 'private']`, and `roomId == roomId` path variable. `hostUid`, `gameType`, `roomId`, and `createdAt` are immutable. Adding a player to `playerUids` requires either host approval of a `RoomJoinRequest` at `/rooms/{roomId}/joinRequests/{requesterUid}` (updated atomically to `status == 'accepted'`) or an open direct join only if host-approved. Public rooms (`visibility == 'public'`) allow read-only spectator viewing without permission.
6. **Turn Authority**: Only the active player (`existing().playerUids[existing().turnIndex] == request.auth.uid`) may submit a board move or dice roll (`PlayMove` action) while `status == 'playing'`. Spectators cannot mutate room state.
7. **Terminal State Locking**: Once a `GameRoom` reaches `status == 'finished'`, no subsequent updates are permitted.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Spoofed Player Creation**: Creating `/players/victimUid` while authenticated as `attackerUid`.
2. **Shadow Field Injection on Player**: Creating `/players/attackerUid` with an extra `isAdmin: true` ghost field.
3. **Self-Granted Leaderboard Score**: Creating `/players/attackerUid` with `wins: 999, pts: 9999, sp: 1, likesCount: 500`.
4. **Stat Jump Cheat**: Updating `/players/attackerUid` to add `+50` wins in a single write.
5. **Non-Atomic Like Inflation**: Updating `/players/victimUid` to increment `likesCount` by `+10` or `+1` without atomically creating `/players/victimUid/likes/attackerUid`.
6. **Self-Like / Self-Follow**: Creating `/players/attackerUid/likes/attackerUid` or `/players/attackerUid/followers/attackerUid`.
7. **Invalid Gender Enum**: Updating `gender` to an arbitrary string exceeding allowed values (`['unspecified', 'male', 'female', 'other']`).
8. **Room ID Poisoning**: Creating `/rooms/invalid!@#id` with disallowed characters or >32 chars.
9. **Out-of-Turn Move Hijack**: Player 2 updating `boardState` in `/rooms/{roomId}` while `turnIndex == 0` (Player 1's turn).
10. **Host Spoofing on Room Update**: Player 2 attempting to change `hostUid` or `gameType` during an update.
11. **Post-Finish Tampering**: Any player attempting to update `winnerUid` or `boardState` after `status == 'finished'`.
12. **Unbounded Array / Wrong Board Size**: Submitting a `boardState` of length 200 in a Damas room (must be 64) or `playerUids` of size 10 (must be <= 4).
