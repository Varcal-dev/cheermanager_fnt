import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// TST-01: lint con las reglas de Next. Los hallazgos que ya existian (usos de `any`, variables sin uso) son AVISOS y
// la CI limita su numero (--max-warnings en .github/workflows/ci.yml): no se puede añadir ninguno nuevo, solo bajarlos.
const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", "node_modules/**", "public/**", "next-env.d.ts", "tailwind.config.ts"] },
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      // Comillas y apostrofos en textos JSX en español: React los muestra bien, solo era ruido.
      "react/no-unescaped-entities": "off",
      // Next 16 trae reglas nuevas (React Compiler) que no existian al hacer el lint de TST-01 y marcan ~130 usos
      // normales de useEffect. Se apagan para no mezclar esta actualizacion con una reescritura de hooks; es deuda
      // a revisar por separado. La navegacion con window.location es deliberada (recarga completa tras 401/403).
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-hooks/purity": "off",
      "@next/next/no-location-assign-relative-destination": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
];

export default config;
