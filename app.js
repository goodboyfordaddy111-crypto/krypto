const form = document.getElementById("lookup-form");
const input = document.getElementById("username-input");
const statusEl = document.getElementById("status");
const matchesBar = document.getElementById("matches-bar");
const resultEl = document.getElementById("result");

function toHexId(decId) {
  try {
    return "0x" + BigInt(decId).toString(16).toUpperCase();
  } catch {
    return "N/A";
  }
}

function renderProfile(data) {
  document.getElementById("avatar").src = data.avatarUrl || "";
  document.getElementById("online-id").textContent = data.onlineId;

  const badge = document.getElementById("plus-badge");
  const plusLabel = document.getElementById("plus-label");
  plusLabel.textContent = data.isPlus ? "PS PLUS ACTIVE" : "NO PS PLUS";
  badge.classList.toggle("inactive", !data.isPlus);

  document.getElementById("status-text").textContent =
    data.primaryOnlineStatus || "Status unavailable";
  document.getElementById("about-me").textContent =
    data.aboutMe || "No bio set.";

  document.getElementById("account-id-dec").textContent = data.accountId;
  document.getElementById("account-id-hex").textContent = toHexId(data.accountId);
  document.getElementById("region").textContent = data.region || "Unknown";

  const game = data.presences?.[0]?.titleName;
  document.getElementById("presence").textContent = game || "None / Private";

  const summary = data.trophySummary;
  const earned = summary?.earnedTrophies;
  const plat = earned?.platinum ?? 0;
  const gold = earned?.gold ?? 0;
  const silver = earned?.silver ?? 0;
  const bronze = earned?.bronze ?? 0;
  const total = plat + gold + silver + bronze;

  document.getElementById("trophy-level").textContent = summary?.trophyLevel
    ? `Level ${summary.trophyLevel}`
    : "Private / Unavailable";
  document.getElementById("trophy-total").textContent = `${total} Total`;
  document.getElementById("trophy-progress").style.width = `${summary?.progress ?? 0}%`;

  document.getElementById("t-plat").textContent = plat;
  document.getElementById("t-gold").textContent = gold;
  document.getElementById("t-silver").textContent = silver;
  document.getElementById("t-bronze").textContent = bronze;

  resultEl.classList.remove("hidden");
}

async function fetchByUsername(username, activeOnlineId = "") {
  statusEl.textContent = `Looking up "${username}"...`;
  resultEl.classList.add("hidden");

  const res = await fetch(`/api/psn?username=${encodeURIComponent(username)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Unable to resolve PSN profile.");

  matchesBar.innerHTML = "";
  const candidates = data.candidates || [];
  if (candidates.length > 1) {
    matchesBar.classList.remove("hidden");
    candidates.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "match-btn" + (c.onlineId === data.onlineId ? " active" : "");
      btn.textContent = `${c.onlineId} (${c.accountId})`;
      btn.onclick = () => fetchByUsername(c.onlineId, c.onlineId);
      matchesBar.appendChild(btn);
    });
  } else {
    matchesBar.classList.add("hidden");
  }

  statusEl.textContent = activeOnlineId
    ? `Showing match: ${data.onlineId}`
    : "";
  renderProfile(data);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = input.value.trim();
  if (!username) return;

  try {
    await fetchByUsername(username);
  } catch (err) {
    statusEl.textContent = err.message;
  }
});
