/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./telecommande.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        rond: ['"M PLUS Rounded 1c"', "Inter", "sans-serif"],
        "serif-ed": ['"Instrument Serif"', "Georgia", "serif"],
        led: ["Doto", "Inter", "monospace"],
      },
      colors: {
        marine: "#1B2A5C",
        encre: "#1B2230",
      },
      fontSize: {
        // Règle du projet : rien sous 17 px.
        xs: ["17px", "22px"],
        sm: ["18px", "24px"],
        base: ["20px", "26px"],
        lg: ["22px", "28px"],
        xl: ["24px", "30px"],
      },
    },
  },
  plugins: [],
};
