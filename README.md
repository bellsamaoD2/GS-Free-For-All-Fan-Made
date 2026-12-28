<div align="center">

# ⚔️ GS-FFA (Grand Summoners - Free For All)

**An open-source, 100% offline battle simulator & team-building workshop created by fans, for the Grand Summoners community.**

[![License: MIT](https://shields.io)](LICENSE)
[![Platform](https://shields.io)](#)
[![Offline Ready](https://shields.io)](#)
[![Non-Profit](https://shields.io)](#)

</div>

---

## 🎯 Why GS-FFA Exists

Testing end-game team compositions, Arts generation rotations, equip synergies, and AI auto-battle settings in *Grand Summoners* often requires significant in-game stamina, specific unit ownership, and trial-and-error across high-difficulty quests.

**GS-FFA** solves this by providing a dedicated, zero-cost offline sandbox where players can:

* **Experiment Freely:** Access all non-crossover original *Grand Summoners* units and equips fully unlocked (Ascended / Dream Awoken, MLB, Full Tasmon, and Crest slots) without resource barriers.
* **Simulate Authentic Combat:** Practice rotations and measure real DPS, break efficiency, and Arts Gen stacking rules against customizable Training Dummies and trending end-game encounters (*Nova Crest Palaces*, *Giant Bosses*, *Summoners' Road*).
* **Play Anywhere, Completely Offline:** Packaged natively for **Windows**, **Linux**, and **Android** so players can theorycraft and test setups anytime without an internet connection.

---

## ✨ Key Features

| Feature | Description |
| :--- | :--- |
| **Complete Non-Collab Roster** | Includes original *Grand Summoners* units and equipment while strictly excluding third-party crossover content. |
| **Accurate Combat Engine** | Implements per-hit damage multipliers, DEF mitigation formulas, elemental advantage, critical/break modifiers, and official Arts Gen Type stacking groups (Types A, B, C, E, EX, etc.). |
| **Authentic 60fps Battle HUD** | Responsive 9:16 portrait-first interface modeled after the official game—complete with swipe-to-activate Arts/True Arts/Super Arts, equip cooldown rings, and post-battle DPS breakdowns. |
| **Customizable Auto-AI** | Configure unit-by-unit and equip-by-equip trigger conditions to replicate and optimize real auto-farming rotations. |
| **Cross-Platform Offline Builds** | Built with React, TypeScript, PixiJS, Howler.js, and Tauri v2 to deliver lightweight standalone installers (`.exe`, `.AppImage`, `.apk`). |

---

## 🚀 Getting Started (Development)

### Prerequisites
* **Node.js** (v20+)
* **Rust** (required for Tauri v2 desktop/mobile builds)
* **Android SDK & NDK** (if compiling `.apk` for Android)

### Setup & Local Run

```bash
# 1. Install dependencies
npm install

# 2. Fetch and bundle offline non-collab game data & CC0 audio
node scripts/setup-offline-assets.mjs

# 3. Start the local development server
npm run dev
```

---

## 🙏 Acknowledgments & Legal Disclaimer

* **Non-Profit Community Project:** **GS-FFA** is a strictly non-commercial, ad-free, open-source fan project created solely for educational, theorycrafting, and community entertainment purposes.
* **Official Publishers & Developers:** All original *Grand Summoners* character names, artwork, game mechanics, and intellectual property belong to **Good Smile Company, Inc.**, **NextNinja Co., Ltd.**, and **AIDIS Inc.** We extend our sincere gratitude to the official teams for creating and maintaining the game we love.
* **Community Data & Tools:** Special thanks to [GS Companion](https://gscompanion.com) and the *Grand Summoners* player community for documenting unit statistics, damage formulas, and boss mechanics.
* **Audio Assets:** Royalty-free CC0 sound effects provided by [Kenney.nl](https://kenney.nl).

---

## 📄 License

This project's source code is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
