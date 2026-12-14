# Android app

The ManaWorks Vault app for Android phones works with your ManaWorks Vault server. It has everything the phone layout has, plus scanning with the phone's own text recognition, use without a connection to the server, and notifications for new offers in your Inbox.

## Installing

1. On the phone, open the releases page of the ManaWorks Vault repository (github.com/Shwhat/mana-vault/releases) and download `mana-vault-<version>.apk` from the newest release.
2. Open the downloaded file. Android asks once to allow installing apps from the browser or file manager; allow it, then choose **Install**.
3. Open **ManaWorks Vault** from the app list.

The app needs Android 8.0 or newer. Updates install over the old app and keep its sign-in and its copy of your library.

## First run

1. Enter the **Server address**, the address you use for ManaWorks Vault in a browser (for example https://vault.example.com), and choose **Continue**. The app checks that a ManaWorks Vault server answers there and shows its address and version.
2. Choose **Sign in** with an existing account, or **Create account** when the server allows new accounts.
3. The app downloads your collections, decks and the card list. The card list is several megabytes, so the first sync takes longer than later ones.

**Change server** goes back to the address step.

The app connects over https only. An http:// address shows "The app connects over https only. Enter the https address of the server." The phone's own address (localhost or 127.0.0.1), used for testing, is the one exception.

## Signing in on a phone

The phone signs in once. The server gives it its own device sign-in, which the phone keeps in encrypted app storage; the password is not stored. The device sign-in has no expiry. It ends when:

- you choose **Sign out** on the phone (Menu, Account),
- you remove the phone in **Devices...**,
- you change your password on another device (every phone except the one making the change is signed out).

A phone that is signed out shows the first-run screen again.

### Devices

**Devices...** (Menu, Account on the phone, or the account menu on the desktop) lists every phone signed in to your account, with the time it last reached the server. **This phone** marks the phone you are using. **Remove** signs that phone out at its next connection; removing this phone signs it out at once.

## Using the app

The Physical Library tab is also available on Android. Its reads and edits require a server connection and completed inventory sync; private classifications, customized taxonomy and locations are not cached for offline access. Sealed inventory also requires a connection and completed inventory sync. Other existing offline collection and deck features remain available.

The app always uses the phone layout described in [Screen layout](/about/screen-layout): the Home, Search, Collection, Library, Decks, Trade and Scan tabs, the Menu at the top right, card pages, sheets and large touch targets. A long press on a card opens its menu.

| Phone feature | What it does |
|---|---|
| Back button | Closes the open window, then the open sheet, menu, printing picker or scanner settings, then the card page, then leaves the scanner or the About guide, then returns to Home. On Home it puts the app in the background |
| Exports and backups | Open the Android share sheet, to save the file to the phone or send it to another app |
| Imports and restores | Use the Android file picker |
| Trades | Work online only: trades are saved on the server |
| Card images | Load from the server (its saved pictures, or Scryfall's through it) and are kept by the phone as they are viewed |
| Opening a collection or deck | In a switcher one tap opens it. In the Collection and Decks screens one tap in a list opens it; in the Search screen and elsewhere one tap picks it as where new cards go and a double tap opens it |
| Suggestions | Card names come from the card list on the phone and the other lists from the copy kept the first time suggestions are used online, so they also work without a connection |
| Symbols window | Opens as a sheet at the bottom of the screen in the card maker |
| Purchases | A Purchases button on Home and Purchases view in the Menu. Without a connection the history and summary show from the last copy; changes need a connection |

## Without a connection

The phone keeps a copy of your library: every collection and deck you own or share, with their cards, set completion, the Inbox, the trade list and your preferences, plus the card list (every printing's name, set, collector number, type, mana cost, rules text, power and toughness, rarity, colors, finishes and image address) and every card's rulings.

The app goes **Offline** only when the server cannot be reached: when a request fails, a quick check of the server follows, and only when that also fails does the app go offline. A slow answer or another error keeps it online. While offline, the visible app checks again every 10 seconds, and whenever it is used.

| Works offline | Needs a connection |
|---|---|
| Browsing and filtering collections and decks | Importing, backups and restores |
| Card search with the full search syntax (such as `o:`, `t:`, `c:`, `id:`, `f:`, `usd>`, `is:` and `a:`), the filters and Owned on this phone | Searches by art tags and Oracle tags (`art:`, `otag:`) |
| Card details and card pages, with rules text and rulings | Prices of cards not opened before |
| Adding, removing, editing and moving copies | Deleting collections and decks |
| Adding and changing deck cards | Collection settings other than the name and description |
| Renaming collections and decks, creating collections and decks (New collection... and New deck... in Add to, and the Import window's new collection) | Sending, accepting and declining offers |
| Scanning cards and adding the scanned list | Updating the card database |
| Undo and redo | Devices, Change password and statistics not opened before |
| Reading, searching, changing, making, moving, pinning and deleting notes pages, adding pictures to them, and pasting web pages (pictures are copied once online) | Notes templates, page history, importing and exporting notes, and New page from web address... |

A command that needs a connection while offline shows "You are offline. This needs a connection to the server."

Saves of one notes page made offline are sent as one change. When the page was saved on the server meanwhile, the app asks which text to keep when it sends the change (Keep mine, Keep theirs, Keep both); see [Notes and the Wiki](/about/notes-and-the-wiki).

The card list on the phone also carries each card's MTGJSON details and store prices (0.21.0), so `is:reprint`, `is:starter`, `can:`, `store:` and `buylist` work without a connection; `in:`, price history, Open virtual packs... and Found in need the server. New collection... and Change collection... made without a connection wait with the other changes and are sent when it comes back. Tabs keep their place as on the desktop, also after the app comes back from the background.

### Sync

The top bar always shows the sync button:

| Shows | Meaning |
|---|---|
| Synced and the time since the last sync (now, 5m, 2h) | Everything is sent and current |
| Waiting, with the number of waiting changes | Changes are waiting to be sent |
| Offline, with the number of waiting changes | The server cannot be reached |
| Syncing | Changes are being sent and the copy updated |

Tapping it syncs now and downloads a fresh copy of everything. When the last sync stopped for a reason other than the connection, the button's text is amber and pointing at it shows the reason; the next sync tries again.

Every change made offline waits on the phone in order. Changes are sent:

- when the connection returns,
- when the app opens,
- every minute while the app is visible,
- in the background, as soon as the phone is online again, even when the app is closed (Android runs it when a connection is available),
- when you tap the sync button in the top bar, or choose **Sync now** (Menu, Account).

After sending, the phone downloads the lists of collections and decks, then only the collections and decks that changed on the server since the last sync, a newer card list when the server's card database was updated or a custom card changed, and newer rulings.

WebView polling and live streams pause when the app is in the background, then refresh when it becomes visible. Foreground sync timers and listeners are removed on sign-out. Android's native queued-change worker and optional 15-minute Inbox notifications still run independently in the background. Phone notification preferences are written only when their values change.

How the server applies offline changes:

| Change | Rule |
|---|---|
| Setting a copy count (quantity, remove) | Applied as a difference: the server adds the change you made to its current count. If you set 3 copies to 5 while someone else raised them to 4, the result is 6 |
| Adding copies, moving copies, deck cards added, collections and decks created | Applied as sent. Copies linked to a deck card are linked only while they are still free |
| A change to a collection or deck that was deleted, or that you no longer share | Not applied |
| A change sent twice (for example after a dropped connection) | Applied once |

When the server does not apply a change, the window **Changes not applied** lists each one with the server's reason, and the phone shows the server's version.

**Sign out** removes the copy and any changes still waiting, so sync first.

## Scanning in the app

The scanner works as described in [Scanning cards](/about/scanning-cards), with these differences:

- The phone's own text recognition reads the card, instead of the recognition files the browser loads. It reads English text and needs no download.
- Without a connection, cards are matched against the card list on the phone with the same rules as the server: set code and collector number first, then the card name.
- The camera asks for permission the first time the scanner opens.
- **Torch** uses the camera's own light when it can switch it; otherwise the app switches the phone's light directly. When the phone has no light, the scanner says "This camera has no light", and when the light cannot be switched while the camera is in use, "The light could not be turned on while the camera is in use".

## Notifications

**Notifications...** (Menu, Account) has two settings, kept on the phone:

| Setting | Default | Meaning |
|---|---|---|
| Notify me about new offers in the Inbox | Off | The phone checks the server for new offers in the background |
| Check only on Wi-Fi | Off | The check waits for a Wi-Fi or other unmetered connection |

The check runs about every 15 minutes; Android decides the exact time and may wait longer to save battery. Each new offer shows a notification: "<name> sent you a collection" or "a deck", with the item's name and how it was sent. Tapping it opens ManaWorks Vault with the Inbox.

Android asks for notification permission the first time the setting is turned on. If permission is refused, the message "Notifications are not allowed for ManaWorks Vault in the Android settings." appears and the setting stays off.

## Sharing files into the app

ManaWorks Vault is offered in Android's share menu for lists, CSV files, pictures and PDFs.

| Shared | What happens |
|---|---|
| A CSV or text file, or shared text | The Import window opens with the file, to choose a collection or deck and import it |
| A picture or PDF | The window **Shared file** asks "What do you want to do with file?"; **Read receipt...** reads it as a purchase receipt (see [Purchases](/about/purchases)) |

## Updates

Once a day, when the app opens, it asks your ManaWorks Vault server which version it runs. When the server is newer, the window **Update available** shows both versions and **Download the app for** the server's version. The download comes from your server, which fetches the app for its version from the GitHub release once and keeps it. **Check for updates...** (Menu, Account) checks at once, and says "This phone has the app for the server's version" or "The server could not be reached".

The app's version always matches the server version it was released with. An app and a server of different versions work together as long as both are 0.5.0 or newer.

## Live updates and openings

- While the app is open it hears about changes made on the web page or another phone at once, and loads them.
- When an opening is started on another device while the app is open, the app asks "Start scanning the cards into it?" with **Start scanning**.
- With Inbox notifications on, the background check (about every 15 minutes) also shows **Opening started** with a **Start scanning** button for an opening started elsewhere. Tapping it opens the scanner on the opening. Each opening is offered once.
- In the Search screen a tap on a collection or deck picks it as where cards go, and a double tap opens it. In the Collection and Decks screens one tap opens it.
