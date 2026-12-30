# Wonders Rally — 3D Preview 2.0.0

A ground-up, dependency-free WebGL arcade time trial. This intentionally replaces the previous Canvas 2D game rather than adapting it. No external images, libraries, or services are required at runtime.

## Play

Open `index.html` in a WebGL-capable browser, or serve this directory:

```sh
python3 -m http.server 8080
```

Open http://localhost:8080. The root is ready for static web hosting (including GitHub Pages).

- **Mobile/tablet:** hold left or right to steer; release for neutral. Hold brake or boost independently. Auto throttle is enabled by default; disable it at the title screen to use a separate gas button. Landscape recommended.
- **Keyboard:** Left/Right or A/D steer; Down/S brakes; Space/Shift boosts; Up/W accelerates when auto throttle is disabled. Escape pauses.
- **Ridge Runner:** one fictional 2.4 km timed course through mountains beside a stylized Great Wall, with 12 relics, boost pads, hazards, local best, pause/resume and restart. Each relic deducts 0.65 seconds from your final time; hitting a hazard adds 0.75 seconds.
- All scenery, road and vehicle geometry are generated in 3D, not composited over photographs. Adaptive resolution and draw distance reduce load after sustained slow rendering. Road-relative steering is arcade-assisted, not a realistic vehicle simulation. Input is independent across touch pointers and resets on cancellation, blur and pause.

## Scope

This is a playable visual/handling foundation, not a photorealistic release. It uses original procedural low-poly assets. The other six Wonders, high-detail vehicle and landmark assets, physically based shadows and full effects, device performance validation, PWA install/offline packaging and native platform versions are not implemented yet.

## Checks

```sh
node --check rally3d.js
node tests/smoke.cjs
```

The test drives the actual game state with a simulated DOM and WebGL API; it tests gameplay logic but cannot replace browser/device QA. Shader compilation and rendered 3D frames were also checked using a local GLES2 software renderer. Real Safari/iPad and Android touch/frame-rate tests remain required.
