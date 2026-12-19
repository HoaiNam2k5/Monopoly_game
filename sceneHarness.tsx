// Visual regression fixture, excluded from the public game entry.
import { createRoot } from "react-dom/client";
import "@fontsource-variable/nunito";
import "./site.css";
import "./comic.css";
import Demo from "./Demo";
import "./gameComic.css";
import "./match.css";
import "./hex.css";
import "./closet.css";
document.getElementById("boot")?.remove();
createRoot(document.getElementById("root")!).render(<Demo />);
