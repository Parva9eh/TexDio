import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import App from "./App.jsx";
import ShareView from "./components/ShareView.jsx";
import { ThemeProvider } from "./utils/theme.jsx";
import "./styles/global.css";

function getShareToken() {
  const match = window.location.pathname.match(/^\/share\/([a-f0-9]+)$/);
  return match?.[1] ?? null;
}

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

const shareToken = getShareToken();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ThemeProvider>
      {shareToken ? <ShareView token={shareToken} /> : <App />}
    </ThemeProvider>
    <Analytics />
  </StrictMode>
);
