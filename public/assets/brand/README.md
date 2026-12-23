# washiwishy: wishing star assets

| Folder | Use it for |
|---|---|
| `logo/` | Main logo and wordmark. `-dark` files are for dark backgrounds |
| `mark/` | Star and tape without the name |
| `one-color/` | Stamps, stickers, packaging, single-ink printing |
| `icons/` | Browser tab, phone home screen, app stores |
| `social/` | Preview image when someone shares a link |

SVG is best for the website and printing. PNGs have transparent backgrounds, except the app store, Apple, maskable and share images.

## Add to Angular

1. Copy `icons/`, `logo/` and `social/` into `public/`.
2. Delete the default `public/favicon.ico`.
3. Replace the favicon line in `src/index.html` with:

```html
<link rel="icon" href="/icons/favicon.ico" sizes="32x32">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/icons/site.webmanifest">
<meta name="theme-color" content="#7C5CE6">
<meta property="og:title" content="washiwishy">
<meta property="og:image" content="https://YOUR-DOMAIN/social/share-image.png">
```

4. In the header:

```html
<a routerLink="/"><img src="/logo/washiwishy-logo.svg" alt="washiwishy" height="40"></a>
```

## Colors

```scss
:root {
  --ww-ink: #33214F;
  --ww-violet: #7C5CE6;
  --ww-star: #FFC83D;
  --ww-cheek: #FF9B6B;
  --ww-lilac: #E9E2FF;
  --ww-night: #241638;
}
```

Star yellow is too light for text on white. Use ink for text.

## Logo tips

- Below about 120 px wide, use the star icon instead of the full logo.
- Leave clear space around the logo of at least one small i-star.
- Do not stretch it, tilt it or add effects.

Lettering is based on Fredoka, an open-licensed font on Google Fonts, and is converted to shapes.
