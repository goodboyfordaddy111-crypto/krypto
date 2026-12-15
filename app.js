const form = document.getElementById("lookup-form");
const input = document.getElementById("username-input");
const statusEl = document.getElementById("status");
const resultEl = document.getElementById("result");

function toHexId(decId) {
  try {
    return "0x" + BigInt(decId).toString(16).toUpperCase();
  } catch {
    return "N/A";
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = input.value.trim();
  if (!username) return;

  statusEl.textContent = "Looking up PSN profile...";
  resultEl.classList.add("hidden");

  try {
    const res = await fetch(`/api/psn?username=${encodeURIComponent(username)}`);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Unable to resolve PSN profile.");
    }

    document.getElementById("avatar").src = data.avatarUrl || "";
    document.getElementById("online-id").textContent = data.onlineId;
    document.getElementById("status-text").textContent =
      data.primaryOnlineStatus || "Status unavailable";
    document.getElementById("about-me").textContent =
      data.aboutMe || "No bio set.";

    document.getElementById("account-id-dec").textContent = data.accountId;
    document.getElementById("account-id-hex").textContent = toHexId(data.accountId);
    document.getElementById("region").textContent = data.region || "Unknown";
    document.getElementById("plus-status").textContent = data.isPlus ? "Active" : "No";

    const game = data.presences?.[0]?.titleName;
    document.getElementById("presence").textContent = game || "None / Private";

    const earned = data.trophySummary?.earnedTrophies;
    document.getElementById("trophies").textContent = earned
      ? `Level ${data.trophySummary.trophyLevel} — Plat: ${earned.platinum}, Gold: ${earned.gold}, Silver: ${earned.silver}, Bronze: ${earned.bronze}`
      : "Unavailable / Private";

    statusEl.textContent = "";
    resultEl.classList.remove("hidden");
  } catch (err) {
    statusEl.textContent = err.message;
  }
});
