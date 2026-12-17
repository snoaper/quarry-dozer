<img src="docs/icon.png" width="104" alt="Yellow bulldozer on a blue sky">

# Quarry Dozer

Quarry Dozer is an open-source game for Android tablets and browsers, released under the [MIT license](LICENSE).

Drive a tracked bulldozer around a 300 × 300 metre quarry. Tilt the tablet to steer, lower the blade to shift dirt and loose rocks, or take the tracks for a splash through the pond. There are no timers or levels. The dozer can climb the piles you make.

**[Download the Android app](https://github.com/snoaper/quarry-dozer/releases/download/v1.2.0/Quarry-Dozer.apk)** · [Download the standalone browser game](https://github.com/snoaper/quarry-dozer/releases/download/v1.2.0/Quarry-Dozer.html) · [Release notes and checksums](https://github.com/snoaper/quarry-dozer/releases/tag/v1.2.0)

Both versions work offline. Install the APK on an Android tablet, or save the HTML file and open it in a WebGL-enabled browser.

![Lowered blade pushing a rock and dirt in the quarry](docs/playing.png)

## Drive and dig

1. Hold the tablet in landscape and tap **Start**.
2. Hold **Go** on the left to drive forward. Hold **Back** on the right to reverse. Release the pedal to brake.
3. Tilt the left or right edge down to steer. If your device lacks a motion sensor, slide a finger sideways while holding a pedal.
4. Tap the blue **Lower** button above Back. The camera moves higher so you can see the blade. Hold Go to push up a mound of soil, move loose rocks or push cones out of the way.
5. Release Go, tap the yellow **Lift** button, then hold Back to see the pile. The ground stays changed for the rest of the drive.

The dozer slows while the blade is down and turns away from the boundary automatically. You can drive over your piles. Submerged parts of the pond stay passable. The speaker opens a volume slider.

On a computer, use the arrows or WASD to drive and Space to raise or lower the blade. The red X closes the Android app. In an ordinary browser tab it returns to the start screen. Starting again resets the quarry.

## Build and test

With Node.js 24 installed, run the following in the extracted folder.

~~~sh
npm ci
npm test
npm run build
~~~

Open dist/index.html directly. No server, API key, account or network is needed to play. The game contains its own 3D geometry, sounds, Bungee typeface and Three.js runtime. License texts are embedded at the end of the HTML file.

The simulation tests exercise corners, forward and reverse travel, dirt volume, the waterline, blade contact and extended digging.

For optional rendering tests, set GAME_CHROME to a local Chromium or Google Chrome executable and run npm run test:render. These tests use a separate instrumented build in qa/test.html. The gesture test holds the left pedal and operates the blade with a second touch. The depth test saves comparison images and variance maps from eight fixed viewpoints. It also tests a shader that emulates 16-bit depth precision.

## Android build

Use a Windows PowerShell session with a JDK 21 on PATH and ANDROID_HOME set to an SDK with Android 35 and Build Tools 35.0.0. Run ./build.ps1. The script creates and verifies obj/Quarry-Dozer.apk.

A fresh build creates its own local signing key. Keep obj/quarry.p12 and obj/local-key-pass.txt private. The packaged source omits those files. To update an existing Android installation in place, use an APK signed with the same key.

The Java activity reads the accelerometer in display coordinates, runs the game full screen and closes its task when you tap X. The APK requests no network permission. It targets Android 7 or newer with a WebGL-capable Android System WebView.

## Launcher icon

The Android launcher uses the yellow bulldozer from the game, rendered from the front left with the cab, tracks and blade in view. The build includes separate foreground and background layers for adaptive icons, a monochrome resource for themed icons and round and rounded-square PNGs for legacy launchers. The browser favicon uses the same dozer.

The icon assets are included and need no extra setup. To regenerate them after changing the model, set GAME_CHROME to your Chrome or Chromium executable and run npm run icon before building. The renderer writes a launcher mask preview to qa/launcher/icon-preview.png.

## Source layout

- src/simulation.ts contains steering, movement, height generation and boundary assistance.
- src/soil.ts contains the blade motion, ground deformation and loose object behaviour.
- src/terrain.ts draws the terrain, tread marks and water.
- src/dozer.ts creates the machine, moving tracks, hinged blade and telescoping cylinders.
- src/world.ts and src/debris.ts build the quarry and movable objects.
- src/main.ts, src/index.html and src/sound.ts handle the camera, game controls, effects and audio.
- android contains the offline activity, manifest and launcher icon.

## License

The [MIT license](LICENSE) covers the original game code, 3D models, audio and artwork, including version 1.2. Keep the copyright and permission notice with copies of the game.

The game bundles [Three.js](https://github.com/mrdoob/three.js) under the MIT license and [Bungee](https://github.com/djrrb/Bungee) under the SIL Open Font License 1.1. Their [original notices](THIRD_PARTY_NOTICES.txt) are also included in the offline HTML and the Android app.

## Project governance

[Chris Pearson (@snoaper)](https://github.com/snoaper) is the sole maintainer of this official repository. He sets the project's direction, decides which contributions to merge, appoints maintainers and publishes official releases.

Community contributions are welcome. You can fork this project, maintain your own version and share it under the [MIT License](LICENSE). Independent forks are unofficial unless Chris explicitly endorses them.
