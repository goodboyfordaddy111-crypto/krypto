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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  next();
});

app.get("/api/psn", async (req, res) => {
  const username = String(req.query.username || "").trim();
  if (!username) {
    return res.status(400).json({ error: "Missing username" });
  }
  if (!process.env.NPSSO) {
    return res.status(500).json({ error: "NPSSO environment variable not configured" });
  }

  try {
    const accessCode = await exchangeNpssoForAccessCode(process.env.NPSSO);
    const auth = await exchangeAccessCodeForAuthTokens(accessCode);

    const search = await makeUniversalSearch(auth, username, "SocialAllAccounts");
    const hit = search?.domainResponses?.[0]?.results?.[0]?.socialMetadata;
    if (!hit?.accountId) {
      return res.status(404).json({ error: "PSN user not found" });
    }

    const [profileRes, trophySummary] = await Promise.all([
      getProfileFromUserName(auth, hit.onlineId).catch(() => null),
      getUserTrophyProfileSummary(auth, hit.accountId).catch(() => null)
    ]);

    const p = profileRes?.profile || {};
    return res.status(200).json({
      accountId: hit.accountId,
      onlineId: hit.onlineId,
      avatarUrl: p.avatarUrls?.[0]?.avatarUrl || hit.avatarUrl || "",
      isPlus: Boolean(p.plus),
      aboutMe: p.aboutMe || "",
      region: p.languagesUsed?.[0] || "",
      primaryOnlineStatus: p.primaryOnlineStatus || "",
      presences: p.presences || [],
      trophySummary
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "PSN lookup failed" });
  }
});

app.use(express.static(__dirname));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log(`PSN Resolver running on port ${PORT}`);
});
