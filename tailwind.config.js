/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0f172a", soft: "#334155", mute: "#64748b" },
        // strategic play accents
        vantage: "#7c3aed",
        smartalloc: "#0891b2",
        nova: "#e11d48",
        panel: "#ffffff",
        canvas: "#f1f5f9",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
