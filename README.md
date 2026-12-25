# LOL RUSH! — Version 1.0 (Official Release)
**Gauresh Games** · *Play With Friends. Laugh. Fall. Repeat!*

A colorful, hilarious 3D cartoon party game built with **Three.js**, **TypeScript**, **React**, **Tailwind CSS**, and **Capacitor Android**, featuring 10 distinct mini-games, funny ragdoll knockback physics, Chaos Moments, Friendship Destroyer abilities, 5-round Tournaments with Mode Voting, Emote Wheel, Offline Daily Rewards, Achievements, Shop, Character Customization, smart AI opponents, IndexedDB save persistence, and a native **Android Offline LAN Hotspot Multiplayer Plugin**.

---

## Included Features (V1.0)
- **10 Distinct Playable 3D Game Modes**: Crazy Race, Bomb Tag, King of the Platform, Floor Is Lava, Last Man Standing, Slap Arena, Hide & Seek, Coin Rush, Survival Chaos, and Team Battle.
- **Chaos Moments System**: Low Gravity, Slippery Floor, Giant Ball, Sudden Wind, Speed Boost, Tiny Mode, Platform Shake, Random Bounce, Fog Moment, and Double Trouble.
- **Friendship Destroyer Abilities**: Mega Slap, Bump Wave (Shockwave), Turbo Dash, Decoy Step, and Banana Trip.
- **Composite 3D Cartoon Characters & Animations**: Articulated head/body/arms/hands/legs/shoes, blinking eyes, expressions, costumes, head & body accessories, smooth state transitions, ragdoll tumbling & spring recovery, and **10 Emotes** (Dance, Laugh, Wave, Air Slap, Facepalm, Cool Pose, Funny Jump, Drama Fall, Celebrate, Chicken Dance).
- **3D Party Lobby Plaza**: Run, jump, bounce on trampolines, view players, and trigger emotes!
- **5-Round Tournament + Game-Mode Voting**: 3 randomly selected modes after each round with AI votes and live tallying.
- **Progression & Offline Persistence (IndexedDB + backup)**: Editable validated name, XP/Levels, Coins, 7-day offline Daily Rewards, 9 Achievements, Cosmetics Shop (zero pay-to-win), Settings (Graphics Low/Med/High, 30/60 FPS cap, Audio sliders, Touch & Camera sensitivity, Button scale, Left/Right handed layout, Vibration, Language, Privacy, Credits, Reset).
- **Real Procedural Web Audio Synthesizer**: Menu, Lobby, and Match background music tracks plus jump, land, slap, bump, fall, explosion, coin, countdown, chaos siren, emote, victory, and defeat SFX.
- **Native Android Offline LAN Source (`LolRushLanPlugin.kt`)**: Zero internet dependency. UDP broadcast discovery (port `45454`), host-authoritative TCP JSON-Lines server (port `45455`), 6-character room code matching, room capacity up to 8 players, kick control, rate limiting, and Android Mobile Hotspot settings intent shortcut.

---

## Quick Start (Web Preview)
```bash
npm install
npm run dev
```
Build production bundle:
```bash
npm run build
```

---

## Android APK Build Instructions (Beginner Friendly)
This project includes the Capacitor configuration (`capacitor.config.ts`), `AndroidManifest.xml`, `MainActivity.java`, and `LolRushLanPlugin.kt`.

1. **Install Android Studio** (with Android SDK Platform 34+ and JDK 17).
2. **Install Capacitor CLI & Android platform**:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   ```
3. **Build the web game**:
   ```bash
   npm run build
   ```
4. **Sync with Android project**:
   ```bash
   npx cap add android   # only needed if generating fresh Gradle wrapper files
   npx cap sync android
   ```
   *(If `npx cap add android` creates a new `android/` folder, keep our provided `AndroidManifest.xml`, `MainActivity.java`, and `LolRushLanPlugin.kt` inside `android/app/src/main/`.)*
5. **Open in Android Studio**:
   ```bash
   npx cap open android
   ```
6. Wait for Gradle Sync to finish, then click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
7. Copy the generated `app-debug.apk` to your Android phones and install!

---

## Physical Android Verification Status
> **Important Transparency Note**: The following native Android features are implemented in `LolRushLanPlugin.kt` and `capacitor.config.ts`, and are **awaiting verification on physical Android devices** (cannot be executed inside a cloud web sandbox):
> - Mobile Hotspot hosting on Phone 1 + Wi-Fi join on Phones 2–8
> - UDP broadcast discovery across different OEM Android hotspot implementations (some phones enable AP client isolation by default)
> - 6-character room code matching & TCP reconnection stability
> - End-to-end movement, emote, voting, and match score synchronization across physical phones
> - Galaxy A16 5G / budget Android frame-rate profiling & thermal testing

### How to Test Offline LAN on Real Devices
1. On **Host Phone**: Turn on **Mobile Hotspot** in Android Settings → return to **LOL RUSH!** → **Local Play → Host Game → Start Host Room**. Note the 6-character code.
2. On **Guest Phone(s)**: Connect Wi-Fi to the Host Phone's hotspot → open **LOL RUSH!** → **Local Play → Join Game → Scan Hotspot** → enter the 6-character code → **Join**.
3. Verify player names appear on both phones, enter **Party Lobby**, perform an **Emote**, and confirm it animates on all connected phones.
4. Note: If guests cannot discover the host, check whether the host phone's hotspot has **AP Isolation / Client Isolation** enabled or disable mobile data temporarily during testing.
