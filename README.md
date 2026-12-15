# Last Pen Standing

A local two-player pen-fight game for one phone. Two virtual pens share a 40 × 54 cm desk. Pull back from your pen and release to flick. Or tap the pen or open **Aim** and move the Rear–Tip slider to lock a contact point, then pull anywhere on the play area. For maximum spin, select an end and pull across the pen, not along it. Switching ends reverses the spin. Wait for the pens to settle, then pass the phone.

## Classroom and sound

Drag with two fingers to rotate, or pinch to zoom. On desktop, right-drag and use the scroll wheel. Double-tap empty space or use **Reset view** to restore the camera without resetting the round. Once a shot starts, extra fingers cannot move the view. **Flat board** switches surfaces. In AR, move the phone instead. **Dark mode** dims the classroom and changes the control colors.

Open **Sound** to enable the schoolyard, pen hits or both. The slider blends between them. Audio starts off. The India-inspired soundscape mixes a synthesized fan, bell and koel calls with a 42-second excerpt from [School Recess.wav by clgood](https://freesound.org/people/clgood/sounds/264045/) ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). It is not a location recording from an Indian school. Impact loudness follows contact speed.

If the browser reports no immersive AR support, the game explains why **AR unavailable** is shown. Tabletop play stays available. On Android, open the HTTPS link directly in Chrome and update Google Play Services for AR. If access is blocked, check camera and AR permissions.

## Match rules

After a flick settles, **Replay ½×** shows it at half speed. Stop playback at any time to return to the live turn. Replay never awards points or repeats impact sounds. The last shot stays available across rounds until the next flick or match reset.

First to three points wins. When motion stops, the surviving pen scores, even on a self-knockout. Both off is a draw. The result stays up for two seconds, then the board resets with the other opener. Rematch clears the score. Switching between the flat board and wooden desk preserves the match; applying a new pen matchup starts over.

## Pen case

Pens start **Closed**. Choose each state separately. Closing posts the cap over the tip instead of the rear; on the Jotter it retracts the point. Either end can overhang. After the balance point crosses the edge, the pen tips and drops out of play. This fall is a visual animation, not a second collision surface.

Rubber contacts soften the impact, plastic rebounds moderately, and metal against metal rings and rebounds more. An exposed metal tip can behave differently from a capped one. Heavy or grippy pens need more pull to start sliding.

Under **Pens → Desk finish**, choose polished, standard or rough wood for both players. The finish stays the same when you switch views. With the same flick, a heavier pen launches more slowly, and weight spread toward the ends makes it harder to spin. Friction acts separately at the rear and tip, based on how much weight each carries and how fast it slides. Try a sideways flick with the Cello Gripper open, then closed: the exposed rubber brakes the tip more than the plastic cap does.

Choose **Pens** to set both players’ models for the next round. The colored ring marks the contact point, not the balance point. The spin preview describes the initial flick; uneven desk friction or collisions can turn the pen afterwards. A pen tips out when its mass centre leaves the board.

The models are original procedural interpretations, not scans. [School memories from 2012](https://jayvora.blogspot.com/2012/05/recalling-school-time-pens.html) mention the Reynolds 045, Cello Gripper and Parker Jotter; [this 2014 thread](https://geek.digit.in/community/threads/pen-suggestion-pilot-v5-alternative.186010/) discusses the Pilot V5. Mass, balance, inertia and drag are gameplay estimates, not measurements of those products.

## Why this game first?

- [PenFight.org](https://penfight.org/how-to-play/) documents the pull–release–knock-off loop and an existing 3D browser game. Its homepage recommends desktop. [Pr3mSiva/Pen-Fight](https://github.com/Pr3mSiva/Pen-Fight) is a 2D Android/Godot interpretation. The game itself is not new. Neither source documents the phone-browser surface-placement experience targeted here.
- [AR Carrom Board](https://github.com/m-shahbaz-kharal/Augmented-Reality-Carrom-Board) and [ARChess](https://github.com/pratyushgta/ARChess) are precedents for AR board games. Pen fight lets us test aiming on a real table with just two moving bodies, without pocket detection, queen rules or chess move validation. This was a targeted implementation survey, not an exhaustive novelty search.
- [Google's WebXR hit-test guide](https://developers.google.com/ar/develop/webxr/hello-webxr) provides the placement pattern. Three.js/WebGL renders the desk; WebXR places it; Matter.js resolves planar collisions and rotation. No WebGPU requirement, account, server-side game state or borrowed game assets.

## Run

`npm ci`, then `npm run dev` for desktop tabletop play. `npm test` checks game and session behavior. `npm run build` creates a static site in `dist/`. Serve that directory over **HTTPS** for phone AR (a plain HTTP LAN address is not a secure context). On an ARCore-compatible Android phone use Chrome, enter AR, scan a flat table and place the board. Without immersive AR, the same game runs on screen.
