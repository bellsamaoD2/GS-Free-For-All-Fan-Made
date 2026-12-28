# GS-Free-For-All-Fan-Made

GS-FFA (Grand Summoners - Free For All Community Workshop)

An open-source, 100% offline battle simulator and team-building sandbox created by fans, for the Grand Summoners community.

Why GS-FFA Exists

Testing end-game team compositions, Arts generation rotations, equip synergies, and AI auto-battle settings in Grand Summoners often requires significant in-game stamina, specific unit ownership, and trial-and-error across limited-time or high-difficulty quests.
GS-FFA was built to solve this by providing a dedicated, zero-cost workshop environment where players can:
• Experiment Freely: Access all non-crossover original Grand Summoners units and equips fully unlocked (Ascended / Dream Awakened, MLB, Full Tasmon, and Crest slots) to test theoretical setups without resource barriers.
• Simulate Authentic Combat: Practice rotations and measure real DPS, break efficiency, and Arts Gen stacking rules against customizable Training Dummies and trending end-game encounters (such as Nova Crest Palaces and Giant Bosses).
• Play Anywhere, Completely Offline: Packaged natively for Windows, Linux, and Android so players can theorycraft and run simulations anytime without an internet connection.

Key Features

• Complete Non-Collab Roster: Includes original Grand Summoners units and equipment while strictly excluding third-party crossover/collaboration content.
• Accurate Combat & Stacking Engine: Implements per-hit damage multipliers, DEF mitigation formulas, elemental advantage, critical/break modifiers, and official Arts Gen Type stacking groups (Types A, B, C, E, EX, etc.).
• Authentic 60fps Battle HUD & Auto-AI: Features a responsive 9:16 portrait-first interface modeled after the official game—complete with swipe-to-activate Arts/True Arts/Super Arts, equip cooldown rings, customizable Auto-Battle AI conditions, and post-battle DPS breakdowns.
• Cross-Platform Offline Builds: Built with React, TypeScript, PixiJS, Howler.js, and Tauri v2 to deliver lightweight standalone installers (.exe, .AppImage, .apk).

Getting Started (Development)


Prerequisites

• Node.js (v20+)
• Rust (required for Tauri v2 desktop/mobile builds)
• Android SDK & NDK (if compiling .apk for Android)

Setup & Local Run

1. Install dependencies:
npm install
2. Fetch and bundle offline non-collab game data & CC0 audio:
node scripts/setup-offline-assets.mjs
3. Start the local development server:
npm run dev

Acknowledgments & Legal Disclaimer

• Non-Profit Community Project: GS-FFA is a strictly non-commercial, ad-free, open-source fan project created solely for educational, theorycrafting, and community entertainment purposes.
• Official Publishers & Developers: All original Grand Summoners character names, artwork, game mechanics, and intellectual property belong to Good Smile Company, Inc., NextNinja Co., Ltd., and AIDIS Inc. We extend our sincere gratitude to the official teams for creating and maintaining the game we love.
• Community Data & Tools: Special thanks to GS Companion (gscompanion.com) and the Grand Summoners player community for documenting unit statistics, damage formulas, and boss mechanics.
• Audio Assets: Royalty-free CC0 sound effects provided by Kenney.nl (kenney.nl).

License

This project's source code is licensed under the MIT License. See the LICENSE file for details.
