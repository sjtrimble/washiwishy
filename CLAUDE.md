# washiwishy

A playful vision board app with washi tape, lasso cutouts and printed boards. The full build plan is in `PLAN.md`, which is private and not in this repository.

## Rules

- Do one `PLAN.md` step at a time. Do not start the next step or build ahead.
- No new dependency without saying why.
- Keep geometry and board logic in pure, tested functions, separate from components and Konva.
- Never put secrets in the frontend. Anything in `src/` is public.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Dev server at http://localhost:4200 |
| `npm run build` | Production build |
| `npm test` | Unit tests, watching for changes |
| `npm run test:ci` | Unit tests, once |
| `npm run lint` | ESLint |
| `npm run format` | Format with Prettier |
| `npm run format:check` | Check formatting only |

Before calling a step done, run `lint`, `format:check`, `test:ci` and `build`.

## Folders

| Folder | Holds | May import from |
|---|---|---|
| `src/app/core/models` | Shared types | nothing else in the app |
| `src/app/core/services` | App-wide services | `core` |
| `src/app/shared/ui` | Reusable components with no board knowledge | `core`, `shared` |
| `src/app/features/*` | One folder per screen or area. Features do not import each other | `core`, `shared` |
| `src/styles` | All SCSS except `shared/ui`. See Styles below | |

## Conventions

- Standalone components, signals, zoneless change detection, SCSS. No NgModules, no SSR.
- Component templates always live in their own `.html` file (`templateUrl`), however short. Test host components in `*.spec.ts` may stay inline.
- Use the tokens in `src/styles/helpers/_tokens.scss` instead of hard-coded colors, spacing or timing.
- Look: light, friendly, crafty paper. Controls stay quiet so the board stands out.
- Show every shared component on `/ui`. That page is development-only: production builds replace `dev.routes.ts` with `dev.routes.prod.ts`.
- Tests sit next to the code as `*.spec.ts` and run on Vitest.

## Styles

Styles never go inside a `.ts` file. Where they go depends on the component, and ESLint enforces it:

- **`shared/ui`:** foundational building blocks. Each keeps its own `.scss` file beside it (`styleUrl`).
- **Everything else,** including all of `features` and the app shell: styles go in `src/styles`. These components have no `styles` or `styleUrl`.

The `src/styles` structure is based on [How to Structure SCSS in an Angular App](https://dev.to/stefaniefluin/how-to-structure-scss-in-an-angular-app-3376).

| Folder | Holds |
|---|---|
| `helpers` | Design tokens, and mixins when needed |
| `base` | Reset, page layout, typography |
| `modules` | Pieces of the app shell and features, one file each: header, board view, zoom controls |
| `pages` | Styles for one page only. Use sparingly |

- Each folder has a directory file, such as `modules/_modules-dir.scss`. Add every new stylesheet to it.
- `styles.scss` loads the directory files in this order: helpers, base, modules, pages.
- Before adding a stylesheet, check whether a `shared/ui` component or existing module already covers it.
- Styles in `src/styles` are global, so nest a component's rules under its selector, such as `app-zoom-controls { ... }`. Use `>` where a rule must not reach projected content.
- `ng generate component` creates no stylesheet by default. For `shared/ui`, add `--style=scss`.
- Use `@use`, not `@import`, which Sass has deprecated.

## Key decisions

| Decision | Choice | Why |
|---|---|---|
| Framework | Latest stable Angular (22 or newer), standalone, signals, SCSS | Current defaults, no legacy patterns |
| Board rendering | Konva, wrapped in our own service | Has drag, resize, rotate, layers and clipping. Using it directly avoids waiting on an Angular wrapper to support each new Angular version |
| Cropping | Non-destructive shapes over the original image | Allows undo and repeat cuts, and keeps full resolution for print |
| Shape math | `clipper2-ts`, pinned to an exact version | Cutout = intersection, scrap = difference. `polygon-clipping` is no longer maintained and crashed on some cuts |
| Local saving | IndexedDB | Handles image files. localStorage is too small |
| Backend | Supabase (database, auth, storage, functions) | One service covers all four |
| Payments | Stripe Checkout | Card details never touch the app |
| Printing | Prodigi first, behind an adapter | Has a print API and is known for wall art. The adapter lets you switch |

### Fixed board sizes, decided now

Each board gets a print shape when it is created. If boards can be any shape, printing later means cropping people's finished work.

| Preset | Ratio | Print sizes |
|---|---|---|
| Landscape (default) | 4:3 | 16x12, 24x18 in |
| Portrait | 3:4 | 12x16, 18x24 in |
| Square | 1:1 | 12x12, 20x20 in |

Confirm these against the printer's real catalog before Step 15.

## Data model

```ts
interface Board {
  id: string;
  schemaVersion: number;
  name: string;
  preset: 'portrait' | 'landscape' | 'square';
  width: number;          // logical board units, not screen pixels
  height: number;
  background: Background;
  items: BoardItem[];     // array order IS the layer order, last = front
  createdAt: string;
  updatedAt: string;
}

type Background =
  | { kind: 'color'; value: string }
  | { kind: 'pattern'; patternId: string };

interface BaseItem {
  id: string;
  x: number; y: number;
  width: number; height: number;
  rotation: number;
}

interface ImageItem extends BaseItem {
  kind: 'image';
  assetId: string;
  region: MultiPolygon | null;  // visible part, 0-1 image coordinates. null = whole image
  isScrap: boolean;
  paperBorder: boolean;   // white edge, like a magazine clipping. Cutouts only
}

interface TapeItem extends BaseItem {
  kind: 'tape';
  tapeId: string;         // a design in the tape registry, tape-designs.ts
}

interface TextItem extends BaseItem {
  kind: 'text';
  text: string;
  style: 'plain' | 'note' | 'magazine';
  font: string;           // a font in the registry, text-styles.ts. Only plain text shows it
  color: string;          // letters in plain text, paper in a note
  backgroundColor?: string;  // box behind plain text. Left out when there is none
  fontSize: number;       // board units. Line breaks follow from it and the width
  seed: number;           // picks the look of a magazine cutout. Only Shuffle changes it
}

type BoardItem = ImageItem | TapeItem | TextItem;

interface Asset {
  id: string;
  source: 'upload' | 'paste' | 'url' | 'unsplash';  // decides if it can be printed
  pixelWidth: number;
  pixelHeight: number;
  storagePath?: string;    // uploads and URL imports
  remoteUrl?: string;      // Unsplash photos stay hotlinked
  sourcePageUrl?: string;
  photographerName?: string;
  photographerUrl?: string;
}
```

### How the lasso works

1. The user draws a closed shape over a selected image.
2. The shape is converted to 0-1 image coordinates, undoing the item's position, scale and rotation.
3. The image is replaced by two items that share the same asset:
   - **Cutout:** current region ∩ lasso shape
   - **Scrap:** current region − lasso shape
4. Both keep the original's position, so nothing jumps. The cutout is selected, ready to move.
5. The user can delete the scrap, or lasso either piece again. The same math handles every later cut.
