# Eurofront 1914 — Product & Engineering Roadmap

**Eurofront 1914** is a fast-paced, zero-dependency, offline-capable WWI real-time grand strategy game built with vanilla HTML5 Canvas, CSS, and modular JavaScript.

### Core Design Principles
- **Zero-Backend & Offline-First PWA:** Every asset, icon, sound, and map renders locally with instant cache-first startup on desktop and mobile.
- **Tactical Depth without Spreadsheet Bloat:** Every new system (doctrines, peace treaties, historical events) must fit cleanly into a single glanceable UI view and preserve brisk real-time pacing.
- **Modular Scenarios:** The classic `Europe 1914` map retains fast early expansion against passive Neutral (`NE`) provinces, while new playable nations and late-war setups live in dedicated Theater scenarios.

---

## v12.1 — Offline PWA & Engine Stability Release *(Shipped)*

### Offline Web App (PWA)
- **Installable Standalone App:** Added `manifest.webmanifest`, vector + high-DPI PNG icons (`192×192`, `512×512`, maskable, and Apple Touch icon), and standalone mobile viewport metadata.
- **Cache-First Service Worker (`sw.js`):** Precaches the entire game for instant offline play at `eurofront1914.pernazza.com` and requests persistent browser storage for campaign saves.
- **Battle-Safe Update Lifecycle:** Background updates wait without interrupting active campaigns, surfacing a non-intrusive **"Update & Reload"** button in the `☰ Menu` (which autosaves before activating) alongside an **"Install App"** button.

### Gameplay Rules & Bug Fixes
- **Railgun Sea Transport Rule:** Railguns may now embark and disembark by sea *only* at coastal provinces equipped with **both a Railway (Infra Lv 2) and a Naval Port (Port Lv 1+)**, enabling island powers to deploy heavy siege guns overseas while preventing beach-stranding on rail-less coasts.
- **Mid-Ocean Embarkation Fix:** Redirecting or reversing an army already at sea (or currently boarding at the shore) now preserves geometric shoreline state via `EF.syncArmyEmbark` instead of snapping fleets back to the coast or resetting embarkation timers.
- **Airplane `airHop` Save/Load Persistence:** Active air-rebasing flights and queued synchronized air orders now serialize and restore `airHop` cleanly across saves.
- **Sea-Zone International Waters Normalization:** Empty sea zones automatically revert to `SEA` ownership, co-located non-hostile fleets promote cleanly when a previous holder departs, and war outbreaks in shared waters reliably trigger naval battles or safe relocation.
- **Coalition Casualty Attribution:** Multi-nation attacks and allied garrison defenses now attribute unit losses and national casualty statistics to the exact nation whose troops fell.
- **Diplomacy & Map-Mode Reactivity:** Fixed Diplomacy map-mode render caching on treaty/embargo changes, routed **Call to Arms** through `EF.war` (enacting embargoes, war news dispatches, and alliance cascades), and added immediate UI refreshes across all diplomatic actions.
- **Menu Pause & Modal Fixes:** Closing `☰ Menu` via `Escape` or backdrop click now properly runs `gmClose()` and restores simulation speed; non-mutating `EF.mkDest(..., null)` prevents multi-army orders and waypoints from overwriting field targets (`@`).
- **Gazette & Multi-Map Save Validation:** Added the missing **Uprisings (`revolt`)** filter and HTML escaping to *The Daily European*, and updated save-slot checks to validate province counts against each save's own `mapId`.

---

## v13.0 — War Ministry: Doctrines, War Traditions & Historical Events *(Shipped)*

### 1. Minimalist Doctrine Research Tree (4 Tracks × 2 Tiers = 8 Techs)
- Accessible from a dedicated **Ministry** tab; **1 active research slot** at a time (costs Gold + matching strategic resource + research days, with a campaign-day cost discount of **−5% every 30 days elapsed**, up to **−40%**).
- **1914 Baseline Units (Available Day 1 via Buildings):** Infantry, Cavalry, Armored Car, Artillery, and Battleship.
- **Doctrine-Gated Units & Tactical Upgrades:**
  - **Trench & Assault**
    - *Tier I — Entrenchment:* Stationary garrisons and halted field armies build up to **+25% defense** over 2 days.
    - *Tier II — Stormtrooper Tactics:* Combined Infantry + Artillery attacks **ignore 1 Fortress level** and gain **+15% attack**.
  - **Mechanized Armor**
    - *Tier I — Mobile Armor:* Unlocks **Light Tank** and reduces mechanized Oil upkeep by **20%**.
    - *Tier II — Heavy Breakthrough:* Unlocks **Heavy Tank** and **Railgun** siege deployment.
  - **Air Corps**
    - *Tier I — Military Aviation & Patrols:* Unlocks **Airplane** and enables automatic fighter interception (**−50% incoming enemy air-strike damage** within range).
    - *Tier II — Strategic Bombing:* **+35 px** air strike/recon range; air raids gain a chance to damage enemy **Industry** or **Railways**.
  - **Admiralty & War Economy**
    - *Tier I — U-Boat Wolfpacks:* Unlocks **Submarine** and grants **+25% attack** against Battleships and unescorted sea convoys.
    - *Tier II — War Bonds & Rationing:* **+15% national resource output** and **−50% merchant embargo spread penalty**.

### 2. Objective-Unlocked Bonuses ("War Traditions" — 6 Milestone Badges)
Passive national bonuses unlocked automatically by achieving transparent battlefield and diplomatic goals (with live progress bars):
1. **Blooded Veterans** *(Inflict 25 enemy unit casualties)* → **+15% morale recovery** across all armies and garrisons.
2. **Siegebreakers** *(Capture 3 fortified provinces or 1 enemy Capital)* → **+20% attack vs. Fortresses** and **−20% Fortress build time**.
3. **Total Mobilization** *(Operate 6+ combined Industry and Railway levels)* → **+1 unit production queue slot** in every owned province.
4. **Naval Supremacy** *(Destroy 5 naval/convoy units or control 3 sea zones)* → **−35% troop embarkation time** and **+25% Naval Port income**.
5. **Belligerent Power** *(Fight 3+ nations simultaneously OR maintain 2 active Alliances)* → **+20% province stability recovery** and **+2 Gold/day prestige**.
6. **Master of Shadows** *(Complete 5 successful Spy missions or capture 2 enemy spies)* → **−33% spy daily upkeep** and **+15% counter-spy catch chance**.

### 3. Dynamic Historical Events (Lobby Toggle: `Dynamic` / `Off`)
- Context- and campaign-day-driven WWI dispatches and decision cards (*The Shell Crisis*, *Patriotic War Bonds Drive*, *Truce in No-Man's-Land*, *Unrestricted U-Boat & Convoy Crisis*, *Intercepted Secret Telegram*, *Desert Revolt*, *Revolutionary Unrest*, *Frontline Epidemic*) that auto-pause until chosen, keeping sandbox/FFA play completely optional via the pre-game lobby toggle.
- AI integration in `EF.ai` (`EF.aiResearch`) to prioritize Doctrine tracks matching each Great Power's geography and resource profile.

---

## v14.0 — Diplomacy 2.0: Warscore, Negotiated Peace & Smarter AI *(Shipped)*

### 1. Warscore & 10-Day Truce System
- Per-war **Warscore (−100% to +100%)** calculated from battle casualties inflicted, provinces occupied, blockades, and capital captures.
- Mandatory **10-day Truce cooldown** after any peace treaty, preventing instant war cycling and allowing frontlines to reorganize.

### 2. Streamlined 1-Screen Peace Treaty Modal
Replaces binary 1-click white peace with a fast, 3-clause negotiation card evaluated against Warscore and AI relation/exhaustion:
- **White Peace:** Status-quo ceasefire + 10-day Truce.
- **Territorial Concession:** Demand or offer **1–2 contested/border provinces** (with automatic garrison evacuation to nearest friendly territory).
- **War Reparations:** Lump-sum Gold transfer or 10-day daily Gold tribute.

### 3. Next-Generation Grand Strategy AI
- **Doctrine-Aware Combined Arms:** AI coordinates Artillery/Railgun preparatory bombardment before launching multi-province synchronized assaults.
- **Active Air & Submarine Warfare:** AI positions Submarines along hostile invasion sea lanes, builds Aerodrome networks on active fronts, and rebases Airplanes to counter enemy armor.
- **Warscore Diplomacy:** AI sues for conditional peace (offering border concessions or reparations) when losing badly rather than fighting every minor war to total annihilation.

---

## v15.0 — New Historical Theaters & Scenario Rosters *(Shipped)*

### Per-Map Nation Rosters
- Decouple `EF.NATIONS` and `EF.NS` from global constants into per-map definitions (`map.NATIONS`, `map.NS`), while **preserving all 15 non-Great-Power provinces on `Europe 1914` as passive `'NE'` Neutral expansion targets**.

### Priority New Scenarios
1. **`Europe 1917: Turning Tide`**
   - Entrenched late-war Western, Italian, and Eastern frontlines with pre-built Fortresses, Railways, Aerodromes, and mid-tier Doctrines unlocked.
   - New playable **United States Expeditionary Force** arriving across the Atlantic and **Revolutionary Russia** stability/exit dynamics.
2. **`Balkan Powder Keg (1912–1914)`**
   - High-detail regional theater of Southeastern Europe, the Adriatic, Aegean, and Anatolia.
   - Playable regional roster starring **Serbia, Bulgaria, Greece, Romania, the Ottoman Empire, Austria-Hungary, and Italy**.

---

## v16.0 — War-Room Immersion, Procedural Audio & Campaign Replay *(Shipped)*

### 1. Zero-File Procedural Web Audio Engine
- Synthesized **Web Audio API** soundscape requiring zero external `.mp3`/`.ogg` downloads (100% tiny offline PWA footprint):
  - Distant artillery booms, rifle/clash crackle, dreadnought horns, telegraph clicks on incoming diplomatic offers/gazette editions, and a master **Mute / Volume** control in `☰ Menu`.

### 2. Selectable Map & UI Themes
- **Theme Switcher in `☰ Menu`:**
  - *Dark Glass* (tactical night command)
  - *Daylight Command* (high-contrast slate)
  - *1914 Parchment War-Room* (sepia paper map, ink borders, and brass accents matching *The Daily European*)

### 3. End-of-Campaign Timeline Replay & Persistent Achievements
- **Animated Frontline Replay:** Day-by-day timelapse minimap on the Victory/Defeat screen showing borders, capital falls, and major battles from August 1914 to war's end.
- **Command Dossier Achievements:** Persistent `localStorage` medals across campaigns (e.g., *Victory before Christmas 1914*, *Balkan Lion*, *Silent Hunter*, *No Allies Needed*).

---

## v17.0 — Grand Campaign 4-Hour Pacing & Strategic AI Overhaul *(Shipped)*

### 1. Authentic 4-Hour Max-Speed WWI Campaign Pacing (`32×`)
- **4-Year Grand Strategy Clock:** Re-calibrated simulation speed (`EF.BASE = 0.006`: `7.8s/day` at `32×`, so a full 1,500–1,900 day WWI war spans **~3.5–4.2 hours at max speed**).
- **Harmonized Wartime Cadence:** Scaled army march speeds (`EF.SPD = 5.4`), combat rounds (`RND = 2.7`), artillery/air bombardment salvos (`EF.ACD = 7.0`), embarkation, construction, training, Doctrine research (`20–44` days, `−5%` discount every `120` days), 35-day Truces/Tributes, biweekly Gazette editions, and daily upkeep/income rates to match a true multi-year 1914–1918 war.
- **Europe 1917 Rebalance:** Added historically occupied Romania (`rmn: 'AH'`) and reinforced Central Powers Hindenburg & Eastern fortified lines so both coalitions contest late-war Europe evenly.

### 2. Strategic AI Overhaul
- **Tech & Industry Lv 2 Budgeting:** AI now reserves Gold (`EF.aiNextDoc`) for Doctrines and core `Industry Lv 2` upgrades instead of draining its treasury on endless early-game Infantry, raising AI doctrine completion from ~1.0 to **5–8 Doctrines** per campaign and unlocking Heavy Tanks, Railguns, Airplanes, Submarines, and Battleships.
- **Food & Oil Logistics Protection:** Added a 5-Food safety reserve guard for passive militia auto-spawn, balanced Oil province output (+25%) and Industry/Aerodrome Oil upkeep, and upgraded AI Stock Market logic to urgently purchase Food, Oil, and Doctrine-required resources.
- **Frontline Concentration & Decisive War Commitment:** AI continuously funnels interior reserves to active fronts (and allied fronts when lacking a direct border), builds Railways on `Ind Lv 2` hubs for Railgun deployment, launches up to 3 coordinated assaults per cycle, avoids FFA pact-locks, and fights decisive wars to completion rather than spamming premature White Peaces.

