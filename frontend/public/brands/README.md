# Brand Assets Directory

This directory stores client-specific, isolated brand assets.

```
public/brands/
├── [brand-id]/
│   ├── logos/
│   │   ├── logo.svg          # Primary logo (for light backgrounds)
│   │   ├── logo-light.svg    # Light / Inverted logo (for dark surfaces/footer)
│   │   └── logo-mark.svg     # Standalone emblem / monogram
│   ├── favicons/
│   │   ├── favicon.ico
│   │   └── favicon.svg
│   └── images/
│       ├── hero-banner.jpg
│       └── collections/
```

### Adding or Replacing a Brand's Assets:
1. Create a folder with your client's slug (e.g. `public/brands/client-name/`).
2. Add the SVG logos and favicons matching the paths in `src/theme/brands/[client-name].theme.ts`.
3. The application will load the brand's assets automatically based on the active theme config.
