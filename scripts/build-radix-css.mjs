/**
 * Writes app/radix.css, Radix Themes' component and utility CSS trimmed to
 * what the app uses. Run with `npm run radix:css`; the build runs it too. See
 * scripts/lib/radix-css.mjs.
 */
import { writeRadixCss } from "./lib/radix-css.mjs";

console.log(`app/radix.css: ${(writeRadixCss() / 1024).toFixed(0)} KB`);
