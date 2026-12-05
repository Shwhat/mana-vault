# Settings and shortcuts

## Preferences

Preferences are saved for your account on the server and follow you to every browser and device. Theme, card layout, list groupings, sorts, Show every printing, scanner settings, the proxy sheet and saved workspaces also change at once on the other pages and devices open for your account; where each device is working (the open collection or deck and where new cards go) stays its own until it is reloaded. The scanned list is kept on each device (see [Scanning cards](/about/scanning-cards)).

Choosing an unchanged value does not write preferences. Quick changes are combined into one save, and writes are sent in order so an older request cannot overwrite a newer change. Main price source is saved once before reloading prices. A failed save is reported and retained for a later retry, not retried in a tight loop.

| Setting | Choices | Default | Where to change it |
|---|---|---|---|
| Theme | Light, Dark, System | Light | View menu, phone Menu |
| Library organization | Decimal, CCNC, Hybrid | Hybrid | Library settings |
| Track actual physical locations | On, Off | Off | Library settings; turning off retains allocations |
| Decimal taxonomy order and codes | Category/role display order and independently editable filing codes | Initial 50-node taxonomy | Library settings, Taxonomy collection; changes are saved per collection |
| Library sharing | On, Off | Off | Library settings; only the collection owner can change sharing |
| Main price source | TCGplayer, Card Kingdom, CardSphere, Scryfall | TCGplayer | Main price source... in the View menu (short name Price source) |
| Buylist prices in lists | On, Off | Off | View menu (short name Buylist) |
| Add as foil (the finish the printing chooser starts on) | On, Off | Off | FOIL in the status bar, F |
| Target zone | Main deck, Sideboard, Commander, Maybeboard | Main deck | Zone list beside Quick add on the deck's Add tab, the zone buttons, ZONE in the status bar, Z |
| Zone shown | All, Commander, Main, Sideboard, Maybe | All | The zone buttons above the deck's cards and in the Deck list panel, Z. A zone also becomes the target zone; All makes it Main deck |
| Sort | Best match, Name, Newest, Oldest, Price (high or low), Mana value, Rarity, Color, Set, Owned first | Best match | Sort beside each card search; card search, the deck's Add tab and the two trade searches each keep their own |
| Where new cards go | The collection or deck selected last | Your first collection | Clicking a collection or deck in its panel outside the Collection and Decks tabs, ADDING TO in the status bar, + Add in the collection view, C |
| Target collection | Any of your collections | Your first collection | Collections panel, collection switcher, ADDING TO in the status bar, + Add in the collection view, C |
| Open collection | Any of your collections, or All collections | Your first collection | Collection switcher, Collections panel |
| Search layout, desktop and phone | Grid, Binder, List | Grid | Options in card search, the deck's Add tab and the trade view; each device type remembers its own |
| Search card size | Small, Medium, Large | Medium | Options in card search (Grid layout) |
| Show every printing | On, Off | Off | Options in card search |
| Include wishlists | On, Off | Off | Options in All collections |
| All cards, not only for trade | On, Off | Off | The You give search of a trade |
| Switcher sort (collections, decks) | Recently opened, Name, Date created, Card count, Value (collections), Format and Commander (decks) | Recently opened | Sort in the switcher list |
| Recently opened | When each collection and deck was last opened | None | Opening a collection or deck |
| Collection sort | Name, Price, highest first, Price, lowest first, Quantity, Set and number | Name | Options in the collection view |
| Collection layout, desktop | Grid, Binder, List | Grid (List for accounts from before 0.7.0 that used it) | Options in the collection view, Grid layout, Binder layout, List layout, B |
| Collection layout, phone | Grid, Binder, List | Grid, or the layout chosen before 0.7.0 | Options in the collection view on a phone |
| Card size | Small, Medium, Large | Medium | Options in the collection view (Grid layout) |
| Deck view | List, Text, Stacks, Grid | List | The deck's Cards tab |
| Deck groups | Type, Mana value, Color, Rarity, Tag, None | Type | Group on the deck's Cards tab |
| Deck sort | Name, Mana value, Price | Name | Sort on the deck's Cards tab |
| Prices on pictures | On, Off | Off | View menu |
| Print list sort | Order added, Name, Set, Mana value, Rarity, Color, Price, Count | Order added | Sort on the Print tab |
| Print list layout and card size | List, Grid, Binder; Small, Medium, Large | List, Medium | Options on the Print tab |
| Printing chooser layout and card size | Grid, List, Binder; Small, Medium, Large | Grid, Medium | Options in the printing chooser |
| Add existing copies... layout and card size | List, Grid, Binder; Small, Medium, Large | List, Medium | Options in Add existing copies... |
| Card layout | Where the count, printings, finish, status marks, price and buttons sit; one layout for all sections or one per section | Pips in one row under the picture with the price at its right, buttons at the bottom, same layout everywhere | View, Card layout... |
| Panel layout | Any arrangement | Deck building workspace | Drag panels, View menu |
| Workspace | Built-in or saved | Deck building | Account menu, Manage workspaces... |
| Saved workspaces | Any number | None | Save workspace..., Manage workspaces... |
| Last open deck | Any deck | None | Open a deck |
| Proxies tab | Print, Card maker | Print | The tabs of the Proxies view |
| Proxy sheet | Paper, margins, card size, scale, gap, bleed, cutting guides, background | Letter, 6 mm, standard, 100%, 0 mm, 0 mm, cut lines, white | Sheet settings on the Print tab, Reset sheet |
| Quick mode | On, Off | Off | Scanner settings |
| Play sounds | On, Off | On | Scanner settings |
| Vibrate | On, Off | On | Scanner settings |
| Mark as proxy | On, Off | Off | Scanner settings |
| Camera | Back camera, Front camera | Back camera | Scanner settings |
| Scanner set filter | Any number of sets | None | Scanner settings |
| Ignore promos | On, Off | Off | Scanner settings |
| Prefer foil if possible | On, Off | Off | Scanner settings, Normal or Foil on the scanner strip |
| Condition and language of new scans | Any condition and language | NM, EN | The scanner strip |
| Display total value | On, Off | Off | Scanner settings |
| Display copies in collection | On, Off | Off | Scanner settings |
| Collection for a deck | Any of your collections | A new collection named after the deck | Copies go into, when adding scanned cards to a deck |
| Notify me about new offers in the Inbox (Android app, kept on the phone) | On, Off | Off | Notifications... |
| Check only on Wi-Fi (Android app, kept on the phone) | On, Off | Off | Notifications... |

System follows the device's light or dark setting and changes with it. A new version of ManaWorks Vault keeps all preferences are kept.

## Undo and redo

- Undo (Ctrl+Z) reverses the last collection or deck edit: adding a card (and the wishlist wants it lowered), changing a count, removing an entry or deck card (one or many at once), moving cards between collections, Copy details, marking or unmarking for trade, adding to the wishlist, moving a deck card between zones, linking copies to a deck card, and adding a scanned list (one step for the whole list, including the deck links), tags on deck cards, Edit as text, and completing a trade. Redo (Ctrl+Y or Ctrl+Shift+Z) repeats it.
- Notes: making a page, moving it, deleting it (with its child pages or not), importing markdown and deleting a template can be undone. Typing in a page has its own Undo and Redo in the page's toolbar (Ctrl+Z and Ctrl+Y while typing in the page), and each page keeps its versions in History...
- Up to 150 edits are kept. The history lasts until the page is reloaded.
- Imports, backup restores, creating, changing or deleting collections and decks, sending and accepting, card database updates, preference changes, changes to a trade's lines, and accepting a trade from another account cannot be undone. A backup restore, or deleting or leaving a collection or deck, clears the history.
- An undo sets the counts back to what they were before the edit. If someone else changed the same card in the meantime, their change to that card is replaced.
- The Undo and Redo items name the edit they affect. A message confirms each one, such as "Undone: Add Sol Ring".

## Keyboard shortcuts

Shortcuts work when no text box, menu or window has focus, except the Ctrl shortcuts, which work anywhere outside a text box. **Keyboard shortcuts** in the Help menu shows this list.

### Search

| Key | Action |
|---|---|
| / | Find card (jump to the search box) |
| 1 | Card search view |
| 2 | Collection view |
| 3 | Deck view |
| 4 | Trade view |
| 5 | Proxies view |
| 6 | Purchases view |
| 7 | Wiki view |
| Up, Down | Select the previous or next row (Down also leaves the search box) |

### Adding cards

| Key | Action |
|---|---|
| Enter | Add the selected card to the collection or deck selected last |
| Shift+Enter | Add the selected card to the open deck |
| F | Switch Add as foil on or off |
| Z | Cycle zone (All, Commander, Main, Sideboard, Maybe: the zone shown and the target zone) |
| C | Cycle target collection |
| W | Add to wishlist |

### Collections

| Key | Action |
|---|---|
| Ctrl+A | Select all cards (the cards the filter box shows) |
| Ctrl+click, Shift+click | Pick more cards, or a range of cards |
| Delete | Remove selected... |
| E | Copy details... |
| B | Binder layout (switch between binder and grid) |
| Page Up, Page Down | Show the previous or next binder page |

### Editing

| Key | Action |
|---|---|
| Ctrl+Z | Undo |
| Ctrl+Y | Redo |
| Ctrl+Shift+Z | Redo |

### Decks

| Key | Action |
|---|---|
| Ctrl+O | Open deck... |
| Q | Go to Quick add in the open deck |

### Notes pages

These work while typing in a notes page; see [Notes and the Wiki](/about/notes-and-the-wiki).

| Key | Action |
|---|---|
| Ctrl+B, Ctrl+I | Bold, italic |
| Ctrl+K | Link |
| Ctrl+Z, Ctrl+Y | Undo and redo typing in the page |
| `[[` | Page link |
| `# `, `- `, `1. `, `[ ] `, `> ` at the start of a line | Heading, bullet list, numbered list, checklist, quote |

In the collection and deck switchers, type to find, Up and Down move, Enter opens and Esc closes the list. A click on a collection or deck opens it. In the Collections and Decks panels Enter opens and Space picks it as where new cards go.

### General

| Key | Action |
|---|---|
| Esc | Close the window, menu, sheet, scanner or About guide, or clear the selection and the picked rows |
| Enter | Confirm the open window |

On a Mac, Cmd works in place of Ctrl.
