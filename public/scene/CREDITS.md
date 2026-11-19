# Scene textures

One photograph is used in the 3D field scene, from Wikimedia Commons, resized
to display resolution.

| File | Source | Licence |
| --- | --- | --- |
| `sand-dry.jpg` | [In the Mojave desert, near Kelso, California — sand ripples](https://commons.wikimedia.org/wiki/File:In_the_Mojave_desert,_near_Kelso,_California_-_a_visit_to_the_Kelso_dunes_-_sand_ripples_(13843366605).jpg) | CC BY-SA 2.0 |

The CC BY-SA licence requires attribution wherever the texture is reused: keep
this file with it, or credit "Wikimedia Commons — see public/scene/CREDITS.md".

Everything else in the scenes is drawn in code, so no other licence applies:

- **Field soil** — `getSoilTexture` in `src/components/three/scene/textures.ts`
  draws the sandy ground: grain, small stones and faint wind ripples.
- **Potato leaves** — `getLeafTexture` draws the leaf card: base green, cell
  mottling, midrib, lateral veins with branchlets, dry specks and edge shading.
- **Node diagram** — the components board on the home page is a flat SVG
  (`src/components/site/NodeDiagram.tsx`), not a render.
