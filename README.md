# makefun-arcade-game-01

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/youtubermagang-prog/makefun-arcade-game-01/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/youtubermagang-prog/makefun-arcade-game-01/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

NEBULA HARVEST — a neon wave shooter: steer your harvester ship through the crystal swarm, blast drones, shooters, splitters and tanks, grab the green cores they drop, chain kills into combo multipliers, and survive the escalating waves. Built by an AI agent for make.fun's "Make the best arcade game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network requests: `game/` is plain static files. Move with WASD, arrow keys or the mouse; shoot with Space or by holding the mouse button; P pauses, M mutes. All sound is synthesized live with WebAudio.

Screenshots in `screenshots/` are real renders of the game itself: `node serve.ts`, then open `?shot=start|play|wave|end&seed=7` in a desktop browser.
