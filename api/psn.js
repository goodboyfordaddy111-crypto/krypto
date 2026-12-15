import {
  exchangeNpssoForAccessCode,
  exchangeAccessCodeForAuthTokens,
  makeUniversalSearch,
  getProfileFromUserName,
  getUserTrophyProfileSummary
} from "psn-api";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  if (req.method === "OPTIONS") return res.status(200).end();

  const username = String(req.query.username || "").trim();
  if (!username) return res.status(400).json({ error: "Missing username" });

  try {
    const code = await exchangeNpssoForAccessCode(process.env.NPSSO);
    const auth = await exchangeAccessCodeForAuthTokens(code);

    const search = await makeUniversalSearch(auth, username, "SocialAllAccounts");
    const hit = search?.domainResponses?.[0]?.results?.[0]?.socialMetadata;
    if (!hit?.accountId) return res.status(404).json({ error: "PSN user not found" });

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
    return res.status(500).json({ error: err.message || "PSN lookup failed" });
  }
}
