const PER_FRAME = 6;

// Scene hook that draws each part of `root` once ahead of time, a few per frame, inside a single
// pixel that the real picture then covers. Graphics drivers finish preparing a shader only when it
// first draws. Without this the whole set did so on the frame that first showed it, and the page
// froze just as the visitor scrolled there.
export function warmUp(renderer, scene, root) {
  const waiting = [...root.children];
  let done;
  return {
    finished: new Promise(r => { done = r; }),
    update(dt, state, camera) {
      const parts = waiting.splice(0, PER_FRAME);
      if (parts.length) {
        const all = [root, ...root.children, ...scene.children.filter(o => o !== root && !o.isLight)];
        const before = all.map(o => [o.visible, o.frustumCulled]);
        all.forEach(o => { o.visible = o === root || parts.includes(o); o.frustumCulled = false; });
        renderer.setScissor(0, 0, 1, 1);
        renderer.setScissorTest(true);
        renderer.render(scene, camera);
        renderer.setScissorTest(false);
        all.forEach((o, i) => { [o.visible, o.frustumCulled] = before[i]; });
      }
      if (!waiting.length) done();
    },
  };
}
