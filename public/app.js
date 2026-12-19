const $ = (id) => document.getElementById(id);
const DEVICES = { mobile: "Mobile", desktop: "Desktop", bot: "Bot", unknown: "Unknown" };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function send(path, options = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  });
  return { status: res.status, ok: res.ok, body: await res.json().catch(() => ({})) };
}

// visitors get a throwaway account on first use, so nobody has to sign up to try the demo
async function createGuest() {
  const id = crypto.getRandomValues(new Uint32Array(3)).join("-");
  const res = await send("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email: `guest-${id}@example.com`, password: crypto.randomUUID() }),
  });
  if (!res.ok) throw res;
  localStorage.setItem("token", res.body.token);
}

async function api(path, options) {
  if (!localStorage.getItem("token")) await createGuest();

  let res = await send(path, options);
  if (res.status === 401) {
    localStorage.removeItem("token");
    await createGuest();
    res = await send(path, options);
  }
  if (!res.ok) throw res;
  return res.body;
}

function message(error) {
  if (error.status === 409) return "That name is taken. Try another one.";
  if (error.status === 429) return "Too many attempts. Try again in 15 minutes.";
  if (error.body?.errors?.url) return "That URL doesn’t look right. Example: https://example.com";
  if (error.body?.errors?.code) return "Use 3–32 letters, numbers, - or _ (some words are reserved).";
  return "Something went wrong. Please try again.";
}

async function copy(button, text) {
  await navigator.clipboard.writeText(text);
  button.textContent = "Copied";
  setTimeout(() => (button.textContent = "Copy"), 1500);
}

function chart(title, rows) {
  const box = el("div");
  box.append(el("h3", "", title));
  const max = Math.max(...rows.map(([, clicks]) => clicks));

  for (const [label, clicks] of rows) {
    const row = el("div", "bar");
    const fill = el("i");
    fill.style.width = `${(clicks / max) * 100}%`;
    row.append(el("span", "", label), fill, el("span", "", clicks));
    box.append(row);
  }
  return box;
}

async function toggleStats(item, id) {
  const open = item.querySelector(".stats");
  if (open) return open.remove();

  const stats = await api(`/links/${id}/stats`);
  const panel = el("div", "stats");

  if (!stats.totalClicks) {
    panel.append(el("p", "meta", "No clicks yet. Open the short link, then come back."));
  } else {
    panel.append(
      chart("Last 30 days", stats.daily.map((d) => [d.date, d.clicks])),
      chart("Devices", stats.devices.map((d) => [DEVICES[d.device], d.clicks])),
      chart("Sources", stats.referrers.map((r) => [r.referrer === "direct" ? "Direct" : r.referrer, r.clicks])),
    );
  }
  item.append(panel);
}

function linkItem(link) {
  const item = el("li");
  const row = el("div", "row");
  const anchor = el("a", "", link.shortUrl);
  Object.assign(anchor, { href: link.shortUrl, target: "_blank", rel: "noopener" });

  const copyButton = el("button", "ghost", "Copy");
  copyButton.onclick = () => copy(copyButton, link.shortUrl);
  row.append(anchor, copyButton);

  const label = `Analytics (${link.clicks} ${link.clicks === 1 ? "click" : "clicks"})`;
  const statsButton = el("button", "ghost", label);
  statsButton.onclick = () => toggleStats(item, link.id);

  item.append(row, el("p", "meta", link.targetUrl), statsButton);
  return item;
}

async function loadLinks() {
  if (!localStorage.getItem("token")) return;
  const { data } = await api("/links?limit=10");
  $("links").replaceChildren(...data.map(linkItem));
  $("history").hidden = data.length === 0;
}

$("form").onsubmit = async (event) => {
  event.preventDefault();
  $("error").textContent = "";
  $("submit").disabled = true;
  $("submit").textContent = "Shortening…";
  // the first request after a quiet period can take a few seconds
  const slow = setTimeout(() => ($("submit").textContent = "Still working, almost there…"), 3000);

  let url = $("url").value.trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = `https://${url}`;
  const code = $("code").value.trim();

  try {
    const link = await api("/links", {
      method: "POST",
      body: JSON.stringify({ url, ...(code && { code }) }),
    });
    $("short").textContent = link.shortUrl;
    $("short").href = link.shortUrl;
    const saved = url.length - link.shortUrl.length;
    $("saved").textContent = saved > 0 ? `${saved} characters shorter` : "";
    $("result").hidden = false;
    event.target.reset();
    await loadLinks();
  } catch (error) {
    $("error").textContent = message(error);
  } finally {
    clearTimeout(slow);
    $("submit").disabled = false;
    $("submit").textContent = "Shorten link";
  }
};

$("copy").onclick = () => copy($("copy"), $("short").href);

// click counts refresh when the visitor comes back from trying a short link
addEventListener("focus", loadLinks);
loadLinks();
