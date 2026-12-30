// Writes dist/tokens.css from the compiled tokens, so the CSS and the TS export can't disagree, and
// dist/icons/<name>.svg from the compiled icon set, for apps that want the files (the host tool's
// app shell, a README). Copies base.css, with the early component styles (src/nav-styles.ts) added at
// its end, and the Saira font files next to them. Runs after tsc in
// `npm run build`, from the repo root.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { iconSvg, icons } from "../dist/icons.js";
import { earlyStyles } from "../dist/nav-styles.js";
import { tierStyles } from "../dist/tiers.js";
import { tokensCss } from "../dist/tokens.js";

writeFileSync("dist/tokens.css", tokensCss());
mkdirSync("dist/icons");
for (const name of Object.keys(icons))
  writeFileSync(`dist/icons/${name}.svg`, `${iconSvg(name)}\n`);
writeFileSync(
  "dist/base.css",
  `${readFileSync("src/base.css", "utf8")}\n/* The header components, so they look right before their scripts load (src/nav-styles.ts). */\n${earlyStyles}\n\n/* Tier colours on anything with data-tier (src/tiers.ts). */\n${tierStyles}\n`,
);
cpSync("src/fonts", "dist/fonts", { recursive: true });
