import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        serif: ["var(--font-newsreader)", "Georgia", "serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        canvas: "#F6F6FC",
        surface: "#FFFFFF",
        ink: {
          DEFAULT: "#111827",
          muted: "#4B5563",
          subtle: "#6B7280",
        },
        aurora: {
          violet: "#7C3AED",
          indigo: "#6366F1",
          deep: "#1E1B4B",
          sky: "#0EA5E9",
          soft: "#EDE9FE",
          ink: "#6D28D9",
        },
        line: "#E5E7EB",
      },
      boxShadow: {
        bento: "0 4px 24px rgba(99, 102, 241, 0.06), 0 1px 2px rgba(17, 24, 39, 0.04)",
        pill: "0 2px 12px rgba(99, 102, 241, 0.07), 0 1px 2px rgba(17, 24, 39, 0.03)",
        focus: "0 0 0 3px rgba(124, 58, 237, 0.16)",
      },
    },
  },
  plugins: [],
};

export default config;
