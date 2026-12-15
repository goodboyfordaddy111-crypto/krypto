import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import {
  exchangeNpssoForAccessCode,
  exchangeAccessCodeForAuthTokens,
  exchangeRefreshTokenForAuthTokens,
  makeUniversalSearch,
  getProfileFromUserName,
  getUserTrophyProfileSummary
} from "psn-api";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

let authSession = null;
let expiresAt = 0;

async function getAuth() {
  const now = Date.now();
  if (authSession && now < expiresAt - 60_000) return authSession;

  if (authSession?.refreshToken) {
    try {
      const refreshed = await exchangeRefreshTokenForAuthTokens(authSession.refreshToken);
      authSession = refreshed;
      expiresAt = now + (refreshed.expiresIn || 3600) * 1000;
      return authSession;
    } catch {
      authSession = null;
    }
  }

  if (!process.env.NPSSO) throw new Error("Missing NPSSO on server.");
  const code = await exchangeNpssoForAccessCode(process.env.NPSSO);
  const tokens = await exchangeAccessCodeForAuthTokens(code);
  authSession = tokens;
  expiresAt = now + (tokens.expiresIn || 3600) * 1000;
  return authSession;
}

app.get("/api/psn", async (req, res) => {
  const query = String(req.query.username || "").trim();
  if (!query) return res.status(400).json({ error: "Username is required." });

  try {
    const auth = await getAuth();
    const search = await makeUniversalSearch(auth, query, "SocialAllAccounts");

    const candidates = [];
    for (const domain of search?.domainResponses || []) {
      for (const item of domain?.results || []) {
        const meta = item?.socialMetadata;
        if (meta?.accountId && meta?.onlineId) {
          if (!candidates.some((c) => c.accountId === meta.accountId)) {
            candidates.push(meta);
          }
        }
      }
    }

    if (!candidates.length) {
      return res.status(404).json({ error: "PSN profile not found." });
    }

    const exactHit =
      candidates.find((c) => c.onlineId.toLowerCase() === query.toLowerCase()) ||
      candidates[0];

    const [profileRes, trophySummary] = await Promise.all([
      getProfileFromUserName(auth, exactHit.onlineId).catch(() => null),
      getUserTrophyProfileSummary(auth, exactHit.accountId).catch(() => null)
    ]);

    const p = profileRes?.profile || {};
    res.json({
      accountId: exactHit.accountId,
      onlineId: exactHit.onlineId,
      avatarUrl: p.avatarUrls?.[0]?.avatarUrl || exactHit.avatarUrl || "",
      aboutMe: p.aboutMe || "",
      region: p.languagesUsed?.[0] || "",
      isPlus: Boolean(p.plus),
      primaryOnlineStatus: p.primaryOnlineStatus || "",
      presences: p.presences || [],
      trophySummary,
      candidates: candidates.map((c) => ({ onlineId: c.onlineId, accountId: c.accountId }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Lookup failed." });
  }
});

app.use(express.static(__dirname));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));

app.listen(PORT, () => console.log(`Running on ${PORT}`));
