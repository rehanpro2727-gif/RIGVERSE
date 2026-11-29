/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        rigverse: {
          bg: '#050705',
          muted: '#A6ADA3',
          panel: '#0B100B',
          elevated: '#111811',
          'neon-cyan': '#A5FF00',
          'neon-violet': '#75E600',
          'neon-pink': '#A5FF00',
          'neon-amber': '#75E600',
        },
        // DEFAULT keeps Tailwind's built-in shades (green-500, red-900, ...) intact
        // while allowing bare utilities such as bg-green/10 used in globals.css.
        green: { DEFAULT: '#00e676' },
        amber: { DEFAULT: '#ffb800' },
        rose: { DEFAULT: '#ff3b3b' },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
