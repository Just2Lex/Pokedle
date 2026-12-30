# CSS import fix

The Google Fonts stylesheet is intentionally loaded from `src/app/layout.tsx` using `<link>` tags in the document head.

`src/app/globals.css` now contains only the Tailwind import at the very beginning of the file. Do not paste a Markdown-formatted link (`[label](URL)`) into CSS and do not add `@import` after CSS rules. This prevents PostCSS from failing with the `@import rules must precede all rules` error.
