# Scenery prompts

The 3D hero is built from separate depth layers, so the scenery is generated in pieces.
Generate them in this order and save each with the name shown into `art-src/`.

You don't need to make these: the red sun and the JHOMAR title are drawn by the site,
and your photo stays as its own layer.

## Before you start

- **Make `sky.png` first.** Then give it to your tool as a reference or style image
  (it may be called "image reference", "style reference" or "image-to-image") for
  every other piece, so all the colours and brushwork match.
- **Size:** as big as your tool allows. Aim for 3840 × 2160 (16:9) for pieces 1–4
  and 1024 × 1024 for the leaves.
- **Background:** pieces 2–5 need a background I can remove. If your tool can export a
  **transparent PNG**, use that instead of the green background in the prompt.
- **Save as PNG.** JPG and WebP compression smears the edges I cut along.
- **Phones:** on a phone only the middle third of each wide image shows, so the centre
  should look good on its own.
- **Leave out of every image** (use your tool's "negative prompt" box if it has one):
  `text, letters, watermark, signature, people, buildings, frame, border, sun disc, green foliage, blurry, low resolution, jpeg artifacts`

## Shared style

Every prompt below ends with this line, so the pieces look like one painting:

```
Detailed painterly digital illustration, Japanese woodblock-print inspired, autumn. Warm muted palette: cream sky (#efe2cc), sandy beige and rust stone (#b5835a), deep crimson and vermilion maple leaves (#c8231b, #8c1f14), near-black trunks. Soft atmospheric depth, fine brush texture, crisp clean edges, cinematic, ultra high resolution, no text.
```

---

## 1. Sky and far mountains → `sky.png`

Full picture, no background removal.

```
Wide 16:9 landscape background. A hazy warm cream-to-sand sky with soft horizontal cloud streaks and a gentle bright glow just left of centre (no visible sun disc). Two or three rows of distant tall, steep limestone karst towers, like the mountains of Guilin, fade into the haze, palest at the back, in beige and dusty ochre: taller towers in the centre and on the right, lower ones on the left. The bottom third dissolves into pale mist. Nothing in the foreground: no trees, no people, no buildings. Detailed painterly digital illustration, Japanese woodblock-print inspired, autumn. Warm muted palette: cream sky (#efe2cc), sandy beige and rust stone (#b5835a), deep crimson and vermilion maple leaves (#c8231b, #8c1f14), near-black trunks. Soft atmospheric depth, fine brush texture, crisp clean edges, cinematic, ultra high resolution, no text.
```

## 2. Valley and middle mountains → `valley.png`

```
Wide 16:9, the middle distance of an autumn karst valley, on a solid flat pure green (#00FF00) background with no shadow or gradient. Four or five steep limestone karst towers in warm grey and rust stone, with ledges, cracks and vertical streaks, stand across the middle and right, with small red maple trees clinging to their ledges. The sky behind and between the towers is only the flat green background. The bottom third is the valley floor: a pale winding river and a dense forest of red and orange maple treetops. No mist, no sky, no clouds. Detailed painterly digital illustration, Japanese woodblock-print inspired, autumn. Warm muted palette: cream sky (#efe2cc), sandy beige and rust stone (#b5835a), deep crimson and vermilion maple leaves (#c8231b, #8c1f14), near-black trunks. Soft atmospheric depth, fine brush texture, crisp clean edges, cinematic, ultra high resolution, no text.
```

## 3. Trees on the sides → `trees.png`

```
Wide 16:9, framing trees only, on a solid flat pure green (#00FF00) background with no shadow or gradient. Left side: a dark rocky cliff rises from the bottom-left corner, and a large gnarled Japanese maple grows from it, its near-black twisting trunk leaning inward and its branches, heavy with deep red and orange leaves, reaching across the top-left. Right side: a mass of dense crimson and orange maple crowns on dark rocks fills the right quarter from top to bottom. Along the bottom edge: low red undergrowth and grey boulders. The middle half of the image is empty green background. No mist. Detailed painterly digital illustration, Japanese woodblock-print inspired, autumn. Warm muted palette: cream sky (#efe2cc), sandy beige and rust stone (#b5835a), deep crimson and vermilion maple leaves (#c8231b, #8c1f14), near-black trunks. Soft atmospheric depth, fine brush texture, crisp clean edges, cinematic, ultra high resolution, no text.
```

## 4. Foreground branches → `branches.png`

These sit closest to the camera. The site blurs them, so ask for sharp edges.

```
Wide 16:9, close-up foreground branches only, on a solid flat pure green (#00FF00) background with no shadow or gradient. A thick dark maple branch enters from the top-left corner and another from the top-right corner, each with clusters of large, clearly shaped red Japanese maple leaves (seven pointed, serrated lobes), some turning orange. The middle and bottom of the image are only the green background. Sharp focus, crisp leaf edges. Detailed painterly digital illustration, Japanese woodblock-print inspired, autumn. Warm muted palette: cream sky (#efe2cc), sandy beige and rust stone (#b5835a), deep crimson and vermilion maple leaves (#c8231b, #8c1f14), near-black trunks. Soft atmospheric depth, fine brush texture, crisp clean edges, cinematic, ultra high resolution, no text.
```

## 5. Falling leaves → `leaf-1.png` to `leaf-4.png`

Square, one leaf per image. Run the prompt four times, changing the colour in the first line each time:
deep crimson, bright red, red-orange, and orange with a slightly curled tip.

```
Square image. A single Japanese maple leaf (Acer palmatum) in deep crimson, seen flat from above, with seven pointed serrated lobes and a short stem, centred with space around it, on a solid flat pure green (#00FF00) background with no shadow or gradient. Visible veins, slight colour variation toward the tips. Detailed painterly digital illustration, Japanese woodblock-print inspired, autumn. Warm muted palette: cream sky (#efe2cc), sandy beige and rust stone (#b5835a), deep crimson and vermilion maple leaves (#c8231b, #8c1f14), near-black trunks. Soft atmospheric depth, fine brush texture, crisp clean edges, cinematic, ultra high resolution, no text.
```

---

When they're in `art-src/`, tell me. I'll remove the backgrounds cleanly (no white or green
outline), place each piece at its depth in the 3D scene, and swap the falling leaves to these.
