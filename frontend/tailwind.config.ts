import type { Config } from "tailwindcss";

const configuracionTailwind: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/componentes/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        marino: "#0F2A4A",
        dorado: "#D97706",
      },
    },
  },
  plugins: [],
};

export default configuracionTailwind;
