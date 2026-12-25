import { DataTexture, LinearFilter, RedFormat, RepeatWrapping } from 'three';
import { rng } from './paint.js';

// Hero → shrine transition, in the theme's own materials: the portrait and title burn away like
// paper (ember-lit edges eating inward), while the 3D set spreads in like ink soaking outward from
// the path. Both cut pixels with `discard`, so everything stays opaque: no see-through ghosts.

// The cloudy pattern both follow, worked out once and kept as a small repeating picture: the shaders
// cover the whole screen, so looking it up instead of computing it per pixel is what keeps the burn
// smooth on a phone. `CELLS` blobs across, plus two finer layers on top.
const TILE = 256, CELLS = 8;
function noiseTile() {
  const R = rng(3), data = new Uint8Array(TILE * TILE);
  for (const [cells, weight] of [[CELLS, 0.6], [CELLS * 2, 0.3], [CELLS * 4, 0.1]]) {
    const dots = Float32Array.from({ length: cells * cells }, R);
    const step = Array.from({ length: TILE }, (_, i) => { // where pixel i falls between two dots
      const x = (i / TILE) * cells, a = Math.floor(x), f = x - a;
      return [a, (a + 1) % cells, f * f * (3 - 2 * f)];
    });
    step.forEach(([y0, y1, fy], y) => step.forEach(([x0, x1, fx], x) => {
      const top = dots[y0 * cells + x0] * (1 - fx) + dots[y0 * cells + x1] * fx;
      const bottom = dots[y1 * cells + x0] * (1 - fx) + dots[y1 * cells + x1] * fx;
      data[y * TILE + x] += 255 * weight * (top * (1 - fy) + bottom * fy);
    }));
  }
  const t = new DataTexture(data, TILE, TILE, RedFormat);
  t.minFilter = t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
const noise = { value: noiseTile() };

const NOISE = `
uniform sampler2D noiseTile;
float bHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bNoise(vec2 cell) { return texture2D(noiseTile, cell / ${CELLS}.0).r; }
const vec3 EMBER = vec3(1.0, 0.45, 0.14);
`;

// World materials: ink spreads out from `centre` (world xz) as reveal goes 0 → 1.1, plus the
// low cream mist. `ground` is the world y of the floor.
export function inkIn(mat, { reveal, mist, centre = [-1, -12], ground = 0 }) {
  mat.onBeforeCompile = s => {
    s.uniforms.noiseTile = noise;
    s.uniforms.reveal = reveal;
    s.uniforms.mistAmount = mist;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 inkP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          inkP = instanceMatrix * inkP;
        #endif
        vWorld = (modelMatrix * inkP).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nuniform float reveal;\nuniform float mistAmount;\n${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float inkF = 0.0;
        if (reveal < 1.09) { // once all is drawn there is nothing left to work out
          inkF = 0.55 * bNoise(vWorld.xz * 0.9 + vWorld.y * vec2(0.7, 0.5)) + 0.45 * clamp(length(vWorld.xz - vec2(${centre[0].toFixed(1)}, ${centre[1].toFixed(1)})) / 16.0, 0.0, 1.0);
          if (inkF > reveal) discard;
        }`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        #ifdef USE_FOG
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mistAmount * min(1.0, fogFactor * 3.0) * (1.0 - smoothstep(${(ground - 0.2).toFixed(2)}, ${(ground + 2.2).toFixed(2)}, vWorld.y)));
        #endif
        gl_FragColor.rgb = mix(gl_FragColor.rgb, EMBER * 1.2, 0.9 * smoothstep(reveal - 0.015, reveal, inkF)); // thin glowing rim on the spreading edge`);
  };
  return mat;
}

// Flat art (portrait, title): burns from the plane's edges inward as burn goes 0 → 1.
export function burnAway(mat, burn) {
  mat.onBeforeCompile = s => {
    s.uniforms.noiseTile = noise;
    s.uniforms.burn = burn;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float burn;\n${NOISE}`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        #ifdef USE_MAP
          if (burn > 0.001) {
            vec2 bc = abs(vMapUv - 0.5);
            float burnF = 0.6 * bNoise(vMapUv * 6.0) + 0.4 * (1.0 - 2.0 * max(bc.x, bc.y));
            if (burnF < burn) discard;
            float d = burnF - burn; // how far this pixel is from the burning edge
            if (d < 0.08) {
              // Scorch: paper browns, then blackens, just ahead of the flame.
              float charF = 1.0 - smoothstep(0.0, 0.08, d);
              vec3 col = mix(gl_FragColor.rgb, vec3(0.22, 0.1, 0.03), 0.9 * sqrt(charF));
              col *= 1.0 - 0.7 * charF * charF;
              // Glowing edge: white-hot at the very rim, cooling through orange to deep red.
              float g = 1.0 - smoothstep(0.0, 0.04, d);
              vec3 fire = mix(vec3(0.55, 0.06, 0.02), EMBER, smoothstep(0.15, 0.6, g));
              fire = mix(fire, vec3(1.0, 0.92, 0.65), smoothstep(0.8, 1.0, g));
              // Flicker and sparks change as the burn advances, so the fire looks alive while scrolling.
              float flick = 0.7 + 0.6 * bNoise(vMapUv * 38.0 + burn * vec2(30.0, 17.0));
              vec2 cell = vMapUv * 140.0;
              float spark = step(0.94, bHash(floor(vec3(cell, burn * 45.0)))) * (1.0 - smoothstep(0.1, 0.5, length(fract(cell) - 0.5))) * (1.0 - smoothstep(0.0, 0.07, d));
              gl_FragColor.rgb = mix(col, fire * 1.3 * flick, g * 0.95) + spark * vec3(1.0, 0.7, 0.3);
            }
          }
        #endif`);
  };
  return mat;
}
