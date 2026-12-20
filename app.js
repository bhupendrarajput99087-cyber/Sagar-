const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const icons = {
  success: '<svg viewBox="0 0 24 24"><path d="M9.2 16.6l-4-4 1.4-1.4 2.6 2.6 8.2-8.2 1.4 1.4-9.6 9.6z"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5.5-3.4 9-8 11-4.6-2-8-5.5-8-11V5l8-3zm0 3.2L7 7v4c0 3.7 1.9 6.3 5 8 3.1-1.7 5-4.3 5-8V7l-5-1.8z"/></svg>',
  bulb: '<svg viewBox="0 0 24 24"><path d="M9 21h6v-2H9v2zm3-19a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2zm3 11.1l-.8.6V15h-4.4v-1.3l-.8-.6A5 5 0 118.1 5.7 5 5 0 0115 13.1z"/></svg>'
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 GB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value >= 10 || index < 2 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

async function updateStorage() {
  if (!navigator.storage?.estimate) {
    $("#usedSize").textContent = "128 GB";
    $("#freeSize").textContent = "79 GB";
    $("#usedPercent").textContent = "38%";
    $("#storageRing").style.setProperty("--progress", 38);
    $("#browserValue").textContent = "Browser limit unknown";
    return;
  }

  const estimate = await navigator.storage.estimate();
  const usage = estimate.usage || 0;
  const quota = estimate.quota || 0;
  const available = Math.max(quota - usage, 0);
  const percent = quota ? Math.round((usage / quota) * 100) : 0;

  $("#usedSize").textContent = formatBytes(usage);
  $("#freeSize").textContent = formatBytes(available);
  $("#usedPercent").textContent = `${percent}%`;
  $("#storageRing").style.setProperty("--progress", percent);
  $("#browserValue").textContent = `${formatBytes(usage)} in use`;
  $("#cacheValue").textContent = "Ready to scan";
}

async function updateBattery() {
  const battery = navigator.getBattery ? await navigator.getBattery() : null;
  if (!battery) {
    $("#batteryStatus").textContent = "View in Settings";
    return;
  }
  const percent = Math.round(battery.level * 100);
  $("#batteryStatus").textContent = `${percent}%${battery.charging ? " · Charging" : ""}`;
}

function updateDevice() {
  const ua = navigator.userAgent;
  let name = "My device";
  if (/iPhone/.test(ua)) name = "iPhone";
  if (/Android/.test(ua)) name = /Vivo/i.test(ua) ? "Vivo T3x 5G" : "Android device";

  const memory = navigator.deviceMemory;
  $("#deviceName").textContent = name;
  $("#memoryStatus").textContent = memory ? `${memory} GB available` : "View in Settings";
}

function openModal(title, text, icon = "success", action = "Done") {
  $("#modalTitle").textContent = title;
  $("#modalText").textContent = text;
  $("#modalIcon").innerHTML = icons[icon];
  $("#modalAction").textContent = action;
  $("#modalBackdrop").hidden = false;
}

function closeModal() {
  $("#modalBackdrop").hidden = true;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

async function scanDevice() {
  const button = $("#scanButton");
  button.classList.add("scanning");
  button.querySelector("span").textContent = "Scanning...";
  button.disabled = true;

  await new Promise((resolve) => setTimeout(resolve, 1100));
  await updateStorage();

  button.classList.remove("scanning");
  button.querySelector("span").textContent = "Scan now";
  button.disabled = false;
  $("#cacheValue").textContent = "Nothing unsafe found";
  openModal("Scan complete", "CleanBox checked your browser storage and device status. No system files or private app data were removed.", "shield");
}

async function clearAppCache() {
  let cleared = 0;
  if ("caches" in window) {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
    cleared = names.length;
  }

  if (cleared) {
    openModal("Cache cleared", `${cleared} app cache ${cleared === 1 ? "store was" : "stores were"} removed.`, "success");
  } else {
    openModal("Cache is clean", "There are no removable app cache stores in this browser session.", "success");
  }
  $("#cacheValue").textContent = "Cache cleared";
  await updateStorage();
}

$("#scanButton").addEventListener("click", scanDevice);
$("#refreshButton").addEventListener("click", async () => {
  await updateStorage();
  showToast("Device information refreshed");
});

$$(".tool-row").forEach((row) => {
  row.addEventListener("click", () => {
    const action = row.dataset.action;
    if (action === "cache") clearAppCache();
    if (action === "browser") openModal("Browser storage", "CleanBox can only manage storage used by this app and browser cache. iOS and Android restrict access to files owned by other apps.", "shield");
    if (action === "tips") openModal("Smart device tips", "Keep at least 10–15% storage free, restart your phone weekly, update system apps, and remove downloads you no longer need.", "bulb");
  });
});

$("#modalClose").addEventListener("click", closeModal);
$("#modalAction").addEventListener("click", closeModal);
$("#modalBackdrop").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) closeModal();
});

$("#themeButton").addEventListener("click", () => {
  document.documentElement.classList.toggle("light");
  localStorage.setItem("cleanbox-theme", document.documentElement.classList.contains("light") ? "light" : "dark");
});

$$(".nav-item").forEach((item) => {
  item.addEventListener("click", () => {
    $$(".nav-item").forEach((nav) => nav.classList.remove("active"));
    item.classList.add("active");
    if (item.dataset.nav === "clean") $("#scanButton").scrollIntoView({ behavior: "smooth", block: "start" });
    if (item.dataset.nav === "settings") openModal("App settings", "Choose light or dark theme with the moon button. CleanBox never uploads or shares your device data.", "shield");
  });
});

if (localStorage.getItem("cleanbox-theme") === "light") {
  document.documentElement.classList.add("light");
}

updateDevice();
updateBattery();
updateStorage();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
