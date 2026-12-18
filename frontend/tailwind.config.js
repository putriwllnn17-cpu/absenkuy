/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        pln: {
          blue: "#00549B",
          "blue-dark": "#003B70",
          "blue-light": "#0A66C2",
          sky: "#E6F2FA",
          yellow: "#FFD100",
          "yellow-dark": "#E6BC00",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};
