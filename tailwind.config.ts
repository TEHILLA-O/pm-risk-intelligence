import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f3efe6",
        card: "#fffcf8",
        ink: {
          DEFAULT: "#1c1915",
          soft: "#4a433c",
          faint: "#756c63",
        },
        copper: {
          DEFAULT: "#9a5418",
          deep: "#6e3b10",
        },
        line: "rgba(28, 25, 21, 0.10)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-display)", "ui-serif", "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 1px 1px rgba(28, 25, 21, 0.04), 0 16px 40px rgba(28, 25, 21, 0.05)",
      },
      borderRadius: {
        card: "18px",
      },
    },
  },
  plugins: [],
};

export default config;
