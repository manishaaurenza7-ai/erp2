import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: "#faf3fb", 100: "#f2e0f5", 200: "#e4bfe9", 500: "#a0209f", 600: "#8a0f8a", 700: "#7a0a7c", 800: "#5c0760", 900: "#3f0442" },
        pink: { brand: "#e85cc8" },
      },
    },
  },
  plugins: [],
};
export default config;
