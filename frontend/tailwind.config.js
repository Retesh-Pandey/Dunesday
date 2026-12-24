/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0B0E11',
        panel: '#14191E',
        slateborder: '#293038',
        gold: '#D9A441',
        amber: '#F59E0B',
        cyan: '#38BDF8',
        danger: '#EF4444',
        safe: '#22C55E',
        inktext: '#E5E7EB',
      },
      fontFamily: {
        sans: ['"Fredoka"', '"Space Grotesk"', 'system-ui', 'sans-serif'],
        display: ['"Lilita One"', '"Chakra Petch"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
