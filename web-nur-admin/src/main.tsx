import { createRoot } from "react-dom/client";

import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// Signal the boot fallback in index.html that the app took over the page.
try {
  (window as unknown as { __appMounted?: boolean }).__appMounted = true;
} catch {
  /* noop */
}
