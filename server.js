import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import {
  exchangeNpssoForAccessCode,
  exchangeAccessCodeForAuthTokens,
  makeUniversalSearch,
  getProfileFromUserName,
  getUserTrophyProfileSummary
} from "psn-api";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.get("/api/psn", async (req, res) => {
  const username = String(req.query.username || "").trim();
  if (!username) return res.status(400).json({ error: "Username is required." });
  if (!process.env.NPSSO) return res.status(500).json({ error: "Missing NPSSO on server." });

  try {
    const code = await exchangeNpssoForAccessCode(process.env.NPSSO);
    const auth = await exchangeAccessCodeForAuthTokens(code);
    const search = await makeUniversalSearch(auth, username, "SocialAllAccounts");
    const hit = search?.domainResponses?.[0]?.results?.[0]?.socialMetadata;

    if (!hit?.accountId) {
      return res.status(404).json({ error: "PSN profile not found." });
    }

    const [profileRes, trophySummary] = await Promise.all([
      getProfileFromUserName(auth, hit.onlineId).catch(() => null),
      getUserTrophyProfileSummary(auth, hit.accountId).catch(() => null)
    ]);

    const p = profileRes?.profile || {};
    res.json({
      accountId: hit.accountId,
      onlineId: hit.onlineId,
      avatarUrl: p.avatarUrls?.[0]?.avatarUrl || hit.avatarUrl || "",
      aboutMe: p.aboutMe || "",
      region: p.languagesUsed?.[0] || "",
      isPlus: Boolean(p.plus),
      primaryOnlineStatus: p.primaryOnlineStatus || "",
      presences: p.presences || [],
      trophySummary
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Lookup failed." });
  }
});

app.use(express.static(__dirname));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));

app.listen(PORT, () => console.log(`Running on ${PORT}`));
