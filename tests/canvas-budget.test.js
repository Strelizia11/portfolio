import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Canvas 2D filters (g.filter = 'blur(...)') on the big hero canvases froze Chrome: each filtered
// drawImage got its own full-size GPU buffer, and ~1,500 leaves pushed the GPU process to 28 GB.
test('hero canvas code never uses 2D canvas filters', () => {
  for (const f of ['art.js', 'paint.js', 'leaves.js', 'scene.js']) {
    const src = readFileSync(`src/hero/${f}`, 'utf8'); // vitest runs from the project root
    expect(src, f).not.toMatch(/\.filter\s*=/);
  }
});
