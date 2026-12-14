# Last Pen Standing

A local two-player pen-fight game for one phone. Two virtual pens share a 40 × 54 cm desk. Pull back from your pen and release to flick it; grabbing near the tip adds spin. Wait for the pens to settle, then pass the phone. A pen is out when its centre crosses the edge. Use New round for a rematch.

## Why this game first?

- [PenFight.org](https://penfight.org/how-to-play/) documents the pull–release–knock-off loop and an existing 3D browser game. Its homepage recommends desktop. [Pr3mSiva/Pen-Fight](https://github.com/Pr3mSiva/Pen-Fight) is a 2D Android/Godot interpretation. The game itself is not new. Neither source documents the phone-browser surface-placement experience targeted here.
- [AR Carrom Board](https://github.com/m-shahbaz-kharal/Augmented-Reality-Carrom-Board) and [ARChess](https://github.com/pratyushgta/ARChess) are precedents for AR board games. Pen fight lets us test aiming on a real table with just two moving bodies, without pocket detection, queen rules or chess move validation. This was a targeted implementation survey, not an exhaustive novelty search.
- [Google's WebXR hit-test guide](https://developers.google.com/ar/develop/webxr/hello-webxr) provides the placement pattern. Three.js/WebGL renders the desk; WebXR places it; Matter.js resolves planar collisions and rotation. No WebGPU requirement, account, server-side game state or borrowed game assets.

## Run

`npm ci`, then `npm run dev` for desktop tabletop play. `npm test` checks game and session behavior. `npm run build` creates a static site in `dist/`. Serve that directory over **HTTPS** for phone AR (a plain HTTP LAN address is not a secure context). On an ARCore-compatible Android phone use Chrome, enter AR, scan a flat table and place the board. Without immersive AR, the same game runs on screen.
