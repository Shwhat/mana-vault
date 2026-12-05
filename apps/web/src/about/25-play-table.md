# Play table

The **Play** mode is a workspace for testing saved decks. Open it from the desktop or phone mode tabs, or choose **Open Play workspace** in a deck's Playtest tab.

## Modes

| Mode | What it does |
|---|---|
| Engine AI | Starts an optional Playmat game from a saved deck after checking exact card printings. The workspace shows the engine-provided turn, phase, step, active player and priority when available. Cards marked playable by the engine can be chosen from hand or the battlefield, offered abilities and combatants can be selected, mana can be paid with approved battlefield sources, and priority can be passed. Supported prompts are answered in the native workspace, including concession. The server must have a Playmat engine configured. |
| Manual solo | Starts an offline game in this browser with a shuffled main deck, a seven-card hand, mulligans, draws, library search and shuffle, zones, taps, face-down cards, counters, tokens, life, poison, energy, dice and coin flips. |
| Multiplayer table | Hosts a private manual Commander table for two or four signed-in players, joins a waiting table, or watches with an invitation code. |

Engine AI shows **Connected**, **Connection unavailable**, **Resynchronizing** or **Recovery stopped**. Game controls are disabled until fresh authorized state is synchronized and while an action is pending. During an outage the board may show its last received state, but cannot be used to submit actions. Automatic retries slow down to at most one attempt every ten seconds after repeated failures; request timeouts may make attempts longer. Choose **Retry connection** to retry immediately. Action errors remain visible until another action is attempted, and uncertain actions are not automatically submitted again.

After a reload, open Play and choose **Resume engine game** for a game belonging to the signed-in account. A restored engine connection must rejoin its tracked games and receive fresh state before it can serve updates. Resynchronization replaces stale state and prompts rather than replaying old choices; the displayed log may therefore contain only the current snapshot and subsequent events. The current native client includes a connection synchronization id with each response so an older connection's response cannot be accepted after reconnect.

If the engine reports that the session was signed in elsewhere, automatic recovery stops rather than taking over the other session. Known interrupted games also stop recovery and clear the old private view. **Return to Play setup** stops this view's polling but does not concede or terminate an active game; it can still be resumed while the server retains it.

Manual table and Engine AI polling pauses while this browser tab or app is hidden. Returning refreshes the table or resynchronizes engine state. Successful engine reads wait at least 600 milliseconds before the next automatic read, even when events change the displayed state; manual tables wait 1.2 seconds. Requests and backoff can make these intervals longer.

Active engine sessions and restore tokens are memory-only. After an application server restart, games tracked since version 0.61.0 appear as **Interrupted engine game** notices for their own account, not as restored games or wins/losses. Notices survive sign-out; **Dismiss interruption notice** removes that notice only. No restore token or private game state is persisted for this feature. Engine-process restart recovery and production deployment remain unverified.

Expand a player's Graveyard or Exile to inspect cards when the engine provides that zone. A card has a Choose button only when the current engine prompt offers it. Engine target prompts can name cards in those zones. Cards with a hidden face-down identity are labeled **Face-down card**. Other engine-provided exile areas are not yet displayed here.

Player boards show mana pools and player counters, such as poison or energy, when the engine provides them. Invalid totals are shown as unavailable rather than guessed. The engine determines changes to these totals.

Manual play is a tabletop helper, not a rules engine. Players resolve spells, priority, combat, triggers and other Magic rules themselves. Playing cards never changes the saved deck or collection.

In manual solo and multiplayer games, use the **Drag** area on your own cards to drag them between zones, or use each card's **Move to** selector, including on touch devices. The selector offers the top or bottom of the library; the Library drop target places cards on the bottom. Open library search to move cards out of your library or put a selected card already there on its top or bottom. Changing zones clears counters, and leaving the battlefield clears attachments. During a solo mulligan, choose the required cards to put on the bottom before moving other cards from hand.

On your battlefield cards, choose +1/+1, -1/-1, loyalty, charge or custom counters and add or remove them. Multiplayer boards show counters to players and spectators, including on face-down cards without revealing their identities. Counter totals can range from 0 to 999.

Use **Untap all** in manual solo or multiplayer to untap only your battlefield without advancing the turn. Counters, attachments and face-down status are unchanged. Use **Remove token** on your tokens and copies in any manual zone, including library search, to remove them from the game; attachments pointing to the removed token are cleared, even on another player's battlefield. Ordinary deck cards cannot be removed this way. Token removal is immediate and has no undo. These actions do not update the saved deck or collection.

Players can add or remove their own energy counters, from 0 to 999. Multiplayer energy totals are visible to players and spectators and persist when a player reloads. Existing active tables start at zero; players must adjust totals themselves.

## Manual solo

Choose a saved deck and select **Manual solo**. **New manual game** shuffles the main deck and draws seven. **Mulligan** draws a new hand and asks you to put one card per mulligan on the bottom. Cards from the saved deck, including original custom cards, can be moved through the manual zones. Use the zone buttons to play or move cards, copy battlefield cards, track totals and counters, and add tokens. The game is local to the current browser session and is lost when the page is refreshed or closed.

## Multiplayer Commander

Choose a saved deck that has at least one card in its Commander zone. Select **Multiplayer table**, then create a two- or four-player table. Share the invitation code with the players you want to invite. The host can select it manually or use **Copy invite code**; if clipboard access is unavailable, select the code to copy it instead. A signed-in player needs a Commander deck to join. The host can start when every seat is filled.

At a new table, choose **Mulligan** to shuffle your hand into your library and draw up to seven cards. The first multiplayer Commander mulligan is free. After each later mulligan, choose one card to put on the library bottom for each mulligan after the first; once the required cards are chosen, the hand is kept. You can mulligan again instead of choosing those cards, up to eight times. **Keep hand** accepts a hand with no cards pending. Other game actions close your own mulligan option, and ending the first turn closes it for everyone; dice and coin flips do not. A turn cannot end while any player still has cards to put on the bottom. The choice is private and survives reconnecting. Existing games started before this feature do not have mulligan controls.

Each player sees their own hand, public battlefield and graveyard zones, and the number of cards in each player's hand and library. Opponents' hand and library contents are not returned by the server. Players can privately search their own library by name and move a selected card to hand; results are sorted rather than showing draw order. Shuffle separately after searching when appropriate. Players can play cards directly from hand face down, turn battlefield cards face down, and reveal their own cards. Opponents and spectators receive no card identity or artwork for a face-down card; the owner can still see its name. Players can also draw and shuffle their libraries, move cards, tap cards, track life, poison, counters, commander damage and tokens, change turns, and concede.

The shared player boards show command-zone and battlefield card pictures when available, with names for cards without pictures, tapped status, counters and attachments. Face-down cards have no picture or identity in this overview; the owner's private controls still identify their own cards. Expand **Graveyard** or **Exile** on a board to browse its public cards. These public cards are read-only; use your own zone controls to move your cards.

Use **Player boards** to switch between **All players** and one seat, including on a phone. This changes only your view, not the game or other players' screens. The selection stays while updates arrive, but resets when you reopen Play or switch tables. Spectators have the same public browsing and focus controls, without access to hands or libraries.

Use **Filter public cards** to search names in the displayed command zones, battlefields, graveyards and exile. Matching ignores capitalization and surrounding spaces, shows matched counts alongside total zone counts, and does not change any cards. Face-down cards match only **Face down** in this overview, including for their owner. Hands, libraries and your separate action controls are not filtered. **Clear public filter** restores all public cards. The filter stays during table updates and resets when you reopen Play or switch tables.

Add or remove commander damage attributed to your seat on an opponent's board to correct the tracked total. The table does not calculate commander damage or losses automatically.

Use **Roll d6**, **Roll d20**, or **Flip coin** for a server-generated result. Players and spectators see the latest numbered result and the seat that generated it; a new roll replaces the previous result. The number distinguishes repeated identical outcomes. Spectators cannot roll.

The server stores active table state so a seated player can reload the page or reconnect with the same account. A signed-in spectator with the invitation code can watch public table state, but cannot see any hand or library contents or change the game. The Play workspace lists the most recently created waiting or active table. Disk-backed tests verify active manual state and hidden-zone isolation after an application and database restart; recovery on the production host still needs operational verification. A player who leaves an active table concedes.

When a player loses under the rules the group is using, they can select **Report loss**. This removes that player from the game without marking it as a concession; only the player can report their own loss. The table skips players who have lost or conceded and closes when one player remains. Players and spectators see the reported results. Losses are not detected automatically.

Select **Show manual game history** to see your finished or closed manual games, 50 at a time. A game closed before only one player remains is marked as closed before a result. Results reflect player reports, not enforced rules. You can view the snapshot of your own deck captured when you created or joined the table while you still have access to that deck. Other players' snapshots and spectators' history are not available. Hide and reopen history to refresh it.

History also summarizes your selected deck across all your closed manual games. Completed games count the times you remained, reported a loss or conceded; tables closed before a result are counted separately. These counts reflect player reports, not verified wins, and exclude engine games. Choose a different saved deck to see its results.

## Limits

- Manual games do not enforce Magic rules. They do not resolve spells, targets, combat, priority or Commander-specific rules.
- Manual attachments connect battlefield cards, not players or other zones; players resolve attachment rules themselves. Attachments are cleared when either card leaves the battlefield.
- Copy creates a token from one of your battlefield cards. It preserves face-down status but starts untapped and without counters or attachments. Players resolve copy rules themselves; copying opponents' cards is not available.
- Manual game history records table creation, game start and table closure times in UTC when available. Duration is elapsed time between game start and table closure, including any breaks. Missing or inconsistent timing data does not produce a duration; older timestamps are not reconstructed. History does not include win-rate analytics or general undo.
- Engine AI is optional and is unavailable unless an administrator separately configures the Playmat service. The workspace supports only the engine prompts it currently displays, including hand, battlefield, player graveyard or exile choices, offered abilities, available attackers and blockers, target, pile and list choices, amount distributions, passing priority and concession. List choices support search, optional cancellation and special choices with an item selected; responses longer than 1000 characters and special choices without an item are unavailable. Single numeric prompts honor engine bounds within the workspace limit of -10000 to 10000 and can be cancelled. Amount distributions allow up to 500 entries and a response of up to 1000 characters; cancellation is available only when the engine offers it. Selection prompts can offer passing even when other choices are unavailable. Graveyard and exile choices, combat, target, pile, list and amount distribution interactions have mocked browser coverage but have not yet been verified in a complete real game. An isolated CI test completed an all-land engine game through the native workspace without the player conceding. This narrow test does not verify combat, targeting or all gameplay prompts.
- The private Compose profile, unpublished engine port and trusted-header boundary passed the Play engine integration workflow. An isolated server-route test restored a real game after a connection drop and ended it by concession; engine outage recovery and production deployment remain unverified. Do not publish the engine port or configure an untrusted engine endpoint.
- Engine AI and Android-specific table behavior have not been independently validated against a production deployment.
