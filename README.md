<p align="center">
  <img src="public/icons/icon-512.png" alt="LOL RUSH! Official App Icon" width="160" />
</p>

<h1 align="center">LOL RUSH! — Version 1.0</h1>

<p align="center">
  <strong>Gauresh Games</strong> · <em>Play With Friends. Laugh. Fall. Repeat!</em>
</p>

<p align="center">
  A colorful, chaotic 3D cartoon multiplayer party game built with <strong>Three.js</strong>, <strong>TypeScript</strong>, <strong>React</strong>, <strong>Tailwind CSS</strong>, and <strong>Capacitor Android</strong>.
</p>

---

## Highlights (V1.0)
- **Official Branded Android App Icon**: Exact custom artwork bundled across all legacy densities (`mdpi`–`xxxhdpi`), Android 8+ adaptive icon layers, Google Play `512×512` icon, PWA manifest, and web favicons.
- **Permanent Landscape Mode (Landscape Left)**: Locked natively in Android (`AndroidManifest.xml`, `MainActivity.java`, `styles.xml`, `capacitor.config.ts`) independent of the device's Auto-Rotate setting, with display-cutout short-edge full-bleed support, immersive sticky fullscreen bars, and aspect-adaptive 16:9 Three.js FOV.
- **10 Distinct Playable 3D Game Modes** with proper **Round Qualification** and **Mode-Specific End Conditions** (no instant round abort when the first player finishes).
- **5-Round Tournament + Mode Voting**: Fixed `10 / 7 / 5 / 3 / 1` scoring, 3-tier tiebreakers, per-round history, Continue flow between rounds, and live AI/player voting across 3 random modes.
- **Funny Ragdoll Physics, Chaos Moments & Abilities**: Tumbling knockback recovery, 10 dynamic Chaos Moments, and 5 Friendship Destroyer abilities.
- **Composite 3D Cartoon Characters & 10 Emotes**: Articulated limbs, blinking expressions, costumes, accessories, and full Emote Wheel inside both the Party Lobby Plaza and matches.
- **Native Android Offline LAN Multiplayer (`LolRushLanPlugin.kt`)**: Zero internet required — UDP hotspot discovery (port `45454`), host-authoritative TCP JSON-Lines server (port `45455`), 6-character room codes, loadout sync, rate limiting, and host disconnect handling.
- **IndexedDB Persistence & Procedural Audio**: Auto-saved profile, XP/levels, coins, 7-day offline Daily Rewards, 9 Achievements, cosmetics shop, settings, and synthesized Web Audio music/SFX with `visibilitychange` suspend/resume.

---

## Game Modes & Round Rules

| Mode | Objective & Ending Condition |
| :--- | :--- |
| **Crazy Race** | First finishers **qualify** and keep watching; round continues until all active players finish/are eliminated or timer expires. |
| **Bomb Tag** | Pass the ticking bomb before detonation; continues until timer expires or elimination condition is met. |
| **King of the Platform** | Fight for control time on the crown zone until timer expires. |
| **Floor Is Lava** | Survive crumbling/rising hazards until timer expires or eliminations conclude the round. |
| **Last Man Standing** | Special elimination survival rule — ends when 1 player remains (or timer expires). |
| **Slap Arena** | Knock rivals off with slaps and abilities until timer expires or survivors remain. |
| **Hide & Seek** | Avoid the seeker and earn survival points until everyone is caught or timer expires. |
| **Coin Rush** | All players keep collecting coins until the round timer expires. |
| **Survival Chaos** | Dodge escalating disasters and obstacles until timer expires or last survivor wins. |
| **Team Battle** | Team scoring competition continuing until timer expires. |

### Chaos Moments
Low Gravity · Slippery Floor · Giant Ball · Sudden Wind · Speed Boost · Tiny Mode · Platform Shake · Random Bounce · Fog Moment · Double Trouble

### Friendship Destroyer Abilities
Mega Slap · Bump Wave · Turbo Dash · Decoy Step · Banana Trip

### Emotes
Dance · Laugh · Wave · Air Slap · Facepalm · Cool Pose · Funny Jump · Drama Fall · Celebrate · Chicken Dance

---

## Controls
- **Mobile / Touch**: Left scale-safe virtual joystick to move, right action buttons for **Jump**, **Slap**, **Ability**, **Sprint**, and **Emote Wheel**.
- **Desktop Preview**: `WASD` / Arrow Keys to move, `Space` to jump, `Shift` to sprint, action buttons/shortcuts for slap, ability, and emotes.

---

## Quick Start (Web Preview)

```bash
npm install
npm run dev
```

Build and type-check production bundle:

```bash
npm run lint
npm run build
```

---

## Automated Android APK Build & GitHub Releases (Recommended)

This repository includes a ready-to-run GitHub Actions workflow at **`.github/workflows/build-android-apk.yml`** that:
1. Builds the production web bundle (`npm run build`).
2. Installs Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`) and generates the Gradle wrapper if not present.
3. Preserves and applies the custom native overlay inside `android/app/src/main/` (`AndroidManifest.xml`, `MainActivity.java`, `LolRushLanPlugin.kt`, adaptive launcher icons, styles, and Play Store icon).
4. Configures Kotlin support and aligns JVM targets for `LolRushLanPlugin.kt`.
5. Compiles **`app-debug.apk`** with JDK 21 & Android SDK.
6. Uploads **`LOL-RUSH-v1.0.0.apk`** both as a workflow artifact and directly to **GitHub Releases**!

### How to Trigger a Release Build
1. Push this repository to GitHub (`main` branch).
2. Open the **Actions** tab on GitHub and watch **Build Android APK & Publish Release** run (or click **Run workflow** manually at any time).
3. To create a versioned release (e.g. `v1.0.1`), push a Git tag:
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
4. Once finished, download the APK from the repository's **Releases** page.

> **Security Tip**: Never commit or share Personal Access Tokens in code, commits, or chat. If a token was ever pasted publicly or in chat, revoke it immediately under **GitHub → Settings → Developer settings → Personal access tokens**.

---

## Manual Android APK Build (Android Studio)

If you prefer building locally on your computer:

1. Install **Android Studio** (Android SDK Platform 34+, JDK 21 recommended).
2. Install Capacitor packages:
   ```bash
   npm install @capacitor/core@^7 @capacitor/cli@^7 @capacitor/android@^7
   ```
3. Build the web bundle:
   ```bash
   npm run build
   ```
4. Back up `android/app/src/main/`, generate the base Capacitor Android project, and restore the custom overlay:
   ```bash
   # Back up custom native files first
   cp -a android/app/src/main /tmp/lolrush_android_main
   rm -rf android
   npx cap add android
   # Remove conflicting default WebP icons generated by Capacitor
   rm -f android/app/src/main/res/mipmap-*/*.webp
   # Restore custom Manifest, MainActivity, LolRushLanPlugin.kt, styles & official icons
   cp -a /tmp/lolrush_android_main/. android/app/src/main/
   npx cap sync android
   ```
5. Open in Android Studio:
   ```bash
   npx cap open android
   ```
6. Ensure Kotlin (`org.jetbrains.kotlin.android`) is enabled in `android/build.gradle` and `android/app/build.gradle` so `LolRushLanPlugin.kt` compiles cleanly (the GitHub Actions workflow performs this automatically).
7. Wait for Gradle Sync, then click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

---

## Offline LAN Multiplayer Setup (Android Hotspot)
1. **Host Phone**: Enable **Mobile Hotspot** → open **LOL RUSH!** → **Local Play → Host Game → Start Host Room**. Share the **6-character room code**.
2. **Guest Phone(s)** (up to 8 players total): Connect Wi-Fi to the Host's hotspot → open **LOL RUSH!** → **Local Play → Join Game → Scan Hotspot** → enter the room code → **Join**.
3. Enter the **Party Lobby** and verify player names, costumes, and emotes sync across all devices.

### Physical Android Verification Notes
> The native Android features (`LolRushLanPlugin.kt`, permanent landscape lock, adaptive icons, hotspot UDP broadcast discovery, and OEM power/thermal performance) are implemented and audited in source. Please verify on physical Android devices after installing the APK from GitHub Releases:
> - Host Mobile Hotspot + Guest Wi-Fi discovery across OEM Android phones (some devices enable **AP / Client Isolation** by default)
> - Permanent **Landscape Left** launch behavior with **Auto-Rotate OFF**
> - Multi-device movement, slap, chaos, emote, voting, and round qualification sync
> - Adaptive launcher icon appearance on home screen, app drawer, and recent apps
> - Frame-rate pacing and thermals on budget Android hardware (30/60 FPS cap available in Settings)

---

## License
© Gauresh Games. All rights reserved.
