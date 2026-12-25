import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Every dark is warmed with a little red, as if lit from the table.
      colors: {
        night: "#0c0809",
        soot: "#140e0f",
        char: "#1e1617",
        ash: "#2d2223",
        seam: "#44363a",
        wine: "#4c0a18",
        crimson: "#b01932",
        ember: "#e0354f",
        gold: "#c39a55",
        brass: "#83683a",
        ivory: "#f3ead9",
        bone: "#cdbfa9",
        smoke: "#a3948b",
        verdigris: "#6fae90",
      },
      fontFamily: {
        display: [
          // Quoted, because a bare name may not have a word that starts with a digit.
          '"Bodoni Moda Variable"',
          '"Bodoni 72"',
          "Didot",
          '"Times New Roman"',
          "serif",
        ],
        sans: ['"DM Sans Variable"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
