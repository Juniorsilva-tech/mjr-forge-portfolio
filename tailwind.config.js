/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#05060b',
        panel: '#0b0d16',
        panel2: '#11141f',
        paper: '#eef1f8',
        paper2: '#c6ccdb',
        muted: '#959db3',
        dim: '#6c7489',
        accent: '#ff7a3d',
        accent2: '#ffb38a',
        gold: '#e3bd6a',
        stone: '#efece6',
        violet: '#8b7dff',
        cyan: '#6fe3ff',
      },
      fontFamily: {
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
