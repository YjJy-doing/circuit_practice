import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0f1115",
        panel: "#171a21",
        border: "#2b2f3a",
        accent: "#f6c344",
        success: "#5fca8a",
        danger: "#f17178"
      }
    }
  },
  plugins: []
};

export default config;
