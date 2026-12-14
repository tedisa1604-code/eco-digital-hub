import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#087C69", dark: "#06604F", light: "#DDF5ED" },
        navy: "#102A43", gold: "#E9B44C", canvas: "#F6F8FA", body: "#475569",
      },
      fontFamily: { sans: ["Poppins", "Noto Sans Ethiopic", "ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"] },
    },
  },
  plugins: [],
} satisfies Config;
