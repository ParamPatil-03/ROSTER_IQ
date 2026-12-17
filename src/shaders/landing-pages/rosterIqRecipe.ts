"use client";

import {
  GEIST,
  INSTRUMENT_SERIF,
  NEWSREADER,
  type PageFont,
  type PageTypographyRecipe,
} from "./pageTypography";

const BRICOLAGE: PageFont = {
  value: "bricolage",
  label: "Bricolage Grotesque",
  stack: "'Bricolage Grotesque', system-ui, sans-serif",
};

const ARCHIVO: PageFont = {
  value: "archivo",
  label: "Archivo",
  stack: "'Archivo', system-ui, sans-serif",
};

const n = (value: number) => Number(value.toFixed(3));
const px = (value: number) => `${n(value)}px`;

export const ROSTER_IQ_TYPOGRAPHY: PageTypographyRecipe = {
  headingFonts: [BRICOLAGE, INSTRUMENT_SERIF, GEIST, NEWSREADER],
  bodyFonts: [ARCHIVO, GEIST, NEWSREADER, INSTRUMENT_SERIF],
  headingWeights: ["400", "500", "600", "700"],
  headingWeight: "600",
  bodyWeights: ["300", "400", "500", "600"],
  bodyWeight: "400",
  primaryColor: "#e0231c",
  headingSize: [30, 48, 72],
  bodySize: [14, 17, 22],
  headingLetterSpacing: [-0.06, -0.015, 0.08],
  css: (type) => `
:root {
  --vermilion: ${type.primary};
  --ember: ${type.retone("#ff5a3c")};
}
body { font-family: ${type.body}; font-weight: ${type.bodyWeight}; }
h1:not(.jp), h2:not(.jp), h3:not(.jp), .display:not(.jp), .num {
  font-family: ${type.heading};
  font-weight: ${type.headingWeight};
}
.display { letter-spacing: ${type.headingLetterSpacing}em; }
.h-hero { font-size: clamp(26px, 3.1vw, ${px(type.headingSize)}); }
.h-sec { font-size: clamp(30px, 4vw, ${px((type.headingSize * 60) / 48)}); }
.body-lg { font-size: clamp(15px, 1.08vw, ${px(type.bodySize)}); }
.body { font-size: ${px(Math.max(13, type.bodySize - 2))}; }
`,
};
