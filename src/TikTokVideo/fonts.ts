import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

// Font is bundled in /public so renders never depend on an external font CDN.
// To use another font: drop the file into public/fonts and change the values below.
export const fontFamily = "Montserrat";

loadFont({
  family: fontFamily,
  url: staticFile("fonts/Montserrat-Variable.ttf"),
  weight: "100 900",
  format: "truetype",
}).catch((err) => {
  console.error("Failed to load font", err);
});
