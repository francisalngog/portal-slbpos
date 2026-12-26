import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  OAuthProvider,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  deleteDoc,
  collection,
  setDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
let selected1on1Emails = new Set();
const firebaseConfig = {
  apiKey: "AIzaSyAQRzuG1STBemyadjJ8qZNtZdPKP5FHbVQ",
  authDomain: "company-portal-92c35.firebaseapp.com",
  projectId: "company-portal-92c35",
  storageBucket: "company-portal-92c35.firebasestorage.app",
  messagingSenderId: "389555441000",
  appId: "1:389555441000:web:96fc160de31a0083fa5add",
  measurementId: "G-SGZSY839TP"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// DOM Elements
const authView = document.getElementById("auth-view");
const portalView = document.getElementById("portal-view");
const authError = document.getElementById("auth-error");
const emailForm = document.getElementById("email-form");
const googleBtn = document.getElementById("google-btn");
const microsoftBtn = document.getElementById("microsoft-btn");
const logoutBtn = document.getElementById("logout-btn");
const backBtn = document.getElementById("back-btn");
const homeBrand = document.getElementById("home-brand");
const activeToolCrumb = document.getElementById("active-tool-crumb");
const searchWrapper = document.getElementById("search-wrapper");
const searchInput = document.getElementById("tool-search");

const userNameEl = document.getElementById("user-name");
const userRoleEl = document.getElementById("user-role");
const userAvatarEl = document.getElementById("user-avatar");
const welcomeHeading = document.getElementById("welcome-heading");
const appsCountEl = document.getElementById("apps-count");
const categoryTabsEl = document.getElementById("category-tabs");
const dashboardSection = document.getElementById("dashboard-section");
const dashboardGrid = document.getElementById("dashboard-grid");
const emptyState = document.getElementById("empty-state");
const pluginContainer = document.getElementById("plugin-container");
const pluginFrame = document.getElementById("plugin-frame");

const ROLE_WEIGHT = { user: 1, manager: 2, admin: 3 };
const CATEGORIES = [
  "All Apps",
  "Favorites",
  "Operations",
  "HR & Coaching",
  "Analytics & KPI",
  "Admin Tools"
];

let permittedTools = [];
let activeCategory = "All Apps";
let searchQuery = "";
let currentUserEmail = "";

// Favorites helper (stored per user in localStorage)
function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem(`favTools_${currentUserEmail}`) || "[]");
  } catch {
    return [];
  }
}

function toggleFavorite(toolId) {
  const favs = getFavorites();
  const idx = favs.indexOf(toolId);
  if (idx >= 0) favs.splice(idx, 1);
  else favs.push(toolId);
  localStorage.setItem(`favTools_${currentUserEmail}`, JSON.stringify(favs));
  renderTabs();
  renderGrid();
}

// Name & Initials helpers
function formatDisplayName(user) {
  if (user.displayName && user.displayName.trim()) {
    return user.displayName.trim();
  }
  const localPart = (user.email || "User").split("@")[0];
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function getInitials(fullName) {
  const parts = fullName.replace(/\([^)]*\)/g, "").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Authentication Handlers
emailForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    authError.textContent = "Invalid email or password.";
  }
});

googleBtn.addEventListener("click", async () => {
  authError.textContent = "";
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  } catch (err) {
    authError.textContent = err.message;
  }
});

microsoftBtn.addEventListener("click", async () => {
  authError.textContent = "";
  try {
    const provider = new OAuthProvider("microsoft.com");
    await signInWithPopup(auth, provider);
  } catch (err) {
    authError.textContent = err.message;
  }
});

logoutBtn.addEventListener("click", () => handleLogout(false));

// Keyboard shortcut Cmd+K / Ctrl+K for Search
window.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    if (!portalView.classList.contains("hidden") && !dashboardSection.classList.contains("hidden")) {
      e.preventDefault();
      searchInput.focus();
    }
  }
});

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  renderGrid();
});

// Auth State Observer + Firestore Allowlist Gatekeeper
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    stopInactivityTracker();
    portalView.classList.add("hidden");
    authView.classList.remove("hidden");
    pluginFrame.src = "about:blank";
    return;
  }

  try {
    const emailKey = user.email.toLowerCase();
    const userDoc = await getDoc(doc(db, "users", emailKey));

    if (!userDoc.exists() || userDoc.data().active === false) {
      await signOut(auth);
      authError.textContent = "Access denied. Your email is not authorized. Contact your administrator.";
      return;
    }

    const profile = userDoc.data();
    currentUserEmail = emailKey;

    const fullName = formatDisplayName(user);
    const firstName = fullName.split(" ")[0];

    userNameEl.textContent = fullName;
    userRoleEl.textContent = profile.role || "user";
    userAvatarEl.textContent = getInitials(fullName);
    welcomeHeading.textContent = `Welcome back, ${firstName} 👋`;

    sessionStorage.setItem("portalUser", JSON.stringify({
      email: emailKey,
      name: fullName,
      role: profile.role,
      allowedTools: profile.allowedTools || []
    }));

    authView.classList.add("hidden");
    portalView.classList.remove("hidden");
    closeToolView();
    await loadTools(profile);
    startInactivityTracker();
    startPortalBroadcasts(user, profile.role);
  } catch (err) {
    console.error(err);
    await signOut(auth);
    authError.textContent = "Unable to verify account permissions.";
  }
});

// Load & Filter Tools
async function loadTools(profile) {
  const res = await fetch(`./tools.json?t=${Date.now()}`, { cache: "no-store" });
  const tools = await res.json();

  const userRank = ROLE_WEIGHT[profile.role] || 1;
  const allowedList = profile.allowedTools || [];
  const hasWildcard = profile.role === "admin" || allowedList.includes("*");

  permittedTools = tools.filter((tool) => {
    const requiredRank = ROLE_WEIGHT[tool.minRole || "user"] || 1;
    const roleOk = userRank >= requiredRank;
    const listOk = hasWildcard || tool.id === "admin-panel" || allowedList.includes(tool.id);
    return roleOk && listOk;
  });

  if (appsCountEl) appsCountEl.textContent = `${permittedTools.length} ${permittedTools.length === 1 ? "App" : "Apps"} available`;
  activeCategory = "All Apps";
  renderTabs();
  renderGrid();
}

function renderTabs() {
  const favs = getFavorites();
  categoryTabsEl.innerHTML = "";

  CATEGORIES.forEach((cat) => {
    if (cat === "Favorites" && favs.length === 0 && activeCategory !== "Favorites") return;

    if (cat !== "All Apps" && cat !== "Favorites") {
      const countInCat = permittedTools.filter(t => t.category === cat).length;
      if (countInCat === 0) return;
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `tab-btn ${activeCategory === cat ? "active" : ""}`;
    btn.textContent = cat === "All Apps"
      ? `All Apps (${permittedTools.length})`
      : cat === "Favorites"
        ? `★ Favorites (${favs.length})`
        : cat;

    btn.addEventListener("click", () => {
      activeCategory = cat;
      renderTabs();
      renderGrid();
    });

    categoryTabsEl.appendChild(btn);
  });
}

function renderGrid() {
  const favs = getFavorites();

  const filtered = permittedTools
    .filter((tool) => {
      const matchesCat =
        activeCategory === "All Apps" ||
        (activeCategory === "Favorites" && favs.includes(tool.id)) ||
        tool.category === activeCategory;

      const haystack = `${tool.name} ${tool.description} ${tool.badge || ""} ${tool.category || ""}`.toLowerCase();
      const matchesSearch = !searchQuery || haystack.includes(searchQuery);

      return matchesCat && matchesSearch;
    })
    .sort((a, b) => {
      const aFav = favs.includes(a.id) ? 1 : 0;
      const bFav = favs.includes(b.id) ? 1 : 0;
      return bFav - aFav;
    });

  dashboardGrid.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }
  emptyState.classList.add("hidden");

  filtered.forEach((tool) => {
    const isFav = favs.includes(tool.id);
    const themeClass = `theme-${tool.theme || "indigo"}`;
    const card = document.createElement("div");
    card.className = `tool-card ${themeClass}`;

    card.innerHTML = `
      <div class="card-top">
        <div class="card-badge-row">
          <span class="cat-badge">${tool.badge || tool.category || "APPLICATION"}</span>
        </div>
        <div class="tool-icon">${tool.icon}</div>
        <h3>${tool.name}</h3>
        <p>${tool.description}</p>
      </div>
      <div class="card-footer">
        <span class="launch-pill">
          Launch App
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
          </svg>
        </span>
        <button type="button" class="fav-btn ${isFav ? "is-fav" : ""}" title="${isFav ? "Remove from favorites" : "Pin to favorites"}">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="${isFav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
        </button>
      </div>
    `;

    card.addEventListener("click", (e) => {
      if (e.target.closest(".fav-btn")) return;
      openToolView(tool);
    });

    card.querySelector(".fav-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(tool.id);
    });

    dashboardGrid.appendChild(card);
  });
}

// Open / Close Embedded App View
function openToolView(tool) {
  dashboardSection.classList.add("hidden");
  searchWrapper.classList.add("hidden");
  pluginContainer.classList.remove("hidden");
  backBtn.classList.remove("hidden");
  activeToolCrumb.textContent = tool.name;
  activeToolCrumb.classList.remove("hidden");
  pluginFrame.src = tool.url;
}

function closeToolView() {
  pluginFrame.src = "about:blank";
  pluginContainer.classList.add("hidden");
  backBtn.classList.add("hidden");
  activeToolCrumb.classList.add("hidden");
  searchWrapper.classList.remove("hidden");
  dashboardSection.classList.remove("hidden");
}

backBtn.addEventListener("click", closeToolView);
homeBrand.addEventListener("click", closeToolView);

// 1-Hour Inactivity Auto-Logout
const ONE_HOUR_MS = 60 * 60 * 1000;
let idleTimer = null;

function resetIdleTimer() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => handleLogout(true), ONE_HOUR_MS);
}

function handleLogout(dueToInactivity) {
  stopInactivityTracker();
  sessionStorage.removeItem("portalUser");
  signOut(auth).then(() => {
    if (dueToInactivity) {
      alert("You were logged out due to 1 hour of inactivity.");
    }
  });
}

const activityEvents = ["mousemove", "keydown", "click", "scroll", "touchstart"];

function startInactivityTracker() {
  activityEvents.forEach((evt) => window.addEventListener(evt, resetIdleTimer, true));
  resetIdleTimer();
}

function stopInactivityTracker() {
  clearTimeout(idleTimer);
  activityEvents.forEach((evt) => window.removeEventListener(evt, resetIdleTimer, true));
}

pluginFrame.addEventListener("load", () => {
  try {
    activityEvents.forEach((evt) => {
      pluginFrame.contentWindow.addEventListener(evt, resetIdleTimer, true);
    });
  } catch (e) {}
});
// ================= v7 INFOGRAPHIC BROADCASTS, COMPLIANCE & MOOD SURVEY ENGINE =================
const APPS_SCRIPT_UPLOAD_URL = "https://script.google.com/macros/s/AKfycbw-hYuX9MYvuL-1aHnrnj1i9-DXHZaLTbkZQhp7qKng1_-oWooCqpHfIg3QH4z9ctr0/exec";

const BROADCAST_TYPES = {
  process_update: { label: "Process Update",           roles: ["admin", "manager"], defaultTheme: "emerald-kb",       maxDays: 30 },
  announcement:   { label: "General Announcement",     roles: ["admin", "manager"], defaultTheme: "ocean-monitor",    maxDays: 30 },
  birthday:       { label: "Birthday Flag",            roles: ["admin", "manager"], defaultTheme: "birthday-festive", maxDays: 1  },
  callout:        { label: "Callout Flag",             roles: ["admin", "manager"], defaultTheme: "crimson-callout",  maxDays: 30 },
  survey:         { label: "Survey / Knowledge Check", roles: ["admin", "manager"], defaultTheme: "violet-studio",    maxDays: 30 },
  ememo:          { label: "E.Memo (Policy Sign-Off)", roles: ["admin"],            defaultTheme: "sunset-megaphone", maxDays: 30 }
};

const REACTION_CATALOG = {
  like:    { emoji: "👍", label: "Got It" },
  love:    { emoji: "❤️", label: "Love" },
  party:   { emoji: "🎉", label: "Celebrate" },
  helpful: { emoji: "💡", label: "Helpful" },
  noted:   { emoji: "👀", label: "Noted" }
};

const MOOD_DRIVERS_LOW = ["Workload", "Pay", "Facilities", "Supervisor", "Tools / IT", "Schedule", "Commute", "Coaching", "Personal"];
const MOOD_DRIVERS_HIGH = ["Team Support", "Great Calls / Wins", "Pay", "Facilities", "Supervisor", "Smooth Tools", "Good Schedule", "Personal"];

const INFOGRAPHIC_THEMES = {
  "sunset-megaphone": {
    name: "Sunset Megaphone",
    desc: "Dark navy & orange-pink vector promo",
    swatch: "linear-gradient(90deg, #231931 45%, #ff8a00 70%, #ff2a7a 100%)",
    svg: `<svg viewBox="0 0 260 210" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="145" cy="105" r="78" fill="rgba(255,255,255,0.12)"/>
      <circle cx="70" cy="48" r="22" fill="#312e81" stroke="#fff" stroke-width="4"/>
      <circle cx="70" cy="48" r="11" fill="#ef4444"/><circle cx="70" cy="48" r="4" fill="#fff"/>
      <rect x="44" y="128" width="40" height="58" rx="6" fill="#fff"/><rect x="49" y="136" width="30" height="38" rx="3" fill="#1e293b"/>
      <rect x="52" y="156" width="24" height="15" fill="#facc15"/>
      <path d="M98 98L192 52V148L98 116V98Z" fill="#facc15"/>
      <rect x="82" y="94" width="22" height="28" rx="5" fill="#ffffff"/>
      <path d="M104 122L118 162H101L89 122H104Z" fill="#eab308"/>
      <ellipse cx="192" cy="100" rx="14" ry="48" fill="#fde047"/>
      <rect x="205" y="42" width="32" height="24" rx="5" fill="#312e81" transform="rotate(14 205 42)"/>
    </svg>`
  },
  "ocean-monitor": {
    name: "Corporate Blue Megaphone",
    desc: "Deep corporate blue & sky accent",
    swatch: "linear-gradient(90deg, #0c4a6e 0%, #0369a1 58%, #38bdf8 100%)",
    svg: `<svg viewBox="0 0 260 210" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="28" y="54" width="160" height="104" rx="12" fill="#0f172a"/>
      <rect x="38" y="64" width="140" height="80" rx="7" fill="#e0f2fe"/>
      <rect x="88" y="158" width="40" height="14" fill="#334155"/>
      <rect x="70" y="172" width="76" height="7" rx="3.5" fill="#94a3b8"/>
      <path d="M76 94L168 50V140L76 112V94Z" fill="#facc15"/>
      <rect x="56" y="88" width="26" height="30" rx="5" fill="#ef4444"/>
      <path d="M68 118L84 150H66L54 118H68Z" fill="#dc2626"/>
      <line x1="168" y1="46" x2="168" y2="144" stroke="#ef4444" stroke-width="7" stroke-linecap="round"/>
    </svg>`
  },
  "violet-studio": {
    name: "Violet Media Wave",
    desc: "Royal purple curve & workspace art",
    swatch: "linear-gradient(90deg, #7c3aed 50%, #3b0764 51%)",
    svg: `<svg viewBox="0 0 260 210" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="135" cy="105" r="76" fill="rgba(255,255,255,0.1)"/>
      <rect x="64" y="78" width="128" height="82" rx="8" fill="#1e1b4b" stroke="#f59e0b" stroke-width="4"/>
      <rect x="48" y="160" width="160" height="9" rx="4.5" fill="#e2e8f0"/>
      <circle cx="128" cy="106" r="14" fill="#fb923c"/>
      <path d="M104 148C104 132 152 132 152 148" fill="#ec4899"/>
      <rect x="158" y="96" width="66" height="46" rx="6" fill="#fb7185"/>
      <polygon points="185,109 185,129 203,119" fill="#fff"/>
      <circle cx="88" cy="52" r="14" fill="#facc15"/>
    </svg>`
  },
  "birthday-festive": {
    name: "Birthday Celebration",
    desc: "Festive magenta-gold confetti & cake",
    swatch: "linear-gradient(90deg, #be185d, #ec4899, #f59e0b)",
    svg: `<svg viewBox="0 0 260 210" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="60" cy="48" r="7" fill="#fef08a"/><circle cx="204" cy="56" r="8" fill="#a7f3d0"/>
      <circle cx="192" cy="158" r="6" fill="#fde047"/><circle cx="52" cy="148" r="8" fill="#fbcfe8"/>
      <rect x="68" y="114" width="124" height="58" rx="12" fill="#fff"/>
      <path d="M68 132C84 144 100 120 116 132C132 144 148 120 164 132C176 140 184 126 192 132" stroke="#ec4899" stroke-width="6" stroke-linecap="round"/>
      <rect x="92" y="84" width="76" height="32" rx="8" fill="#fde047"/>
      <rect x="126" y="58" width="8" height="26" rx="3" fill="#fff"/>
      <path d="M130 42C136 50 136 56 130 58C124 56 124 50 130 42Z" fill="#fb923c"/>
    </svg>`
  },
  "crimson-callout": {
    name: "Urgent Callout Flag",
    desc: "High-contrast slate & crimson alert",
    swatch: "linear-gradient(90deg, #111827 50%, #dc2626 51%)",
    svg: `<svg viewBox="0 0 260 210" fill="none" xmlns="http://www.w3.org/2000/svg">
      <polygon points="130,34 220,176 40,176" fill="#fef2f2" stroke="#facc15" stroke-width="8" stroke-linejoin="round"/>
      <rect x="123" y="80" width="14" height="52" rx="7" fill="#dc2626"/>
      <circle cx="130" cy="152" r="9" fill="#dc2626"/>
    </svg>`
  },
  "emerald-kb": {
    name: "Emerald Process & KB",
    desc: "Clean green workflow & document card",
    swatch: "linear-gradient(90deg, #064e3b 50%, #10b981 51%)",
    svg: `<svg viewBox="0 0 260 210" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="66" y="34" width="128" height="150" rx="14" fill="#ffffff"/>
      <rect x="86" y="62" width="60" height="10" rx="5" fill="#10b981"/>
      <rect x="86" y="84" width="88" height="8" rx="4" fill="#cbd5e1"/>
      <rect x="86" y="102" width="88" height="8" rx="4" fill="#cbd5e1"/>
      <rect x="86" y="120" width="64" height="8" rx="4" fill="#cbd5e1"/>
      <circle cx="176" cy="152" r="26" fill="#facc15"/>
      <path d="M165 152L173 160L189 144" stroke="#064e3b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`
  }
};

let stopBroadcastListeners = null;

async function startPortalBroadcasts(user, role = "user") {
  if (stopBroadcastListeners) {
    stopBroadcastListeners();
    stopBroadcastListeners = null;
  }

  const email = (user.email || "").toLowerCase();
  const normalizedRole = (role || "user").toLowerCase();
  const isAdmin = normalizedRole === "admin";
  const isManagerOrAdmin = isAdmin || normalizedRole === "manager";
  const todayKey = new Date().toISOString().slice(0, 10);

  // DOM Elements
  const stackEl = document.getElementById("persistent-header-stack");
  const toolbarEl = document.getElementById("broadcast-toolbar");
  const bellBtn = document.getElementById("notif-bell-btn");
  const bellBadge = document.getElementById("notif-bell-badge");
  const trayEl = document.getElementById("notif-tray-dropdown");
  const trayListEl = document.getElementById("notif-tray-list");

  const viewerModal = document.getElementById("infographic-viewer-modal");
  const viewerShell = document.getElementById("infographic-card-shell");
  const queuePill = document.getElementById("ig-queue-indicator");
  const duePill = document.getElementById("ig-due-pill");
  const persistPill = document.getElementById("ig-persist-pill");
  const fsBtn = document.getElementById("ig-fullscreen-btn");
  const closeAllBtn = document.getElementById("ig-close-all-btn");
  const closeTrayBtn = document.getElementById("ig-close-tray-btn");
  const nextBtn = document.getElementById("ig-next-btn");
  const stageEl = document.getElementById("ig-stage");
  const extraDrawer = document.getElementById("ig-extra-drawer");
  const docPreviewWrap = document.getElementById("ig-doc-preview-wrap");
  const docFrame = document.getElementById("ig-doc-frame");
  const reactionBar = document.getElementById("ig-reaction-bar");
  const emojiButtonsEl = document.getElementById("ig-emoji-buttons");
  const whoReactedBtn = document.getElementById("ig-who-reacted-btn");
  const footerMeta = document.getElementById("ig-footer-meta");
  const toggleDocBtn = document.getElementById("ig-toggle-doc-btn");
  const downloadDocBtn = document.getElementById("ig-download-doc-btn");
  const ackTriggerBtn = document.getElementById("ig-ack-trigger-btn");

  const reactModal = document.getElementById("reactions-detail-modal");
  const reactTabsEl = document.getElementById("reactions-filter-tabs");
  const reactListEl = document.getElementById("reactions-user-list");

  const confirmModal = document.getElementById("ememo-confirm-modal");
  const confirmNameEl = document.getElementById("confirm-memo-name");
  const understandCheck = document.getElementById("ememo-understand-check");
  const finalSignBtn = document.getElementById("final-ememo-sign-btn");

  const delModal = document.getElementById("bc-delete-confirm-modal");
  const delTitleEl = document.getElementById("bc-delete-target-title");
  const delConfirmBtn = document.getElementById("bc-delete-confirm-btn");

  // Mood Survey DOM
  const yswdBanner = document.getElementById("mood-yswd-banner");
  const yswdText = document.getElementById("mood-yswd-text");
  const yswdDismiss = document.getElementById("mood-yswd-dismiss");
  const moodModal = document.getElementById("mood-survey-modal");
  const moodSkipBtn = document.getElementById("mood-skip-btn");
  const moodScoreGrid = document.getElementById("mood-score-grid");
  const moodFollowupWrap = document.getElementById("mood-followup-wrap");
  const moodFollowupLabel = document.getElementById("mood-followup-label");
  const moodDriverChips = document.getElementById("mood-driver-chips");
  const moodTeamInput = document.getElementById("mood-team");
  const moodShiftSelect = document.getElementById("mood-shift");
  const moodCommentInput = document.getElementById("mood-comment");
  const moodAnonCheck = document.getElementById("mood-anon-check");
  const moodOneOnOneCheck = document.getElementById("mood-oneonone-check");
  const moodStatusEl = document.getElementById("mood-status");
  const moodSubmitBtn = document.getElementById("mood-submit-btn");

  // Composer DOM
  const composerModal = document.getElementById("broadcast-modal");
  const formEl = document.getElementById("broadcast-form");
  const editIdInput = document.getElementById("bc-edit-id");
  const typeSelect = document.getElementById("bc-type");
  const durationSelect = document.getElementById("bc-duration");
  const customDaysWrap = document.getElementById("bc-custom-days-wrap");
  const customDaysInput = document.getElementById("bc-custom-days");
  const dueDateInput = document.getElementById("bc-due-date");
  const themePickerEl = document.getElementById("bc-theme-picker");
  const titleInput = document.getElementById("bc-title");
  const subtitleInput = document.getElementById("bc-subtitle");
  const bodyInput = document.getElementById("bc-body");
  const ctaLabelInput = document.getElementById("bc-cta-label");
  const ctaUrlInput = document.getElementById("bc-cta-url");
  const bgUrlInput = document.getElementById("bc-bg-url");
  const bgFitSelect = document.getElementById("bc-bg-fit");
  const liveBannerPreview = document.getElementById("bc-live-banner-preview");
  const liveStagePreview = document.getElementById("bc-live-stage-preview");
  const audienceModeSelect = document.getElementById("bc-audience-mode");
  const rolesWrap = document.getElementById("bc-roles-wrap");
  const roleChecksEl = document.getElementById("bc-role-checkboxes");
  const specificWrap = document.getElementById("bc-specific-wrap");
  const includeSearch = document.getElementById("bc-include-search");
  const includeListEl = document.getElementById("bc-include-list");
  const excludeSearch = document.getElementById("bc-exclude-search");
  const excludeListEl = document.getElementById("bc-exclude-list");
  const tagSearch = document.getElementById("bc-tag-search");
  const tagListEl = document.getElementById("bc-user-tag-list");
  const denomPill = document.getElementById("bc-denominator-pill");
  const persistentCheck = document.getElementById("bc-persistent");
  const reqAckCheck = document.getElementById("bc-requires-ack");
  const statusEl = document.getElementById("bc-status");
  const existingFileNote = document.getElementById("bc-existing-file-note");

  // Hub DOM
  const hubModal = document.getElementById("manage-hub-modal");
  const kpiStripEl = document.getElementById("bc-kpi-strip");
  const hubFilterBar = document.getElementById("bc-hub-filter-bar");
  const hubSearchInput = document.getElementById("bc-hub-search");
  const hubTypeFilter = document.getElementById("bc-hub-type-filter");
  const hubSortSelect = document.getElementById("bc-hub-sort");
  const hubListEl = document.getElementById("manage-hub-list");
  const hubDetailEl = document.getElementById("manage-hub-detail");
  const hubMoodEl = document.getElementById("manage-hub-mood");

  // Runtime State
  let directoryUsers = [];
  let allBroadcasts = [];
  let userStates = new Map();
  let allStatesCache = [];
  let allReactionsCache = [];
  let allMoodCache = [];
  let selectedTheme = "ocean-monitor";
  let selectedRoles = new Set(["admin", "manager", "user"]);
  let selectedIncludes = new Set();
  let selectedExcludes = new Set();
  let selectedTags = new Set();
  let editingExistingAttachment = null;
  let popupQueue = [];
  let currentViewing = null;
  let promptedThisSession = new Set();
  let currentHubTab = "active";
  let selectedHubBroadcastId = null;
  let pendingDeleteId = null;
  let selectedReactionFilter = "all";
  let submitMode = "active";
  let moodScore = 0;
  let moodDrivers = new Set();
  let selected1on1Emails = new Set();

  if (isManagerOrAdmin) {
    toolbarEl?.classList.remove("hidden");
    try {
      const uSnap = await getDocs(collection(db, "users"));
      directoryUsers = uSnap.docs
        .map(d => ({ email: d.id.toLowerCase(), ...d.data() }))
        .filter(u => u.active !== false);
    } catch (e) {
      directoryUsers = [];
    }
    populateComposerOptions();
  } else {
    toolbarEl?.classList.add("hidden");
  }

  // Load "You Said, We Did" banner
  loadYSWD();
  // Check Daily Mood Survey (once per day per login)
  maybeShowMoodSurvey();

  function isAckedState(st) {
    if (!st) return false;
    return st.state === "acknowledged" || Boolean(st.acknowledgedAt);
  }

  function resolveAudienceEmails(b) {
    const activeEmails = directoryUsers.map(u => u.email);
    const mode = String(b.audienceMode || (b.sendToAll === false ? "specific" : "all")).trim().toLowerCase();
    let pool = [];

    if (mode === "specific") {
      pool = Array.isArray(b.includedUsers) ? b.includedUsers.map(x => x.toLowerCase()) : [];
    } else if (mode === "roles") {
      const allowedRoles = new Set((b.targetRoles || []).map(r => r.toLowerCase()));
      pool = directoryUsers
        .filter(u => allowedRoles.has((u.role || "user").toLowerCase()))
        .map(u => u.email);
    } else {
      pool = activeEmails.length ? activeEmails : [email];
    }

    const excluded = new Set((b.excludedUsers || []).map(x => x.toLowerCase()));
    return [...new Set(pool.filter(em => !excluded.has(em)))];
  }

  function isTargetedToMe(b) {
    const st = String(b.status || "active").toLowerCase(); if (st !== "active") return false;
    const excluded = new Set((b.excludedUsers || []).map(x => String(x || "").trim().toLowerCase()));
    const myEmail = String(email || "").trim().toLowerCase(); if (excluded.has(myEmail)) return false;

    const mode = String(b.audienceMode || (b.sendToAll === false ? "specific" : "all")).trim().toLowerCase();
    if (mode === "specific") return (b.includedUsers || []).map(x => String(x || "").trim().toLowerCase()).includes(myEmail);
    if (mode === "roles") return (b.targetRoles || []).map(r => String(r || "").trim().toLowerCase()).includes(String(normalizedRole || "user").trim().toLowerCase());
    return true;
  }

  function getDueInfo(b) {
    if (!b.dueAt) return null;
    const dueMs = b.dueAt.toMillis ? b.dueAt.toMillis() : new Date(b.dueAt).getTime();
    if (!dueMs) return null;
    const diffMs = dueMs - Date.now();
    const diffDays = Math.ceil(diffMs / 86400000);
    if (diffMs < 0) {
      const overdueDays = Math.max(1, Math.ceil(Math.abs(diffMs) / 86400000));
      return { status: "overdue", label: `PAST DUE by ${overdueDays}d`, css: "p-overdue", pillCss: "overdue" };
    }
    if (diffDays <= 3) return { status: "due-soon", label: `Due in ${Math.max(1, diffDays)}d`, css: "p-due-soon", pillCss: "due-soon" };
    return { status: "upcoming", label: `Due in ${diffDays}d`, css: "p-standard", pillCss: "due-soon" };
  }

  function isCurrentlyActive(b) {
    if (String(b.status || "active").toLowerCase() !== "active") return false;
    const isAcked = isAckedState(userStates.get(b.id));
    if (b.type === "ememo" && !isAcked) return true;
    if (!b.expiresAt) return true;
    const expMs = b.expiresAt.toMillis ? b.expiresAt.toMillis() : new Date(b.expiresAt).getTime();
    return expMs > Date.now();
  }

  // ===== MOOD SURVEY =====
  async function loadYSWD() {
    if (!yswdBanner) return;
    try {
      const snap = await getDocs(query(collection(db, "moodActions"), orderBy("createdAt", "desc")));
      if (!snap.empty) {
        const latest = snap.docs[0].data();
        if (latest.message) {
          yswdText.textContent = latest.message;
          yswdBanner.classList.remove("hidden");
        }
      }
    } catch (e) {}
    if (yswdDismiss) yswdDismiss.onclick = () => yswdBanner.classList.add("hidden");
  }
  
const MOOD_META = {
  5: { label: "Energized" },
  4: { label: "Good" },
  3: { label: "Okay" },
  2: { label: "Stressed" },
  1: { label: "Burned Out" }
};

function applyMoodAvatar(score) {
  const s = Number(score) || 5;
  const meta = MOOD_META[s] || MOOD_META[5];
  const pill = document.getElementById("welcome-mood-pill");
  if (pill) pill.textContent = meta.label;
  if (window.SLBPortalAvatar) window.SLBPortalAvatar.setMood(s);
}
  applyMoodAvatar(Number(localStorage.getItem(`slb_last_mood_${email}`) || 5));

 
  document.getElementById("open-mood-now-btn")?.addEventListener("click", () => openMoodModalForce());

  // 1-on-1 Toggle disables Anonymous
  var panel1on1 = document.getElementById("mood-oneonone-panel");
  var role1on1Sel = document.getElementById("mood-1on1-role");
  var search1on1 = document.getElementById("mood-1on1-search");
  var list1on1 = document.getElementById("mood-1on1-tag-list");

  if (moodOneOnOneCheck) {
    moodOneOnOneCheck.onchange = () => {
      const on = moodOneOnOneCheck.checked;
      panel1on1?.classList.toggle("hidden", !on);
      if (on) { moodAnonCheck.checked = false; moodAnonCheck.disabled = true; }
      else { moodAnonCheck.disabled = false; selected1on1Emails.clear(); }
      render1on1List();
    };
  }
  function render1on1List() {
    if (!list1on1) return;
    renderPillList(list1on1, search1on1?.value, selected1on1Emails, "selected", "@");
  }
  if (search1on1) search1on1.oninput = render1on1List;

  function openMoodModalForce() {
    moodScore = 0; moodDrivers.clear(); selected1on1Emails.clear();
    moodSubmitBtn.disabled = true; moodFollowupWrap.classList.add("hidden");
    panel1on1?.classList.add("hidden"); if (moodOneOnOneCheck) moodOneOnOneCheck.checked = false;
    if (moodAnonCheck) { moodAnonCheck.disabled = false; moodAnonCheck.checked = true; }
    moodStatusEl.textContent = "";
    moodScoreGrid.querySelectorAll(".mood-choice").forEach(b => b.classList.remove("selected"));
    moodModal.classList.remove("hidden");
  }

  // Exact 18-Hour Window Check (works on login AND while app stays open)
  const EIGHTEEN_HOURS_MS = 18 * 60 * 60 * 1000;
  async function maybeShowMoodSurvey() {
    if (!moodModal) return;
    const lastMs = Number(localStorage.getItem(`slb_mood_ts_${email}`) || 0);
    if (lastMs && Date.now() - lastMs < EIGHTEEN_HOURS_MS) return;
    openMoodModalForce();
  }
  setInterval(maybeShowMoodSurvey, 15 * 60 * 1000); // Re-check every 15 min while tab stays open
  // SLB_FINAL_MOOD_FIX
  // Store the selected score so Save Check-In can use it.
  if (moodScoreGrid) {
    moodScoreGrid.addEventListener("click", (event) => {
      const choice = event.target.closest(".mood-choice");
      if (!choice || !moodScoreGrid.contains(choice)) return;

      const score = Number(choice.dataset.score);
      if (!Number.isInteger(score) || score < 1 || score > 5) return;

      moodScore = score;

      moodScoreGrid.querySelectorAll(".mood-choice").forEach((button) => {
        button.classList.toggle("selected", button === choice);
      });

      moodFollowupWrap?.classList.remove("hidden");

      if (moodSubmitBtn) {
        moodSubmitBtn.disabled = false;
      }

      applyMoodAvatar(score);
    });
  }

  // Treat Later as a temporary dismissal for 18 hours.
  if (moodSkipBtn) {
    moodSkipBtn.addEventListener("click", () => {
      localStorage.setItem(`slb_mood_ts_${email}`, String(Date.now()));
      moodModal?.classList.add("hidden");
      if (moodStatusEl) moodStatusEl.textContent = "";
    });
  }
  // END_SLΒ_FINAL_MOOD_FIX

  if (moodSubmitBtn) {
    moodSubmitBtn.onclick = async () => {
      if (!moodScore) return;
      moodSubmitBtn.disabled = true; moodStatusEl.textContent = "Saving check-in...";
      try {
        const wants1on1 = Boolean(moodOneOnOneCheck?.checked);
        const anon = wants1on1 ? false : Boolean(moodAnonCheck?.checked);
        const targetRole = wants1on1 ? (role1on1Sel?.value || "Supervisor") : null;
        await setDoc(doc(db, "moodResponses", `${Date.now()}_${email}`), {
          dateKey: todayKey, email,
          name: anon ? "Anonymous" : (user.displayName || email),
          role: normalizedRole, score: moodScore,
          drivers: [...moodDrivers],
          comment: (moodCommentInput?.value || "").trim(),
          anonymous: anon, requestOneOnOne: wants1on1,
          oneOnOneRole: targetRole, oneOnOneTaggedUsers: [...selected1on1Emails],
          createdAt: serverTimestamp()
        });
        // Send personal notification to tagged 1-on-1 users
        for (const tEmail of selected1on1Emails) {
          await setDoc(doc(db, "personalNotifications", `${Date.now()}_${tEmail}`), {
            targetEmail: tEmail, fromEmail: email, fromName: user.displayName || email,
            type: "1on1_request",
            title: `1-on-1 Request (${targetRole})`,
            message: `${user.displayName || email} requested a 1-on-1 check-in.`,
            read: false, createdAt: serverTimestamp()
          });
        }
        localStorage.setItem(`slb_mood_ts_${email}`, String(Date.now()));
        localStorage.setItem(`slb_last_mood_${email}`, String(moodScore));
        applyMoodAvatar(moodScore);
        moodModal.classList.add("hidden");
      } catch (e) {
        moodStatusEl.textContent = e.message || "Could not save check-in.";
        moodSubmitBtn.disabled = false;
      }
    };
  }


   // ===== COMPOSER + LIVE PREVIEW =====
  function populateComposerOptions() {
    const allowed = Object.entries(BROADCAST_TYPES).filter(([, cfg]) => cfg.roles.includes(normalizedRole));
    typeSelect.innerHTML = allowed.map(([k, cfg]) => `<option value="${k}">${cfg.label}</option>`).join("");

    const roleOptions = ["admin", "manager", "user"];
    roleChecksEl.innerHTML = roleOptions.map(r => `
      <label class="bc-check-inline">
        <input type="checkbox" class="bc-role-cb" value="${r}" ${selectedRoles.has(r) ? "checked" : ""} />
        <span>${r.charAt(0).toUpperCase() + r.slice(1)}s</span>
      </label>
    `).join("");
    roleChecksEl.querySelectorAll(".bc-role-cb").forEach(cb => {
      cb.onchange = () => {
        if (cb.checked) selectedRoles.add(cb.value);
        else selectedRoles.delete(cb.value);
        updateDenominatorPreview();
      };
    });

    renderThemePicker();
    syncComposerRules();
    renderAudienceSelectors();
    updateLivePreview();
  }

  function updateLivePreview() {
    if (!liveStagePreview) return;
    const type = typeSelect?.value || "announcement";
    const typeCfg = BROADCAST_TYPES[type] || BROADCAST_TYPES.announcement;
    const themeKey = INFOGRAPHIC_THEMES[selectedTheme] ? selectedTheme : "ocean-monitor";
    const themeObj = INFOGRAPHIC_THEMES[themeKey];
    const title = titleInput?.value?.trim() || "Your Headline Title";
    const subtitle = subtitleInput?.value?.trim() || typeCfg.label;
    const body = bodyInput?.value?.trim() || "Your announcement details will appear right here as you type.";
    const ctaLabel = ctaLabelInput?.value?.trim() || "";
    const ctaUrl = ctaUrlInput?.value?.trim() || "";
    const bgUrl = bgUrlInput?.value?.trim() || "";
    const bgFit = bgFitSelect?.value || "cover";
    const isPersistent = type === "ememo" || persistentCheck?.checked;

    if (liveBannerPreview) {
      if (isPersistent) {
        liveBannerPreview.className = `p-bar bc-preview-banner ${type === "ememo" ? "p-ememo" : "p-standard"}`;
        liveBannerPreview.innerHTML = `<span class="p-bar-badge">${type === "ememo" ? "E.MEMO REQUIRED" : "PINNED BANNER"}</span> <strong>${escHtml(title)}</strong>`;
        liveBannerPreview.classList.remove("hidden");
      } else {
        liveBannerPreview.classList.add("hidden");
      }
    }

    liveStagePreview.className = `ig-stage ig-stage-preview theme-${themeKey}`;
    if (bgUrl) {
      liveStagePreview.style.backgroundImage = `linear-gradient(90deg, rgba(15,23,42,0.82) 0%, rgba(15,23,42,0.42) 100%), url('${encodeURI(bgUrl)}')`;
      liveStagePreview.style.backgroundSize = bgFit;
      liveStagePreview.style.backgroundRepeat = "no-repeat";
      liveStagePreview.style.backgroundPosition = "center";
    } else {
      liveStagePreview.style.backgroundImage = "";
      liveStagePreview.style.backgroundSize = "";
    }

    const ctaHtml = ctaUrl ? `<span class="ig-cta-btn">${escHtml(ctaLabel || "Open Resource →")}</span>` : "";
    liveStagePreview.innerHTML = `
      <div class="ig-copy-col">
        <span class="ig-pill-badge">${escHtml(subtitle)}</span>
        <h2 class="ig-headline">${escHtml(title)}</h2>
        <p class="ig-message">${escHtml(body)}</p>
        ${ctaHtml}
      </div>
      <div class="ig-art-col">${bgUrl ? "" : themeObj.svg}</div>
    `;
  }

  function renderThemePicker() {
    if (!themePickerEl) return;
    themePickerEl.innerHTML = Object.entries(INFOGRAPHIC_THEMES).map(([id, t]) => `
      <button type="button" class="bc-theme-card ${selectedTheme === id ? "selected" : ""}" data-themeid="${id}">
        <div class="bc-theme-preview" style="background:${t.swatch}"></div>
        <strong>${t.name}</strong>
        <span>${t.desc}</span>
      </button>
    `).join("");
    themePickerEl.querySelectorAll(".bc-theme-card").forEach(btn => {
      btn.onclick = () => {
        selectedTheme = btn.dataset.themeid;
        renderThemePicker();
        updateLivePreview();
      };
    });
  }

  function syncComposerRules() {
    const type = typeSelect.value;
    const cfg = BROADCAST_TYPES[type] || BROADCAST_TYPES.announcement;

    if (type === "birthday") {
      durationSelect.value = "1";
      durationSelect.disabled = true;
      customDaysWrap.classList.add("hidden");
    } else {
      durationSelect.disabled = false;
      customDaysWrap.classList.toggle("hidden", durationSelect.value !== "custom");
    }

    if (type === "ememo") {
      persistentCheck.checked = true;
      persistentCheck.disabled = true;
      reqAckCheck.checked = true;
      reqAckCheck.disabled = true;
    } else {
      persistentCheck.disabled = false;
      reqAckCheck.disabled = false;
    }

    const mode = audienceModeSelect.value;
    rolesWrap.classList.toggle("hidden", mode !== "roles");
    specificWrap.classList.toggle("hidden", mode !== "specific");

    if (!editIdInput.value && cfg.defaultTheme) {
      selectedTheme = cfg.defaultTheme;
      renderThemePicker();
    }
    updateDenominatorPreview();
    updateLivePreview();
  }

  function renderPillList(container, queryStr, setRef, activeClass, prefix) {
    if (!container) return;
    const q = (queryStr || "").trim().toLowerCase();
    const list = directoryUsers.filter(u =>
      !q || (u.name || "").toLowerCase().includes(q) || u.email.includes(q) || (u.role || "").toLowerCase().includes(q)
    );
    container.innerHTML = list.map(u => {
      const active = setRef.has(u.email);
      const label = u.name ? `${u.name} (${u.role || "user"})` : u.email;
      return `<span class="bc-user-pill ${active ? activeClass : ""}" data-em="${escHtml(u.email)}">${active ? "✓ " : ""}${prefix}${escHtml(label)}</span>`;
    }).join("") || `<span class="bc-hint">No matching users.</span>`;

    container.querySelectorAll(".bc-user-pill").forEach(pill => {
      pill.onclick = () => {
        const em = pill.dataset.em;
        if (setRef.has(em)) setRef.delete(em);
        else setRef.add(em);
        renderAudienceSelectors();
      };
    });
  }

  function renderAudienceSelectors() {
    renderPillList(includeListEl, includeSearch?.value, selectedIncludes, "selected", "");
    renderPillList(excludeListEl, excludeSearch?.value, selectedExcludes, "excluded", "🚫 ");
    renderPillList(tagListEl, tagSearch?.value, selectedTags, "selected", "@");
    updateDenominatorPreview();
  }

  function updateDenominatorPreview() {
    if (!denomPill) return;
    const draftObj = {
      audienceMode: audienceModeSelect?.value || "all",
      targetRoles: [...selectedRoles],
      includedUsers: [...selectedIncludes],
      excludedUsers: [...selectedExcludes]
    };
    const resolved = resolveAudienceEmails(draftObj);
    denomPill.textContent = `Target Denominator: ${resolved.length} User(s) (Excl: ${selectedExcludes.size})`;
  }

  // ===== FIXED PERSISTENT ACKNOWLEDGMENT WRITE (Optimistic local merge) =====
  async function saveUserState(broadcastId, patch) {
    const stateId = `${broadcastId}_${email}`;
    const existing = userStates.get(broadcastId) || {};
    const alreadyAcked = isAckedState(existing);
    const nextState = (patch.acknowledged || alreadyAcked) ? "acknowledged" : (patch.state || existing.state || "seen");

    const localRecord = {
      ...existing,
      broadcastId,
      email,
      name: user.displayName || email,
      role: normalizedRole,
      state: nextState,
      ...(patch.acknowledged || alreadyAcked ? { acknowledgedAt: existing.acknowledgedAt || new Date() } : {})
    };
    // Immediately update local cache so UI reflects true status right away
    userStates.set(broadcastId, localRecord);

    await setDoc(doc(db, "broadcastStates", stateId), {
      broadcastId,
      email,
      name: user.displayName || email,
      role: normalizedRole,
      seenAt: existing.seenAt || serverTimestamp(),
      state: nextState,
      updatedAt: serverTimestamp(),
      ...(patch.acknowledged ? { acknowledgedAt: serverTimestamp() } : {})
    }, { merge: true });
  }

  async function toggleReaction(broadcast, emojiKey) {
    if (broadcast.type === "ememo") return;
    const rxId = `${broadcast.id}_${email}`;
    const existing = allReactionsCache.find(r => r.broadcastId === broadcast.id && r.email === email);

    if (existing && existing.emoji === emojiKey) {
      await deleteDoc(doc(db, "broadcastReactions", rxId));
    } else {
      await setDoc(doc(db, "broadcastReactions", rxId), {
        broadcastId: broadcast.id,
        email,
        name: user.displayName || email,
        emoji: emojiKey,
        updatedAt: serverTimestamp()
      });
    }
    await loadReactionsForBroadcast(broadcast.id);
    renderReactionBar(broadcast);
  }

  async function loadReactionsForBroadcast(broadcastId) {
    try {
      const snap = await getDocs(query(collection(db, "broadcastReactions"), where("broadcastId", "==", broadcastId)));
      const others = allReactionsCache.filter(r => r.broadcastId !== broadcastId);
      allReactionsCache = [...others, ...snap.docs.map(d => ({ id: d.id, ...d.data() }))];
    } catch (e) {}
  }

  function renderReactionBar(b) {
    if (b.type === "ememo") {
      reactionBar.classList.add("hidden");
      return;
    }
    reactionBar.classList.remove("hidden");
    const list = allReactionsCache.filter(r => r.broadcastId === b.id);
    const myRx = list.find(r => r.email === email)?.emoji || null;
    const counts = {};
    Object.keys(REACTION_CATALOG).forEach(k => { counts[k] = 0; });
    list.forEach(r => { if (counts[r.emoji] !== undefined) counts[r.emoji] += 1; });

    emojiButtonsEl.innerHTML = Object.entries(REACTION_CATALOG).map(([key, cfg]) => `
      <button type="button" class="ig-emoji-btn ${myRx === key ? "active" : ""}" data-rx="${key}" title="${cfg.label}">
        <span>${cfg.emoji}</span><span>${cfg.label}</span>${counts[key] > 0 ? `<strong>${counts[key]}</strong>` : ""}
      </button>
    `).join("");

    emojiButtonsEl.querySelectorAll("[data-rx]").forEach(btn => {
      btn.onclick = () => toggleReaction(b, btn.dataset.rx);
    });

    if (list.length > 0) {
      const topEmojis = Object.entries(counts).filter(([, c]) => c > 0).sort((a, b2) => b2[1] - a[1]).slice(0, 3).map(([k]) => REACTION_CATALOG[k].emoji).join(" ");
      whoReactedBtn.textContent = `${topEmojis} ${list.length} reacted — See who`;
      whoReactedBtn.classList.remove("hidden");
      whoReactedBtn.onclick = () => openReactionsPopover(b.id);
    } else {
      whoReactedBtn.classList.add("hidden");
    }
  }

  function openReactionsPopover(broadcastId) {
    const list = allReactionsCache.filter(r => r.broadcastId === broadcastId);
    selectedReactionFilter = "all";
    const draw = () => {
      const counts = { all: list.length };
      Object.keys(REACTION_CATALOG).forEach(k => { counts[k] = list.filter(x => x.emoji === k).length; });
      reactTabsEl.innerHTML = [
        `<button type="button" class="bc-hub-tab ${selectedReactionFilter === "all" ? "active" : ""}" data-rf="all">All (${counts.all})</button>`,
        ...Object.entries(REACTION_CATALOG).filter(([k]) => counts[k] > 0).map(([k, cfg]) => `<button type="button" class="bc-hub-tab ${selectedReactionFilter === k ? "active" : ""}" data-rf="${k}">${cfg.emoji} ${counts[k]}</button>`)
      ].join("");
      reactTabsEl.querySelectorAll("[data-rf]").forEach(btn => { btn.onclick = () => { selectedReactionFilter = btn.dataset.rf; draw(); }; });
      const filtered = selectedReactionFilter === "all" ? list : list.filter(x => x.emoji === selectedReactionFilter);
      reactListEl.innerHTML = filtered.map(r => {
        const cfg = REACTION_CATALOG[r.emoji] || { emoji: "👍", label: "Reacted" };
        return `<div class="bc-user-row"><div><strong>${escHtml(r.name || r.email)}</strong><div style="font-size:0.72rem;color:#64748b;">${escHtml(r.email)}</div></div><span>${cfg.emoji} <small>${cfg.label}</small></span></div>`;
      }).join("") || `<p style="color:#64748b;">No reactions yet.</p>`;
    };
    draw();
    reactModal.classList.remove("hidden");
  }

  async function openInfographicCard(b) {
    currentViewing = b;
    viewerShell.classList.remove("is-fullscreen");
    fsBtn.textContent = "⛶ Fullscreen";
    extraDrawer.classList.add("hidden");
    docPreviewWrap.classList.add("hidden");
    docFrame.src = "";

    await saveUserState(b.id, { state: userStates.get(b.id)?.state || "seen" });
    if (b.type !== "ememo") await loadReactionsForBroadcast(b.id);

    const themeKey = INFOGRAPHIC_THEMES[b.theme] ? b.theme : "ocean-monitor";
    const themeObj = INFOGRAPHIC_THEMES[themeKey];
    const typeCfg = BROADCAST_TYPES[b.type] || BROADCAST_TYPES.announcement;
    const isAcked = isAckedState(userStates.get(b.id));
    const needsAck = b.type === "ememo" || b.requiresAck === true;
    const persistent = b.type === "ememo" || b.isPersistent === true;
    const dueInfo = getDueInfo(b);

    if (popupQueue.length > 1) {
      const pos = popupQueue.findIndex(x => x.id === b.id);
      queuePill.textContent = `${pos >= 0 ? pos + 1 : 1} of ${popupQueue.length}`;
      queuePill.classList.remove("hidden");
      if (closeAllBtn) closeAllBtn.classList.remove("hidden");
      if (nextBtn) nextBtn.classList.remove("hidden");
    } else {
      queuePill.classList.add("hidden");
      if (closeAllBtn) closeAllBtn.classList.add("hidden");
      if (nextBtn) nextBtn.classList.add("hidden");
    }

    if (persistPill) persistPill.classList.toggle("hidden", !(persistent && !isAcked));
    if (dueInfo && needsAck && !isAcked) {
      duePill.textContent = dueInfo.label;
      duePill.className = `ig-due-pill ${dueInfo.pillCss}`;
      duePill.classList.remove("hidden");
    } else {
      duePill.classList.add("hidden");
    }

    stageEl.className = `ig-stage theme-${themeKey}`;
    if (b.customBgUrl) {
      stageEl.style.backgroundImage = `linear-gradient(90deg, rgba(15,23,42,0.85) 0%, rgba(15,23,42,0.45) 100%), url('${encodeURI(b.customBgUrl)}')`;
      stageEl.style.backgroundSize = b.customBgFit || "cover";
      stageEl.style.backgroundRepeat = "no-repeat";
      stageEl.style.backgroundPosition = "center";
    } else {
      stageEl.style.backgroundImage = "";
      stageEl.style.backgroundSize = "";
    }

    const tags = Array.isArray(b.taggedUsers) ? b.taggedUsers : [];
    const tagHtml = tags.length ? `<div class="ig-tagged-row">${tags.map(t => `<span class="ig-tag-chip">@${escHtml(t)}</span>`).join("")}</div>` : "";
    const ctaHtml = b.ctaUrl ? `<a href="${escHtml(b.ctaUrl)}" target="_blank" rel="noopener" class="ig-cta-btn">${escHtml(b.ctaLabel || "Open Resource →")}</a>` : "";

    stageEl.innerHTML = `
      <div class="ig-copy-col">
        <span class="ig-pill-badge">${escHtml(b.subtitle || typeCfg.label)}</span>
        <h2 class="ig-headline">${escHtml(b.title)}</h2>
        <p class="ig-message">${escHtml(b.body)}</p>
        ${tagHtml}
        ${ctaHtml}
      </div>
      <div class="ig-art-col">${b.customBgUrl ? "" : themeObj.svg}</div>
    `;

    renderReactionBar(b);

    if (b.previewUrl) {
      toggleDocBtn.classList.remove("hidden");
      toggleDocBtn.textContent = "View Attachment in App";
      downloadDocBtn.classList.remove("hidden");
      downloadDocBtn.href = b.downloadUrl || b.viewUrl || b.previewUrl;
    } else {
      toggleDocBtn.classList.add("hidden");
      downloadDocBtn.classList.add("hidden");
    }

    if (needsAck) {
      ackTriggerBtn.classList.remove("hidden");
      ackTriggerBtn.disabled = isAcked;
      ackTriggerBtn.textContent = isAcked ? "✓ Acknowledged" : (b.type === "ememo" ? "Read & Acknowledge E.Memo" : "Acknowledge");
    } else {
      ackTriggerBtn.classList.add("hidden");
    }

    footerMeta.textContent = `Posted by ${b.createdByName || b.createdBy || "Management"}${isAcked ? " • Acknowledged" : ""}`;
    viewerModal.classList.remove("hidden");
  }

  function advanceQueueOrClose() {
    if (currentViewing) popupQueue = popupQueue.filter(x => x.id !== currentViewing.id);
    if (popupQueue.length > 0) openInfographicCard(popupQueue[0]);
    else {
      viewerModal.classList.add("hidden");
      docFrame.src = "";
      currentViewing = null;
      evaluateSurfaces();
    }
  }

  function evaluateSurfaces() {
    const mine = allBroadcasts.filter(b => isTargetedToMe(b) && isCurrentlyActive(b));

    // Pop up ALL active targeted notifications on every login
    mine.forEach(b => {
      if (!promptedThisSession.has(b.id)) {
        promptedThisSession.add(b.id);
        popupQueue.push(b);
      }
    });

    if (!currentViewing && popupQueue.length > 0 && viewerModal.classList.contains("hidden")) {
      openInfographicCard(popupQueue[0]);
    }

    // Persistent Top Header Banner (shows every persistent or unacked E.Memo/due-soon post)
    const bars = mine.filter(b => {
      const isAcked = isAckedState(userStates.get(b.id));
      const needsAck = b.type === "ememo" || b.requiresAck === true;
      const dueInfo = getDueInfo(b);
      if (b.type === "ememo" && !isAcked) return true;
      if (needsAck && !isAcked && dueInfo && (dueInfo.status === "overdue" || dueInfo.status === "due-soon")) return true;
      if (b.isPersistent && !isAcked) return true;
      return false;
    });

    stackEl.innerHTML = bars.map(b => {
      const dueInfo = getDueInfo(b);
      const css = b.type === "ememo" ? "p-ememo" : (dueInfo?.css || "p-standard");
      const badge = b.type === "ememo"
        ? (dueInfo ? `E.MEMO • ${dueInfo.label}` : "E.MEMO REQUIRED")
        : (dueInfo ? `${BROADCAST_TYPES[b.type]?.label} • ${dueInfo.label}` : (BROADCAST_TYPES[b.type]?.label || "PINNED"));
      return `
        <div class="p-bar ${css}">
          <span class="p-bar-badge">${escHtml(badge)}</span>
          <span><strong>${escHtml(b.title)}</strong></span>
          <button type="button" class="p-bar-btn" data-openbc="${b.id}">Open</button>
        </div>
      `;
    }).join("");

    stackEl.querySelectorAll("[data-openbc]").forEach(btn => {
      btn.onclick = () => {
        const b = allBroadcasts.find(x => x.id === btn.dataset.openbc);
        if (b) openInfographicCard(b);
      };
    });

    // Bell Badge & Tray
    const pendingCount = mine.filter(b => {
      const st = userStates.get(b.id);
      if (!st) return true;
      if ((b.type === "ememo" || b.requiresAck) && !isAckedState(st)) return true;
      return false;
    }).length;

    bellBadge.textContent = String(pendingCount);
    bellBadge.classList.toggle("hidden", pendingCount === 0);

    trayListEl.innerHTML = mine.length ? mine.map(b => {
      const st = userStates.get(b.id);
      const dueInfo = getDueInfo(b);
      const statusText = isAckedState(st) ? "✓ Done" : (dueInfo?.label || (b.type === "ememo" ? "Action Req" : "Active"));
      return `
        <div class="notif-item" data-traybc="${b.id}">
          <div class="notif-item-top">
            <span class="notif-type-tag">${escHtml(BROADCAST_TYPES[b.type]?.label || b.type)}</span>
            <span style="font-size:0.7rem;font-weight:700;color:#475569;">${escHtml(statusText)}</span>
          </div>
          <strong>${escHtml(b.title)}</strong>
          <p>${escHtml(b.body)}</p>
        </div>
      `;
    }).join("") : `<div style="padding:1.25rem;text-align:center;font-size:0.82rem;color:#64748b;">No active broadcasts.</div>`;

    trayListEl.querySelectorAll("[data-traybc]").forEach(row => {
      row.onclick = () => {
        trayEl.classList.add("hidden");
        const b = allBroadcasts.find(x => x.id === row.dataset.traybc);
        if (b) openInfographicCard(b);
      };
    });
  }

  // Viewer Controls
  bellBtn.onclick = (e) => { e.stopPropagation(); trayEl.classList.toggle("hidden"); };
  document.addEventListener("click", (e) => {
    if (!trayEl.contains(e.target) && e.target !== bellBtn) trayEl.classList.add("hidden");
  });
  document.getElementById("close-reactions-detail-btn").onclick = () => reactModal.classList.add("hidden");

  fsBtn.onclick = () => {
    const isFs = viewerShell.classList.toggle("is-fullscreen");
    fsBtn.textContent = isFs ? "❐ Exit Fullscreen" : "⛶ Fullscreen";
  };

  if (nextBtn) {
    nextBtn.onclick = () => {
      if (popupQueue.length <= 1 || !currentViewing) return;
      const idx = popupQueue.findIndex(x => x.id === currentViewing.id);
      const nextItem = popupQueue[(idx + 1) % popupQueue.length];
      openInfographicCard(nextItem);
    };
  }

  if (closeAllBtn) {
    closeAllBtn.onclick = () => {
      popupQueue = [];
      viewerModal.classList.add("hidden");
      docFrame.src = "";
      currentViewing = null;
      evaluateSurfaces();
    };
  }

  closeTrayBtn.onclick = async () => {
    if (currentViewing) {
      const st = userStates.get(currentViewing.id);
      const isAcked = isAckedState(st);
      const persistent = currentViewing.type === "ememo" || currentViewing.isPersistent;
      await saveUserState(currentViewing.id, { state: isAcked ? "acknowledged" : (persistent ? "minimized" : "tray") });
    }
    advanceQueueOrClose();
  };

  toggleDocBtn.onclick = () => {
    if (!currentViewing?.previewUrl) return;
    const willShow = docPreviewWrap.classList.contains("hidden");
    extraDrawer.classList.toggle("hidden", !willShow);
    docPreviewWrap.classList.toggle("hidden", !willShow);
    if (willShow) docFrame.src = currentViewing.previewUrl;
    toggleDocBtn.textContent = willShow ? "Hide Preview" : "View Attachment in App";
  };

  ackTriggerBtn.onclick = () => {
    if (!currentViewing) return;
    if (currentViewing.type === "ememo") {
      confirmNameEl.textContent = `"${currentViewing.title}"`;
      understandCheck.checked = false;
      finalSignBtn.disabled = true;
      confirmModal.classList.remove("hidden");
    } else {
      saveUserState(currentViewing.id, { state: "acknowledged", acknowledged: true }).then(advanceQueueOrClose);
    }
  };
  understandCheck.onchange = () => { finalSignBtn.disabled = !understandCheck.checked; };
  document.getElementById("cancel-ememo-confirm-btn").onclick = () => confirmModal.classList.add("hidden");
  finalSignBtn.onclick = async () => {
    if (!currentViewing || !understandCheck.checked) return;
    finalSignBtn.disabled = true;
    await saveUserState(currentViewing.id, { state: "acknowledged", acknowledged: true });
    confirmModal.classList.add("hidden");
    advanceQueueOrClose();
  };

  // Delete Confirmation Modal
  const closeDelModal = () => { pendingDeleteId = null; delModal?.classList.add("hidden"); };
  document.getElementById("bc-delete-cancel-x").onclick = closeDelModal;
  document.getElementById("bc-delete-cancel-btn").onclick = closeDelModal;
  if (delConfirmBtn) {
    delConfirmBtn.onclick = async () => {
      if (!pendingDeleteId) return;
      delConfirmBtn.disabled = true;
      try {
        await deleteDoc(doc(db, "broadcasts", pendingDeleteId));
        closeDelModal();
        await refreshDashboardData();
      } finally {
        delConfirmBtn.disabled = false;
      }
    };
  }

  // Composer & Hub Controls
  if (isManagerOrAdmin) {
    typeSelect.onchange = syncComposerRules;
    durationSelect.onchange = syncComposerRules;
    audienceModeSelect.onchange = syncComposerRules;
    includeSearch.oninput = renderAudienceSelectors;
    excludeSearch.oninput = renderAudienceSelectors;
    tagSearch.oninput = renderAudienceSelectors;
    [titleInput, subtitleInput, bodyInput, ctaLabelInput, ctaUrlInput, bgUrlInput, bgFitSelect, persistentCheck].forEach(el => {
      if (el) el.addEventListener("input", updateLivePreview);
      if (el) el.addEventListener("change", updateLivePreview);
    });

    document.getElementById("open-broadcast-modal-btn").onclick = openComposerForCreate;
    document.getElementById("close-broadcast-modal-btn").onclick = () => composerModal.classList.add("hidden");
    document.getElementById("cancel-broadcast-btn").onclick = () => composerModal.classList.add("hidden");
    document.getElementById("save-draft-btn").onclick = () => { submitMode = "draft"; };
    document.getElementById("publish-broadcast-btn").onclick = () => { submitMode = "active"; };

    document.getElementById("open-manage-hub-btn").onclick = async () => {
      selectedHubBroadcastId = null;
      hubModal.classList.remove("hidden");
      await refreshDashboardData();
    };
    document.getElementById("close-manage-hub-btn").onclick = () => hubModal.classList.add("hidden");

    if (hubSearchInput) hubSearchInput.oninput = renderDashboard;
    if (hubTypeFilter) hubTypeFilter.onchange = renderDashboard;
    if (hubSortSelect) hubSortSelect.onchange = renderDashboard;

    document.querySelectorAll(".bc-hub-tab").forEach(tab => {
      tab.onclick = () => {
        document.querySelectorAll(".bc-hub-tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");
        currentHubTab = tab.dataset.hubtab;
        selectedHubBroadcastId = null;
        renderDashboard();
      };
    });

    formEl.onsubmit = async (e) => {
      e.preventDefault();
      const type = typeSelect.value;
      if (type === "ememo" && !isAdmin) { statusEl.textContent = "Only Admins can publish E.Memos."; return; }
      const mode = audienceModeSelect.value;
      if (mode === "specific" && selectedIncludes.size === 0) { statusEl.textContent = "Select at least one user."; return; }

      const pubBtn = document.getElementById("publish-broadcast-btn");
      const drBtn = document.getElementById("save-draft-btn");
      pubBtn.disabled = true; drBtn.disabled = true;
      statusEl.textContent = submitMode === "draft" ? "Saving draft..." : "Publishing...";

      try {
        const title = titleInput.value.trim();
        const subtitle = subtitleInput.value.trim();
        const body = bodyInput.value.trim();
        const ctaLabel = ctaLabelInput.value.trim();
        const ctaUrl = ctaUrlInput.value.trim();
        const customBgUrl = bgUrlInput.value.trim();
        const customBgFit = bgFitSelect?.value || "cover";
        const dueRaw = dueDateInput.value;
        const dueAt = dueRaw ? Timestamp.fromDate(new Date(dueRaw)) : null;

        let days = durationSelect.value === "custom" ? Math.min(30, Math.max(1, Number(customDaysInput.value) || 7)) : Number(durationSelect.value) || 7;
        if (type === "birthday") days = 1;
        const expiresAt = Timestamp.fromMillis(Date.now() + days * 86400000);

        let attachmentMeta = editingExistingAttachment;
        const file = document.getElementById("bc-file").files?.[0];
        if (file) {
          statusEl.textContent = "Uploading attachment to Google Drive...";
          attachmentMeta = await uploadFileToDrive(title, file, type);
        }

        const existingId = editIdInput.value;
        const existingDoc = existingId ? allBroadcasts.find(x => x.id === existingId) : null;
        const id = existingId || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

        await setDoc(doc(db, "broadcasts", id), {
          type, status: submitMode, theme: selectedTheme, title, subtitle, body,
          ctaLabel: ctaLabel || null, ctaUrl: ctaUrl || null,
          customBgUrl: customBgUrl || null, customBgFit,
          audienceMode: mode, sendToAll: mode === "all",
          targetRoles: [...selectedRoles], includedUsers: [...selectedIncludes],
          excludedUsers: [...selectedExcludes], taggedUsers: [...selectedTags],
          isPersistent: type === "ememo" ? true : persistentCheck.checked,
          requiresAck: type === "ememo" ? true : reqAckCheck.checked,
          durationDays: days, expiresAt, dueAt,
          driveFileId: attachmentMeta?.fileId || null, fileName: attachmentMeta?.fileName || null,
          previewUrl: attachmentMeta?.previewUrl || null, downloadUrl: attachmentMeta?.downloadUrl || null,
          viewUrl: attachmentMeta?.viewUrl || null,
          createdBy: existingDoc?.createdBy || email,
          createdByName: existingDoc?.createdByName || user.displayName || email,
          createdByRole: existingDoc?.createdByRole || normalizedRole,
          updatedBy: email, createdAt: existingDoc?.createdAt || serverTimestamp(), updatedAt: serverTimestamp()
        });

        composerModal.classList.add("hidden");
        formEl.reset();
        if (!hubModal.classList.contains("hidden")) await refreshDashboardData();
      } catch (err) {
        statusEl.textContent = err.message || "Failed to save broadcast.";
      } finally {
        pubBtn.disabled = false; drBtn.disabled = false;
      }
    };
  }

  function openComposerForCreate() {
    editIdInput.value = "";
    editingExistingAttachment = null;
    existingFileNote.textContent = "";
    statusEl.textContent = "";
    formEl.reset();
    if (bgFitSelect) bgFitSelect.value = "cover";
    selectedRoles = new Set(["admin", "manager", "user"]);
    selectedIncludes.clear(); selectedExcludes.clear(); selectedTags.clear();
    audienceModeSelect.value = "all";
    document.getElementById("broadcast-modal-title").textContent = "Create Infographic Broadcast";
    populateComposerOptions();
    updateLivePreview();
    composerModal.classList.remove("hidden");
  }

  function openComposerForEdit(b) {
    editIdInput.value = b.id;
    statusEl.textContent = "";
    document.getElementById("broadcast-modal-title").textContent = `Edit Broadcast (${b.status.toUpperCase()})`;
    typeSelect.value = b.type;
    selectedTheme = b.theme || "ocean-monitor";
    audienceModeSelect.value = b.audienceMode || (b.sendToAll === false ? "specific" : "all");
    selectedRoles = new Set(b.targetRoles || ["admin", "manager", "user"]);
    selectedIncludes = new Set(b.includedUsers || []);
    selectedExcludes = new Set(b.excludedUsers || []);
    selectedTags = new Set(b.taggedUsers || []);
    persistentCheck.checked = Boolean(b.isPersistent);
    reqAckCheck.checked = Boolean(b.requiresAck);

    titleInput.value = b.title || "";
    subtitleInput.value = b.subtitle || "";
    bodyInput.value = b.body || "";
    ctaLabelInput.value = b.ctaLabel || "";
    ctaUrlInput.value = b.ctaUrl || "";
    bgUrlInput.value = b.customBgUrl || "";
    if (bgFitSelect) bgFitSelect.value = b.customBgFit || "cover";

    if (b.dueAt?.toDate) {
      const d = b.dueAt.toDate();
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      dueDateInput.value = d.toISOString().slice(0, 16);
    } else dueDateInput.value = "";

    const presets = ["1", "3", "5", "7", "14", "30"];
    if (presets.includes(String(b.durationDays))) durationSelect.value = String(b.durationDays);
    else { durationSelect.value = "custom"; customDaysInput.value = b.durationDays || 7; }

    editingExistingAttachment = b.previewUrl ? { fileId: b.driveFileId, fileName: b.fileName, previewUrl: b.previewUrl, downloadUrl: b.downloadUrl, viewUrl: b.viewUrl } : null;
    existingFileNote.textContent = b.fileName ? `Current file: ${b.fileName}` : "";

    syncComposerRules();
    renderThemePicker();
    renderAudienceSelectors();
    updateLivePreview();
    hubModal.classList.add("hidden");
    composerModal.classList.remove("hidden");
  }

  async function uploadFileToDrive(title, file, broadcastType) {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const res = await fetch(APPS_SCRIPT_UPLOAD_URL, {
      method: "POST", redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ title, fileName: file.name, mimeType: file.type || "application/pdf", broadcastType, fileBase64: base64, actorEmail: email, actorRole: normalizedRole })
    });
    const out = await res.json();
    if (!res.ok || !out.ok) throw new Error(out.error || "Drive upload failed");
    return out;
  }

  async function refreshDashboardData() {
    hubListEl.innerHTML = `<p style="color:#64748b;">Loading completion, sentiment &amp; mood analytics...</p>`;
    try {
      const [stSnap, rxSnap, mSnap] = await Promise.all([
        getDocs(collection(db, "broadcastStates")),
        getDocs(collection(db, "broadcastReactions")),
        getDocs(collection(db, "moodResponses"))
      ]);
      allStatesCache = stSnap.docs.map(d => d.data());
      allReactionsCache = rxSnap.docs.map(d => d.data());
      allMoodCache = mSnap.docs.map(d => d.data());
    } catch (e) {}
    renderDashboard();
  }

  function renderDashboard() {
    const now = Date.now();
    const activePosts = allBroadcasts.filter(b => b.status === "active");
    const ememoPosts = activePosts.filter(b => b.type === "ememo");
    const draftPosts = allBroadcasts.filter(b => b.status === "draft");
    const ackPosts = activePosts.filter(b => b.type === "ememo" || b.requiresAck);

    let overdueItems = 0;
    ackPosts.forEach(b => {
      const dueMs = b.dueAt?.toMillis ? b.dueAt.toMillis() : 0;
      if (!dueMs || dueMs >= now) return;
      const targets = resolveAudienceEmails(b);
      const acked = new Set(allStatesCache.filter(s => s.broadcastId === b.id && isAckedState(s)).map(s => s.email));
      if (targets.some(t => !acked.has(t))) overdueItems += 1;
    });

    kpiStripEl.innerHTML = `
      <div class="bc-kpi-card"><span>Active Broadcasts</span><strong>${activePosts.length}</strong></div>
      <div class="bc-kpi-card"><span>Active E.Memos</span><strong>${ememoPosts.length}</strong></div>
      <div class="bc-kpi-card"><span>Drafts / Pending</span><strong>${draftPosts.length}</strong></div>
      <div class="bc-kpi-card"><span>Past-Due Memos</span><strong style="color:${overdueItems ? "#dc2626" : "#0f172a"};">${overdueItems}</strong></div>
    `;

    // Mood Analytics Tab
    if (currentHubTab === "mood") {
      hubFilterBar?.classList.add("hidden");
      hubListEl.classList.add("hidden");
      hubDetailEl.classList.add("hidden");
      hubMoodEl?.classList.remove("hidden");
      renderMoodAnalytics();
      return;
    }

    hubMoodEl?.classList.add("hidden");
    if (selectedHubBroadcastId) {
      hubFilterBar?.classList.add("hidden");
      hubListEl.classList.add("hidden");
      hubDetailEl.classList.remove("hidden");
      renderBroadcastDrilldown(selectedHubBroadcastId);
      return;
    }

    hubFilterBar?.classList.remove("hidden");
    hubDetailEl.classList.add("hidden");
    hubListEl.classList.remove("hidden");

    const q = (hubSearchInput?.value || "").trim().toLowerCase();
    const cat = hubTypeFilter?.value || "all";
    const sortBy = hubSortSelect?.value || "newest";

    let list = allBroadcasts.filter(b => {
      const expMs = b.expiresAt?.toMillis ? b.expiresAt.toMillis() : 0;
      const expired = b.status === "active" && expMs > 0 && expMs <= now && b.type !== "ememo";
      if (currentHubTab === "draft" && b.status !== "draft") return false;
      if (currentHubTab === "expired" && !expired) return false;
      if (currentHubTab === "ememos" && !(b.status === "active" && b.type === "ememo")) return false;
      if (currentHubTab === "compliance" && !(b.status === "active" && (b.type === "ememo" || b.requiresAck))) return false;
      if (currentHubTab === "active" && !(b.status === "active" && !expired)) return false;
      if (cat !== "all" && b.type !== cat) return false;
      if (q && !(b.title || "").toLowerCase().includes(q) && !(b.body || "").toLowerCase().includes(q) && !(b.createdByName || b.createdBy || "").toLowerCase().includes(q)) return false;
      return true;
    });

    const calcPct = (b) => {
      const targets = resolveAudienceEmails(b);
      if (!targets.length) return 0;
      const ackCount = allStatesCache.filter(s => s.broadcastId === b.id && targets.includes(s.email) && isAckedState(s)).length;
      return Math.round((ackCount / targets.length) * 100);
    };

    if (sortBy === "completion_low") list.sort((a, b) => calcPct(a) - calcPct(b));
    else if (sortBy === "completion_high") list.sort((a, b) => calcPct(b) - calcPct(a));

    hubListEl.innerHTML = list.length ? list.map(b => {
      const targets = resolveAudienceEmails(b);
      const states = allStatesCache.filter(s => s.broadcastId === b.id && targets.includes(s.email));
      const ackCount = states.filter(isAckedState).length;
      const pct = targets.length ? Math.round((ackCount / targets.length) * 100) : 0;
      const needsAck = b.type === "ememo" || b.requiresAck;
      const dueInfo = getDueInfo(b);
      // Permission: Admin OR creator manager (hidden from other managers)
      const canModify = isAdmin || (b.createdBy === email && b.type !== "ememo");
      const rxCount = b.type === "ememo" ? 0 : allReactionsCache.filter(r => r.broadcastId === b.id).length;

      return `
        <div class="bc-hub-item" data-drillid="${b.id}">
          <div style="flex:1;min-width:260px;">
            <strong>${escHtml(b.title)}</strong>
            <span class="notif-type-tag" style="margin-left:0.35rem;">${escHtml(BROADCAST_TYPES[b.type]?.label || b.type)}</span>
            ${dueInfo && needsAck ? `<span class="notif-type-tag" style="margin-left:0.35rem;background:#fee2e2;color:#991b1b;">${escHtml(dueInfo.label)}</span>` : ""}
            <div class="bc-hub-meta">By <strong>${escHtml(b.createdByName || b.createdBy)}</strong> • Audience: ${targets.length}${b.type === "ememo" ? "" : ` • Reactions: ${rxCount}`}</div>
            ${needsAck ? `<div class="bc-hub-meta">Completion: <strong>${ackCount} / ${targets.length} (${pct}%)</strong></div><div class="bc-progress-track"><div class="bc-progress-fill" style="width:${pct}%"></div></div>` : ""}
          </div>
          <div class="bc-hub-btns" onclick="event.stopPropagation();">
            ${canModify ? `<button type="button" class="bc-icon-action" data-previewid="${b.id}" title="Preview">Preview</button>` : ""}
            ${canModify ? `<button type="button" class="bc-icon-action" data-editid="${b.id}" title="Edit">Edit</button>` : ""}
            ${canModify ? `<button type="button" class="bc-icon-action is-delete" data-delid="${b.id}" title="Delete">Delete</button>` : ""}
          </div>
        </div>
      `;
    }).join("") : `<p style="color:#64748b;padding:1rem;">No broadcasts match your filters.</p>`;

    hubListEl.querySelectorAll("[data-drillid]").forEach(row => { row.onclick = () => { selectedHubBroadcastId = row.dataset.drillid; renderDashboard(); }; });
    hubListEl.querySelectorAll("[data-previewid]").forEach(btn => { btn.onclick = () => { const b = allBroadcasts.find(x => x.id === btn.dataset.previewid); if (b) openInfographicCard(b); }; });
    hubListEl.querySelectorAll("[data-editid]").forEach(btn => { btn.onclick = () => { const b = allBroadcasts.find(x => x.id === btn.dataset.editid); if (b) openComposerForEdit(b); }; });
    hubListEl.querySelectorAll("[data-delid]").forEach(btn => {
      btn.onclick = () => {
        const b = allBroadcasts.find(x => x.id === btn.dataset.delid);
        pendingDeleteId = btn.dataset.delid;
        delTitleEl.textContent = `"${b?.title || "this broadcast"}"`;
        delModal.classList.remove("hidden");
      };
    });
  }

  function renderMoodAnalytics() {
    if (!hubMoodEl) return;
    const headcount = directoryUsers.length || 1;
    const todayRows = allMoodCache.filter(m => m.dateKey === todayKey);
    const todayAvg = todayRows.length ? (todayRows.reduce((s, x) => s + Number(x.score || 0), 0) / todayRows.length).toFixed(2) : "—";
    const partPct = Math.round((todayRows.length / headcount) * 100);
    const lowCount = todayRows.filter(m => Number(m.score) <= 2).length;
    const oneOnOneRequests = allMoodCache.filter(m => m.requestOneOnOne);

    // 7-day rolling trend
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const rows = allMoodCache.filter(m => m.dateKey === key);
      const avg = rows.length ? rows.reduce((s, x) => s + Number(x.score || 0), 0) / rows.length : null;
      days.push({ label: key.slice(5), avg, count: rows.length });
    }
    const pts = days.map((d, i) => d.avg ? `${40 + i * 75},${120 - (d.avg / 5) * 90}` : null).filter(Boolean).join(" ");

    // Driver Tag Heatmap
    const driverCounts = {};
    allMoodCache.forEach(m => (m.drivers || []).forEach(dr => { driverCounts[dr] = (driverCounts[dr] || 0) + 1; }));
    const sortedDrivers = Object.entries(driverCounts).sort((a, b) => b[1] - a[1]);
    const maxDr = sortedDrivers[0]?.[1] || 1;

    const alertHtml = (todayAvg !== "—" && Number(todayAvg) < 3.0) || lowCount >= 2
      ? `<div class="mood-alert-strip">⚠️ <strong>Action Threshold Alert:</strong> Today's morale average is <strong>${todayAvg}/5</strong> with <strong>${lowCount}</strong> Stressed/Burned Out check-in(s). Consider a quick team huddle.</div>`
      : "";

    hubMoodEl.innerHTML = `
      ${alertHtml}
      <div class="bc-kpi-strip">
        <div class="bc-kpi-card"><span>Today's Avg Mood</span><strong>${todayAvg} / 5</strong></div>
        <div class="bc-kpi-card"><span>Participation Rate</span><strong>${todayRows.length}/${headcount} (${partPct}%)</strong></div>
        <div class="bc-kpi-card"><span>Stressed / Burned Out</span><strong style="color:${lowCount ? "#dc2626" : "#0f172a"};">${lowCount}</strong></div>
        <div class="bc-kpi-card"><span>1-on-1 Requests</span><strong>${oneOnOneRequests.length}</strong></div>
      </div>

      <div class="mood-chart-box">
        <h4>7-Day Mood Trendline</h4>
        <svg viewBox="0 0 540 140" style="width:100%;max-height:160px;">
          <line x1="30" y1="30" x2="510" y2="30" stroke="#e2e8f0" stroke-dasharray="4"/>
          <line x1="30" y1="75" x2="510" y2="75" stroke="#e2e8f0" stroke-dasharray="4"/>
          <line x1="30" y1="120" x2="510" y2="120" stroke="#cbd5e1"/>
          ${pts ? `<polyline fill="none" stroke="#2563eb" stroke-width="3" points="${pts}"/>` : ""}
          ${days.map((d, i) => `
            <text x="${40 + i * 75}" y="136" font-size="10" fill="#64748b" text-anchor="middle">${d.label}</text>
            ${d.avg ? `<circle cx="${40 + i * 75}" cy="${120 - (d.avg / 5) * 90}" r="4.5" fill="#2563eb"/>` : ""}
          `).join("")}
        </svg>
      </div>

      <div class="bc-detail-grid">
        <div class="mood-chart-box">
          <h4>Driver Tag Heatmap</h4>
          <div class="mood-heat-grid">
            ${sortedDrivers.map(([tag, cnt]) => `
              <div class="mood-heat-row">
                <span>${escHtml(tag)}</span>
                <div class="mood-heat-bar"><div class="mood-heat-fill" style="width:${Math.round((cnt / maxDr) * 100)}%"></div></div>
                <strong>${cnt}</strong>
              </div>
            `).join("") || `<p style="font-size:0.8rem;color:#64748b;">No driver tags logged yet.</p>`}
          </div>
        </div>
        <div class="mood-chart-box">
          <h4>Publish "You Said, We Did" Banner</h4>
          <textarea id="yswd-compose-input" rows="2" style="width:100%;padding:0.5rem;border:1px solid #cbd5e1;border-radius:8px;font-size:0.82rem;" placeholder="e.g. Based on last week's IT tags, we upgraded headset drivers on Floor 2."></textarea>
          <button type="button" id="yswd-publish-btn" class="btn-primary btn-small" style="margin-top:0.5rem;">Post Update to Portal</button>
          ${oneOnOneRequests.length ? `<div style="margin-top:0.85rem;font-size:0.78rem;"><strong>Recent 1-on-1 Requests:</strong> ${oneOnOneRequests.slice(0, 5).map(r => escHtml(r.name || r.email)).join(", ")}</div>` : ""}
        </div>
      </div>
    `;

    const postBtn = document.getElementById("yswd-publish-btn");
    if (postBtn) {
      postBtn.onclick = async () => {
        const msg = (document.getElementById("yswd-compose-input")?.value || "").trim();
        if (!msg) return;
        postBtn.disabled = true;
        await setDoc(doc(db, "moodActions", `${Date.now()}`), { message: msg, createdBy: email, createdAt: serverTimestamp() });
        await loadYSWD();
        postBtn.textContent = "Posted!";
        setTimeout(() => { postBtn.textContent = "Post Update to Portal"; postBtn.disabled = false; }, 1200);
      };
    }
  }

  function renderBroadcastDrilldown(broadcastId) {
    const b = allBroadcasts.find(x => x.id === broadcastId);
    if (!b) return;
    const targets = resolveAudienceEmails(b);
    const stateByEmail = new Map(allStatesCache.filter(s => s.broadcastId === b.id).map(s => [s.email, s]));
    const reactions = b.type === "ememo" ? [] : allReactionsCache.filter(r => r.broadcastId === b.id);
    const dueMs = b.dueAt?.toMillis ? b.dueAt.toMillis() : 0;
    const isPastDue = dueMs > 0 && dueMs < Date.now();

    const completedRows = [];
    const pendingRows = [];
    targets.forEach(em => {
      const userObj = directoryUsers.find(u => u.email === em);
      const display = userObj?.name || em;
      const st = stateByEmail.get(em);
      if (isAckedState(st)) {
        const ts = st.acknowledgedAt?.toDate ? st.acknowledgedAt.toDate().toLocaleString() : "Completed";
        completedRows.push(`<div class="bc-user-row"><span><strong>${escHtml(display)}</strong> <small>(${escHtml(em)})</small></span><span class="badge-done">✓ ${escHtml(ts)}</span></div>`);
      } else {
        const badgeClass = isPastDue ? "badge-overdue" : "badge-pending";
        const label = isPastDue ? "PAST DUE" : (st ? "Seen / Pending" : "Not Opened");
        pendingRows.push(`<div class="bc-user-row"><span><strong>${escHtml(display)}</strong> <small>(${escHtml(em)})</small></span><span class="${badgeClass}">${label}</span></div>`);
      }
    });

    const rxSummaryHtml = b.type === "ememo"
      ? `<p style="font-size:0.82rem;color:#64748b;">Emoji sentiment tracking is disabled on E.Memos.</p>`
      : Object.entries(REACTION_CATALOG).map(([k, cfg]) => {
          const users = reactions.filter(r => r.emoji === k);
          return `<div class="bc-user-row"><span>${cfg.emoji} <strong>${cfg.label}</strong> (${users.length})</span><span style="font-size:0.76rem;color:#475569;">${escHtml(users.map(u => u.name || u.email).join(", ") || "—")}</span></div>`;
        }).join("");

    hubDetailEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;margin-bottom:0.75rem;flex-wrap:wrap;">
        <button type="button" id="back-to-hub-list-btn" class="btn-back btn-small">← Back to List</button>
        <button type="button" id="export-broadcast-csv-btn" class="btn-primary btn-small">Export CSV Report</button>
      </div>
      <h3 style="margin:0 0 0.25rem;">${escHtml(b.title)}</h3>
      <div class="bc-hub-meta" style="margin-bottom:0.85rem;">Denominator: <strong>${targets.length}</strong> • Completed: <strong>${completedRows.length}</strong> • Pending: <strong>${pendingRows.length}</strong></div>
      <div class="bc-detail-grid">
        <div class="bc-detail-panel"><h4>Completed (${completedRows.length})</h4>${completedRows.join("") || `<p style="color:#64748b;font-size:0.8rem;">No completions yet.</p>`}</div>
        <div class="bc-detail-panel"><h4>Pending / Past-Due (${pendingRows.length})</h4>${pendingRows.join("") || `<p style="color:#15803d;font-size:0.8rem;">All targeted users completed!</p>`}</div>
      </div>
      <div class="bc-detail-panel" style="margin-top:0.85rem;"><h4>Audience Sentiment Breakdown</h4>${rxSummaryHtml}</div>
    `;

    document.getElementById("back-to-hub-list-btn").onclick = () => { selectedHubBroadcastId = null; renderDashboard(); };
    document.getElementById("export-broadcast-csv-btn").onclick = () => exportBroadcastCsv(b, targets, stateByEmail, reactions);
  }

  function exportBroadcastCsv(b, targets, stateByEmail, reactions) {
    const rxMap = new Map(reactions.map(r => [r.email, r.emoji]));
    const rows = [["Broadcast Title", "Type", "User Name", "Email", "Status", "Acknowledged At", "Reaction"]];
    targets.forEach(em => {
      const u = directoryUsers.find(x => x.email === em);
      const st = stateByEmail.get(em);
      const status = isAckedState(st) ? "Acknowledged" : (st ? "Seen / Pending" : "Not Opened");
      const ackTs = st?.acknowledgedAt?.toDate ? st.acknowledgedAt.toDate().toISOString() : "";
      const rx = b.type === "ememo" ? "N/A" : (REACTION_CATALOG[rxMap.get(em)]?.label || "");
      rows.push([b.title, b.type, u?.name || "", em, status, ackTs, rx]);
    });
    const csv = rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(b.title || "broadcast").replace(/[^\w.-]+/g, "_")}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Real-time Firestore listeners
  const unsubBc = onSnapshot(collection(db, "broadcasts"), snap => {
    allBroadcasts = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.toMillis ? b.createdAt.toMillis() : (new Date(b.createdAt || 0).getTime() || 0)) - (a.createdAt?.toMillis ? a.createdAt.toMillis() : (new Date(a.createdAt || 0).getTime() || 0)));
    evaluateSurfaces();
  }, err => console.error("[broadcasts]", err));

  const unsubSt = onSnapshot(query(collection(db, "broadcastStates"), where("email", "==", email)), snap => {
    snap.forEach(d => {
      const data = d.data();
      const prev = userStates.get(data.broadcastId);
      // Never downgrade an already acknowledged local record
      if (isAckedState(prev) && !isAckedState(data)) return;
      userStates.set(data.broadcastId, data);
    });
    evaluateSurfaces();
  }, err => console.error("[broadcastStates]", err));

  stopBroadcastListeners = () => { unsubBc(); unsubSt(); };
}

function escHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
// SLB_MOOD_DELEGATION_FALLBACK
document.addEventListener("click", (e) => {
const choice = e.target.closest(".mood-choice");
if (choice) {
const score = Number(choice.dataset.score);
document.querySelectorAll(".mood-choice").forEach((b) => b.classList.remove("selected"));
choice.classList.add("selected");
if (typeof applyMoodAvatar === "function") applyMoodAvatar(score);
const submitBtn = document.getElementById("mood-submit-btn");
if (submitBtn) submitBtn.disabled = false;
return;
}
const skip = e.target.closest("#mood-skip-btn, [data-dismiss='mood'], .mood-later-btn");
if (skip) {
const modal = skip.closest(".bc-overlay, .modal, [id*='mood']");
if (modal) modal.classList.add("hidden");
}
});
