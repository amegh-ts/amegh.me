import { mountLobby } from "./game/client/lobby-client.js";

const SITE = "https://amegh.me";

// Production: the Worker on this same origin serves /lobby/ws.
// Dev (vite): demo mode with simulated visitors, unless VITE_LOBBY_WS_URL is set
// (e.g. ws://localhost:8787/lobby/ws while `pnpm dev:worker` runs).
const sameOrigin = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/lobby/ws`;
const wsUrl = import.meta.env.VITE_LOBBY_WS_URL || (import.meta.env.PROD ? sameOrigin : undefined);

mountLobby(document.getElementById("app"), { wsUrl, siteUrl: SITE, exitHref: SITE });
