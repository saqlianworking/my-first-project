import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{ts,tsx,js,jsx,html}",
    "./theme/**/*.liquid",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
