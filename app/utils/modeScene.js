// The Dive/Surface icon, shared by the break screen's switch button and the
// mode change HUD.
//
// One scene, taller than the 20x26 frame that clips it: the circle above the
// waterline, the bubbles below. Sliding it up by SHIFT swaps them while
// leaving the waves in frame. The frame overhangs the scene by FADE at each
// end, where a mask dissolves elements on the way out, and both resting
// states must clear that overhang.

const WIDTH = 20
const HEIGHT = 26
// far enough to clear the top fade, no further: the waves must stay visible
const SHIFT = 11.5
const FADE = 3

// The smallest bubble is filled rather than stroked: below about 1.2px of
// interior a ring reads as neither ring nor dot.
const SCENE = `
  <svg viewBox="0 -3 20 26" width="20" height="26" aria-hidden="true">
    <g class="scene" fill="none" stroke="currentColor" stroke-width="1.3"
       stroke-linecap="round" stroke-linejoin="round">
      <circle cx="10" cy="5.5" r="2.6"/>
      <path d="M2.5,13q1.875,-2 3.75,0t3.75,0t3.75,0t3.75,0"/>
      <circle cx="6.8" cy="24.6" r="1.6" stroke-width="0.7"/>
      <circle cx="12.6" cy="27.9" r="1.3" stroke-width="0.7"/>
      <circle cx="9.1" cy="29.8" r="0.95" fill="currentColor" stroke="none"/>
    </g>
  </svg>`

export { SCENE, WIDTH, HEIGHT, SHIFT, FADE }
export default SCENE
