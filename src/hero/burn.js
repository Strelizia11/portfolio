// Hero → shrine transition, in the theme's own materials: the portrait and title burn away like
// paper (ember-lit edges eating inward), while the 3D set spreads in like ink soaking outward from
// the path. Both cut pixels with `discard`, so everything stays opaque: no see-through ghosts.

const NOISE = `
float bHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bHash(i), bHash(i + vec3(1,0,0)), f.x), mix(bHash(i + vec3(0,1,0)), bHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(bHash(i + vec3(0,0,1)), bHash(i + vec3(1,0,1)), f.x), mix(bHash(i + vec3(0,1,1)), bHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float bFbm(vec3 p) { return 0.6 * bNoise(p) + 0.3 * bNoise(p * 2.1) + 0.1 * bNoise(p * 4.3); }
const vec3 EMBER = vec3(1.0, 0.45, 0.14);
`;

// World materials: ink spreads out from `centre` (world xz) as reveal goes 0 → 1.1, plus the
// low cream mist. `ground` is the world y of the floor.
export function inkIn(mat, { reveal, mist, centre = [-1, -12], ground = 0 }) {
  mat.onBeforeCompile = s => {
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
        float inkF = 0.55 * bFbm(vWorld * 0.9) + 0.45 * clamp(length(vWorld.xz - vec2(${centre[0].toFixed(1)}, ${centre[1].toFixed(1)})) / 16.0, 0.0, 1.0);
        if (inkF > reveal) discard;`)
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
    s.uniforms.burn = burn;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float burn;\n${NOISE}`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        #ifdef USE_MAP
          vec2 bc = abs(vMapUv - 0.5);
          float burnF = 0.6 * bFbm(vec3(vMapUv * 6.0, 0.0)) + 0.4 * (1.0 - 2.0 * max(bc.x, bc.y));
          if (burnF < burn) discard;
          if (burn > 0.001) {
            float d = burnF - burn; // how far this pixel is from the burning edge
            // Scorch: paper browns, then blackens, just ahead of the flame.
            float charF = 1.0 - smoothstep(0.0, 0.08, d);
            vec3 col = mix(gl_FragColor.rgb, vec3(0.22, 0.1, 0.03), 0.9 * sqrt(charF));
            col *= 1.0 - 0.7 * charF * charF;
            // Glowing edge: white-hot at the very rim, cooling through orange to deep red.
            float g = 1.0 - smoothstep(0.0, 0.04, d);
            vec3 fire = mix(vec3(0.55, 0.06, 0.02), EMBER, smoothstep(0.15, 0.6, g));
            fire = mix(fire, vec3(1.0, 0.92, 0.65), smoothstep(0.8, 1.0, g));
            // Flicker and sparks change as the burn advances, so the fire looks alive while scrolling.
            float flick = 0.7 + 0.6 * bNoise(vec3(vMapUv * 38.0, burn * 30.0));
            float spark = step(0.94, bHash(floor(vec3(vMapUv * 140.0, burn * 45.0)))) * (1.0 - smoothstep(0.0, 0.07, d));
            gl_FragColor.rgb = mix(col, fire * 1.3 * flick, g * 0.95) + spark * vec3(1.0, 0.7, 0.3);
          }
        #endif`);
  };
  return mat;
}
