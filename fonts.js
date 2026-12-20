// Title/subtitle font pairings for the printed labels. All OFL, served by Fontsource on jsDelivr.
// spacing = letter spacing as a fraction of font size; upper = draw in capitals.
const face = (family, pkg, weight, fallback, spacing = 0, upper = false) => ({ family, pkg, weight, fallback, spacing, upper });
const serif = 'Georgia, serif', sans = 'system-ui, sans-serif', mono = 'ui-monospace, monospace';

export const fontPairs = {
  bebas: { name: 'Bebas', title: face('Bebas Neue', 'bebas-neue@5.3.1', 400, sans, 0.08, true), sub: face('IBM Plex Mono', 'ibm-plex-mono@5.3.2', 400, mono) },
  cormorant: { name: 'Cormorant', title: face('Cormorant Garamond', 'cormorant-garamond@5.3.1', 500, serif, 0.1, true), sub: face('Montserrat', 'montserrat@5.3.1', 500, sans, 0.18, true) },
  dmserif: { name: 'DM Serif', title: face('DM Serif Display', 'dm-serif-display@5.3.1', 400, serif, 0.03, true), sub: face('DM Sans', 'dm-sans@5.3.1', 400, sans) },
  geist: { name: 'Geist', title: face('Geist Serif', 'geist-serif@5.2.2', 400, serif, 0.04, true), sub: face('Geist Sans', 'geist-sans@5.3.1', 400, sans) },
  iosevka: { name: 'Iosevka', title: face('Iosevka Curly Slab', 'iosevka-curly-slab@5.3.1', 600, mono, 0.04, true), sub: face('Iosevka Charon', 'iosevka-charon@5.3.1', 400, sans) },
  josefin: { name: 'Josefin', title: face('Josefin Sans', 'josefin-sans@5.3.1', 600, sans, 0.14, true), sub: face('Lato', 'lato@5.3.1', 400, sans) },
  playfair: { name: 'Playfair', title: face('Playfair Display', 'playfair-display@5.3.1', 700, serif, 0.06, true), sub: face('Inter', 'inter@5.3.2', 400, sans) },
  space: { name: 'Space', title: face('Space Grotesk', 'space-grotesk@5.3.1', 600, sans, 0.06, true), sub: face('Space Mono', 'space-mono@5.3.1', 400, mono) },
};

export const cssFont = (f, px) => `${f.weight} ${px}px "${f.family}", ${f.fallback}`;

// Add every pairing's @font-face rules; browsers only download a font file once text uses it.
export function linkFonts() {
  const pkgs = new Set(Object.values(fontPairs).flatMap((p) => [p.title, p.sub]).map((f) => `${f.pkg}/${f.weight}.css`));
  for (const path of pkgs) {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/npm/@fontsource/' + path }));
  }
}
