import { Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { burnAway } from './burn.js';

const DISTANCE = 3; // units in front of the camera
const SINK = 0.015; // share of the screen height its cut-off lower edge stays below the screen

// Scene hook: the portrait in Contact, which burns in over the temple as `burn` goes 1.05 → 0. It
// hangs from the camera, so it holds its place on screen whatever the camera does.
export function createContactPortrait(camera, map, burn) {
  const mesh = new Mesh(new PlaneGeometry(1, 1), burnAway(new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false }), burn));
  const aspect = map.image.width / map.image.height, place = new Vector3();
  mesh.renderOrder = 99; // after the lantern halos (50) and every leaf band (3.5)
  mesh.visible = false;
  camera.add(mesh);
  return {
    resize({ w, h: height }) {
      const H = 2 * Math.tan((camera.fov * Math.PI) / 360) * DISTANCE, W = (H * w) / height; // the screen at that distance
      // Wide: bottom right, clear of the text column. Narrow (text spans the width): bottom centre, in
      // the room #contact leaves below its links (styles.css).
      const narrow = w <= 768, h = narrow ? Math.min(H * 0.4, (W * 0.9) / aspect) : Math.min(H * 0.78, (W * 0.4) / aspect);
      mesh.scale.set(h * aspect, h, 1);
      place.set(narrow ? 0 : W * 0.47 - (h * aspect) / 2, (h - H) / 2 - H * SINK, -DISTANCE);
    },
    update(dt, state) {
      mesh.visible = burn.value < 1.05;
      // Hanging from the camera, it would move with the viewer like the farthest scenery. It is the
      // nearest thing in view, so cancel that and let it drift slightly the other way.
      const P = camera.projectionMatrix.elements;
      mesh.position.set(place.x + (1.15 * DISTANCE * P[8]) / P[0], place.y + (1.15 * DISTANCE * P[9]) / P[5], place.z);
    },
  };
}
