/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: "#1A73E8",
        accent: "#F5A623",
        success: "#34C759",
        danger: "#FF3B30",
        "text-primary": "#FFFFFF",
        "text-secondary": "#A0A0B0",
        border: "#3A3A50",
        overlay: "rgba(28, 28, 46, 0.85)",
      },
      fontFamily: {
        body: ["SpaceGrotesk-Regular"],
        "body-medium": ["SpaceGrotesk-Medium"],
        "body-semibold": ["SpaceGrotesk-SemiBold"],
        "body-bold": ["SpaceGrotesk-Bold"],
        heading: ["Poppins-SemiBold"],
        "heading-bold": ["Poppins-Bold"],
      },
      boxShadow: {
        card: "0 10px 30px rgba(0, 0, 0, 0.25)",
      },
    },
  },
  plugins: [],
};