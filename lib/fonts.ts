export interface FontOption {
  family: string;
  label: string;
  category: 'Serif & Luxury' | 'Script & Calligraphy' | 'Sans-Serif & Modern' | 'Display & Editorial';
}

export const ALL_FONTS: FontOption[] = [
  // --- Serif & Luxury ---
  { family: 'Cormorant Garamond', label: 'Cormorant Garamond (Editorial Serif)', category: 'Serif & Luxury' },
  { family: 'Playfair Display', label: 'Playfair Display (High Contrast)', category: 'Serif & Luxury' },
  { family: 'Bodoni Moda', label: 'Bodoni Moda (Vogue Luxury)', category: 'Serif & Luxury' },
  { family: 'Cinzel', label: 'Cinzel (Classical Roman)', category: 'Serif & Luxury' },
  { family: 'Prata', label: 'Prata (Didone Elegance)', category: 'Serif & Luxury' },
  { family: 'Marcellus', label: 'Marcellus (Sculpted Trajan)', category: 'Serif & Luxury' },
  { family: 'Lora', label: 'Lora (Contemporary Serif)', category: 'Serif & Luxury' },
  { family: 'EB Garamond', label: 'EB Garamond (Classic Renaissance)', category: 'Serif & Luxury' },
  { family: 'Merriweather', label: 'Merriweather (Warm Serif)', category: 'Serif & Luxury' },
  { family: 'Libre Baskerville', label: 'Libre Baskerville (Traditional Book)', category: 'Serif & Luxury' },
  { family: 'DM Serif Display', label: 'DM Serif Display (Poster Serif)', category: 'Serif & Luxury' },
  { family: 'Spectral', label: 'Spectral (Literary Serif)', category: 'Serif & Luxury' },
  { family: 'Castoro', label: 'Castoro (Classic Venetian)', category: 'Serif & Luxury' },
  { family: 'Vollkorn', label: 'Vollkorn (Quietly Confident)', category: 'Serif & Luxury' },
  { family: 'Oranienbaum', label: 'Oranienbaum (Antiqua Style)', category: 'Serif & Luxury' },
  { family: 'Abril Fatface', label: 'Abril Fatface (Bold Didone)', category: 'Serif & Luxury' },
  { family: 'Cinzel Decorative', label: 'Cinzel Decorative (Ornate Titling)', category: 'Serif & Luxury' },

  // --- Script & Calligraphy ---
  { family: 'Alex Brush', label: 'Alex Brush (Fluid Calligraphy)', category: 'Script & Calligraphy' },
  { family: 'Great Vibes', label: 'Great Vibes (Flowing Signature)', category: 'Script & Calligraphy' },
  { family: 'Allura', label: 'Allura (Soft Invitation Script)', category: 'Script & Calligraphy' },
  { family: 'Dancing Script', label: 'Dancing Script (Playful Casual)', category: 'Script & Calligraphy' },
  { family: 'Pinyon Script', label: 'Pinyon Script (Victorian Formal)', category: 'Script & Calligraphy' },
  { family: 'Parisienne', label: 'Parisienne (French Romance)', category: 'Script & Calligraphy' },
  { family: 'Sacramento', label: 'Sacramento (Monoline Casual)', category: 'Script & Calligraphy' },
  { family: 'Tangerine', label: 'Tangerine (Delicate Chancery)', category: 'Script & Calligraphy' },
  { family: 'Rochester', label: 'Rochester (Early Victorian)', category: 'Script & Calligraphy' },
  { family: 'Satisfy', label: 'Satisfy (Brush Script)', category: 'Script & Calligraphy' },
  { family: 'WindSong', label: 'WindSong (Elongated Calligraphy)', category: 'Script & Calligraphy' },
  { family: 'MonteCarlo', label: 'MonteCarlo (Charming Cursive)', category: 'Script & Calligraphy' },
  { family: 'Monsieur La Doulaise', label: 'Monsieur La Doulaise (Vintage Swashes)', category: 'Script & Calligraphy' },
  { family: 'Arizonia', label: 'Arizonia (Sign Painting Script)', category: 'Script & Calligraphy' },
  { family: 'Marck Script', label: 'Marck Script (Modern Cursive)', category: 'Script & Calligraphy' },
  { family: 'Herr Von Muellerhoff', label: 'Herr Von Muellerhoff (Calligraphic Flourish)', category: 'Script & Calligraphy' },
  { family: 'Italianno', label: 'Italianno (Slender Italian Hand)', category: 'Script & Calligraphy' },

  // --- Sans-Serif & Modern ---
  { family: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (Clean Geometric)', category: 'Sans-Serif & Modern' },
  { family: 'DM Sans', label: 'DM Sans (Low-Contrast Modern)', category: 'Sans-Serif & Modern' },
  { family: 'Montserrat', label: 'Montserrat (Urban Modernist)', category: 'Sans-Serif & Modern' },
  { family: 'Inter', label: 'Inter (Precision Neutral)', category: 'Sans-Serif & Modern' },
  { family: 'Lato', label: 'Lato (Humanist Warmth)', category: 'Sans-Serif & Modern' },
  { family: 'Raleway', label: 'Raleway (Elegant Thin/Bold)', category: 'Sans-Serif & Modern' },
  { family: 'Poppins', label: 'Poppins (Geometric Round)', category: 'Sans-Serif & Modern' },
  { family: 'Roboto', label: 'Roboto (Neo-Grotesque)', category: 'Sans-Serif & Modern' },
  { family: 'Open Sans', label: 'Open Sans (Neutral Legible)', category: 'Sans-Serif & Modern' },
  { family: 'Nunito', label: 'Nunito (Friendly Rounded)', category: 'Sans-Serif & Modern' },
  { family: 'Work Sans', label: 'Work Sans (Optimized Screen)', category: 'Sans-Serif & Modern' },
  { family: 'Oswald', label: 'Oswald (Condensed Gothic)', category: 'Sans-Serif & Modern' },
  { family: 'Quicksand', label: 'Quicksand (Minimalist Soft)', category: 'Sans-Serif & Modern' },
  { family: 'Urbanist', label: 'Urbanist (Ultra-clean Grotesk)', category: 'Sans-Serif & Modern' },
  { family: 'Jost', label: 'Jost (Futura Inspired)', category: 'Sans-Serif & Modern' },
  { family: 'Outfit', label: 'Outfit (Modern Studio)', category: 'Sans-Serif & Modern' },
  { family: 'Cabin', label: 'Cabin (Humanist Sans)', category: 'Sans-Serif & Modern' },
  { family: 'Manrope', label: 'Manrope (Modern Semi-condensed)', category: 'Sans-Serif & Modern' },
  { family: 'Syne', label: 'Syne (Avant-Garde Art)', category: 'Sans-Serif & Modern' },
  { family: 'Space Grotesk', label: 'Space Grotesk (Tech Editorial)', category: 'Sans-Serif & Modern' },
];

export const FONT_WEIGHTS = [
  { value: '300', label: 'Light 300' },
  { value: '400', label: 'Regular 400' },
  { value: '500', label: 'Medium 500' },
  { value: '600', label: 'SemiBold 600' },
  { value: '700', label: 'Bold 700' },
  { value: '800', label: 'ExtraBold 800' },
];

export const FONT_SIZES = [
  8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72,
];

export const LUXURY_COLORS = [
  { label: 'Studio Obsidian', value: '#111827' },
  { label: 'Studio Green', value: '#2C8567' },
  { label: 'Deep Forest', value: '#1b5643' },
  { label: 'Dark Charcoal', value: '#1F1C1B' },
  { label: 'Deep Neutral', value: '#2B2725' },
  { label: 'Muted Brown', value: '#4A4441' },
  { label: 'Warm Sand', value: '#8C827C' },
  { label: 'Pure White', value: '#FFFFFF' },
  { label: 'Champagne Gold', value: '#C5A880' },
  { label: 'Golden Bronze', value: '#9A7B4F' },
  { label: 'Classic Black', value: '#000000' },
];

// Dynamically load any Google Font on demand into the document head
export function ensureGoogleFontLoaded(family: string) {
  if (typeof document === 'undefined' || !family) return;
  const fontId = `google-font-${family.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  if (document.getElementById(fontId)) return;

  const link = document.createElement('link');
  link.id = fontId;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:ital,wght@0,300..800;1,300..800&display=swap`;
  document.head.appendChild(link);
}
