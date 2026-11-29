# Stressforge Sandbox

[![make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/RaynaldyRyan/stressforge-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/RaynaldyRyan/stressforge-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A keyboard-and-mouse physics sandbox: build bridges, towers and rocket
sleds from beams, plates, wheels and thrusters, then run the load test and
watch the neon stress veins climb from blue to white-hot before the joints
snap. Three challenges (Bridge Load, Wrecking Ball, Rocket Sled), a mass
budget, slow-motion on the first break, and a grade for every test.

## Run

Play it in a browser:

```
node serve.ts
```

then open http://localhost:8080

Build the entry dossier:

```
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- Drag with the mouse to place parts on the grid
- Space: run / pause the load test
- B / P / W / T / V / E: beam, plate, wheel, thruster, ball, erase
- S: slow-motion, R: reset, 1 / 2 / 3: challenges

Built for the [make.fun](https://make.fun) physics sandbox bounty.
