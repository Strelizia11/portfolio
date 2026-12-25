import { Euler, Quaternion, Vector3 } from 'three';

// Where the viewer's eyes are, relative to the screen, so the scene can be drawn like a view
// through a window. An eye is { x, y }: 0,0 is straight in front, x -1..1 is left..right of the
// screen and y -1..1 is below..above it.

const RAD = Math.PI / 180;
const REACH = Math.sin(16 * RAD); // a turn of about this much is "well to one side"; beyond it the effect levels off
const SETTLE_S = 12; // how slowly a new way of holding the phone becomes the new straight-on
const FAR = 20 * RAD; // turned further than this it is a new posture (lying down), not a look around: settle in about a second

// Turns phone sensor readings into an eye. Works on the whole 3D pose, not on beta and gamma
// separately: held upright, those two flip and trade places with alpha.
export function createEyeTracker() {
  const pose = new Quaternion(), rest = new Quaternion(), angles = new Euler(), toViewer = new Vector3();
  let last = null;
  return ({ alpha, beta, gamma }, timeMs, screenAngle = 0) => {
    pose.setFromEuler(angles.set(beta * RAD, gamma * RAD, (alpha ?? 0) * RAD, 'ZXY')); // the sensor's own angle order
    const dt = last == null ? Infinity : (timeMs - last) / 1000;
    last = timeMs;
    if (dt > 1) rest.copy(pose); // first reading, or back after a break: this is how it is held
    else {
      const turn = rest.angleTo(pose);
      rest.rotateTowards(pose, turn * (1 - Math.exp(-dt / SETTLE_S)) + Math.max(0, turn - FAR) * (1 - Math.exp(-dt)));
    }
    // At rest the viewer is straight out from the screen; see where that direction points now.
    toViewer.set(0, 0, 1).applyQuaternion(rest).applyQuaternion(pose.invert());
    const c = Math.cos(screenAngle * RAD), s = Math.sin(screenAngle * RAD); // the phone's axes → the screen's
    return {
      x: Math.tanh((toViewer.x * c - toViewer.y * s) / REACH),
      y: Math.tanh((toViewer.x * s + toViewer.y * c) / REACH),
    };
  };
}

// Calls onEye(x, y) as the viewer moves: on computers the pointer stands in for them (the view
// turns toward it), on phones it is how the phone is tilted. Returns a function that stops it.
export function followViewer(onEye) {
  const off = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { passive: true, signal: off.signal });
  if (matchMedia('(pointer: fine)').matches) {
    on(window, 'pointermove', e => {
      if (e.pointerType !== 'touch') onEye(1 - (2 * e.clientX) / innerWidth, (2 * e.clientY) / innerHeight - 1);
    });
    on(document.documentElement, 'pointerleave', () => onEye(0, 0));
  } else if (window.DeviceOrientationEvent) {
    const track = createEyeTracker();
    let live = false;
    const read = e => {
      if (e.beta == null || e.gamma == null) return;
      live = true;
      const eye = track(e, e.timeStamp, screen.orientation?.angle ?? window.orientation ?? 0);
      onEye(eye.x, eye.y);
    };
    on(window, 'deviceorientation', read);
    // iPhones (and newer Chrome) may hold the sensor back until the visitor allows it. The request
    // must come from a tap: one made as a swipe ends is refused, so wait for a real tap and retry.
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      let start = null, asked = false;
      on(window, 'touchstart', e => { start = e.changedTouches[0]; });
      on(window, 'touchend', e => {
        const end = e.changedTouches[0];
        if (live || asked || !start || Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) > 10) return;
        asked = true;
        DeviceOrientationEvent.requestPermission().then(answer => {
          if (answer !== 'granted') return;
          removeEventListener('deviceorientation', read); // re-adding makes iOS start the sensor
          on(window, 'deviceorientation', read);
        }, () => { asked = false; });
      });
    }
  }
  return () => off.abort();
}
