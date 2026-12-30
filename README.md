<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/assets/brand/logo/washiwishy-logo-dark.svg">
  <img src="public/assets/brand/logo/washiwishy-logo.svg" alt="washiwishy" height="96">
</picture>

**Make a wish. Then make it real.**

A playful vision board app. Drop in pictures, cut out the good parts, and tape them down with washi tape.

**[Try it live](https://washiwishy.ship.fluin.io/)**. No account needed: boards are saved in your browser.

![Demo of washiwishy, starting from the landing page](public/assets/washiwishy-demo.gif)

## What you can do

- **Add pictures** by drag and drop, file picker or paste
- **Cut them out** with a freehand lasso, or crop to a rectangle or circle. The leftover scrap from a lasso cut stays on the board, ready to cut again
- **Tape them down** with five washi tape designs that repeat instead of stretching
- **Add words** as plain text, paper notes or magazine cutout letters
- **Arrange everything** with layers, rotation, multi-select, keyboard shortcuts and 100 steps of undo
- **Keep several boards**, saved automatically
- **Download** a board as a PNG, or as a PDF to print

Press `?` in the editor to see every shortcut.

## Built with

| Tool | Used for |
|---|---|
| [Angular 22](https://angular.dev) | Standalone components, signals, zoneless change detection |
| [Konva](https://konvajs.org) | Canvas rendering |
| [clipper2-ts](https://www.npmjs.com/package/clipper2-ts) | Polygon math for cuts |
| SCSS | Design tokens and styles |
| [Vitest](https://vitest.dev) | Unit tests |

## Run it locally

You need Node.js 22.22.3 or newer in version 22, 24.15 or newer in version 24, or 26 and up.

```bash
git clone https://github.com/sjtrimble/washiwishy.git
cd washiwishy
npm install
npm start
```

Then open http://localhost:4200. The shared components are on show at http://localhost:4200/ui, in development only.

| Command | What it does |
|---|---|
| `npm run build` | Production build |
| `npm run test:ci` | Unit tests, once |
| `npm run lint` | ESLint |
| `npm run format:check` | Check formatting |

## How it was made

Designed and built by [Stefanie Fluin](https://stefaniefluin.com), with [Claude Code](https://claude.com/claude-code) as a coding partner.

## License

Copyright © 2026 Stefanie Fluin. All rights reserved. You are welcome to read the code, but please ask before reusing it.

The fonts in `public/assets/fonts` belong to their authors and keep their own licenses, which are included beside them.
