// Cloudflare Turnstile on the page (the owner's decision #332). The site key is public and is read at build time.
// Without it (local development, demo builds), there is no widget, and the page sends no token.
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || "";
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let loading = null;
function loadScript() {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SCRIPT;
      s.async = true;
      s.onload = () => resolve(window.turnstile);
      s.onerror = () => reject(new Error("Turnstile did not load"));
      document.head.appendChild(s);
    });
  }
  return loading;
}

// Renders the widget into el. onToken gets each new token, and "" when one expires. Returns a reset function, since
// a token is good for one check only.
export async function mountTurnstile(el, onToken) {
  const turnstile = await loadScript();
  const id = turnstile.render(el, {
    sitekey: TURNSTILE_SITE_KEY,
    callback: (token) => onToken(token),
    "expired-callback": () => onToken(""),
    "error-callback": () => onToken(""),
  });
  return () => { onToken(""); turnstile.reset(id); };
}
