/*!
 * SLBPOS Interactive 3D Emoji Widget — In-Page & Mood Survey Integrated (v3)
 */
(function () {
  "use strict";
  if (window.__SLB3D_MOUNTED__) return;
  window.__SLB3D_MOUNTED__ = true;

  var CATALOG = {"defaultLook":{"hair":"side_part","color":7222807,"hairGear":"none","eyeGear":"none","neckGear":"none","ring":"#2563eb","roam":false},"girls":[["long_straight","Long Straight"],["long_wavy","Long Wavy"],["high_pony","High Ponytail"],["twin_tails","Twin Tails"],["top_bun","Top Bun"],["bob_cut","Chin Bob"],["curly_afro","Curly Afro"],["side_braid","Side Braid"]],"boys":[["short_crop","Short Crop"],["side_part","Side Part"],["pompadour","Pompadour"],["faux_hawk","Faux Hawk"],["buzz","Buzz Cut"],["curly_short","Short Curls"],["man_bun","Man Bun"],["slick_back","Slick Back"]],"colors":[["Jet Black",1315087],["Espresso",2759186],["Chestnut",7222807],["Auburn",9054994],["Copper",12082210],["Honey",13142058],["Platinum",14929822],["Ash Brown",8021584],["Silver",12172484],["Rose",12867434]],"hairAcc":[["none","None","🚫","#334155"],["gold_pins","Gold Hairpins","🧷","#f4c44e"],["pearl_pin","Pearl Barrette","🦪","#fff7ed"],["star_clips","Star Clips","⭐","#fb7185"],["sakura_pin","Sakura Pin","🌸","#fda4af"],["bow","Velvet Bow","🎀","#e11d48"],["flower","Plumeria","🌺","#fbbf24"],["headband","Quilted Band","🎗️","#be123c"],["bandana","Silk Bandana","🧣","#dc2626"],["tiara","Crystal Tiara","💎","#60a5fa"],["crown","Royal Crown","👑","#f59e0b"],["cap","Twill Cap","🧢","#eab308"],["beanie","Knit Beanie","🧶","#7c3aed"],["headset","Studio Headset","🎧","#38bdf8"],["earmuffs","Fleece Muffs","❄️","#fde68a"],["halo","Golden Halo","😇","#fcd34d"],["party","Party Cone","🥳","#ec4899"],["wizard","Wizard Hat","🧙","#6d28d9"],["antenna","Cyber Antenna","📡","#22d3ee"]],"eyeAcc":[["none","None","🚫","#334155"],["monocle","Brass Monocle","🧐","#dba237"],["monocle_silver","Silver Monocle","🔍","#cbd5e1"],["glasses","Tortoise Specs","👓","#9a4a12"],["round_specs","Gold Wire","🤓","#f4c44e"],["shades","Aviators","🕶️","#0f172a"],["wayfarer","Onyx Shades","😎","#1e293b"],["heart_shades","Heart Shades","😍","#e11d48"],["eyepatch","Leather Patch","🏴‍☠️","#181b22"],["mask","Velvet Mask","🎭","#312e81"]],"neckAcc":[["none","None","🚫","#334155"],["bowtie_red","Crimson Bowtie","🎀","#dc2626"],["bowtie_tux","Tuxedo Bowtie","🎩","#111827"],["bowtie_polka","Polka Bowtie","🔵","#1e3a8a"],["necktie_stripe","Striped Deck Tie","👔","#eab308"],["necktie_silk","Silk Power Tie","🍷","#881337"],["collar_dress","Crisp Collar","🤍","#f8fafc"],["collar_tie","Collar & Tie","💼","#1e3a8a"],["collar_bowtie","Tuxedo Collar","🤵","#0f172a"],["peter_pan","Ribbon Collar","🩰","#fda4af"],["scarf","Knit Scarf","🧣","#d97706"],["pearl_choker","Pearl Strand","📿","#fff8ef"],["gold_chain","Gold Chain","⛓️","#f4c44e"]],"rings":[["Emerald","#10b981"],["Royal Blue","#2563eb"],["Violet","#7c3aed"],["Amber Gold","#f59e0b"],["Rose","#e11d48"],["Slate","#334155"]],"reactions":[["love","Love","😍"],["star","Star-Struck","🤩"],["hot","Fired Up","🔥"],["cry","Tears","😢"],["sleep","Sleepy","😴"],["anxious","Sweat","😰"],["angry","Angry","😠"],["dizzy","Dizzy","😵‍💫"]]};

  var scriptEl = document.currentScript || (function () {
    var list = document.querySelectorAll('script[src*="slb-avatar-widget"]');
    return list[list.length - 1];
  })();
  var baseDir = "./avatar/";
  if (scriptEl && scriptEl.src) {
    baseDir = scriptEl.src.replace(/[^/\\?#]+(\?.*)?(#.*)?$/, "");
  }

  if (!document.getElementById("slb3d-widget-css")) {
    var link = document.createElement("link");
    link.id = "slb3d-widget-css";
    link.rel = "stylesheet";
    link.href = baseDir + "slb-avatar-widget.css?v=8";
    document.head.appendChild(link);
  }

  var STAGE_SIZE = 168;
  var MOOD_BY_TEXT = {
    "energized": 5,
    "good": 4,
    "okay": 3,
    "stressed": 2,
    "burned out": 1
  };

  function userKeySuffix() {
    var nameEl = document.getElementById("user-name");
    var raw = (nameEl && nameEl.textContent.trim()) || "guest";
    return raw.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  }

  function loadSavedLook() {
    try {
      var raw = localStorage.getItem("slb3d_look_" + userKeySuffix()) || localStorage.getItem("slb3d_look_default");
      if (raw) return Object.assign({}, CATALOG.defaultLook, JSON.parse(raw));
    } catch (e) {}
    var legacyRing = null;
    try { legacyRing = localStorage.getItem("slb_avatar_ring"); } catch (e) {}
    return Object.assign({}, CATALOG.defaultLook, legacyRing ? { ring: legacyRing } : {});
  }

  var look = loadSavedLook();

  function saveLook() {
    try {
      var str = JSON.stringify(look);
      localStorage.setItem("slb3d_look_" + userKeySuffix(), str);
      
      if (look.ring) localStorage.setItem("slb_avatar_ring", look.ring);
    } catch (e) {}
  }

  function boot() {
    var floater = document.createElement("div");
    floater.className = "slb3d-floater";
    floater.innerHTML =
      '<div class="slb3d-roam-shadow"></div>' +
      '<div class="slb3d-speech" id="slb3d-speech"></div>' +
      '<iframe id="slb3d-iframe" title="Interactive 3D Emoji" allowtransparency="true"></iframe>' +
      '<div class="slb3d-hit" id="slb3d-hit" title="Click to boop · Drag to move · Double-click to dock"></div>' +
      '<div class="slb3d-hud">' +
        '<button type="button" id="slb3d-mood-btn">Mood</button>' +
        '<button type="button" id="slb3d-roam-btn">Roam</button>' +
        '<button type="button" id="slb3d-dock-btn">Dock</button>' +
        '<button type="button" id="slb3d-style-btn">Style</button>' +
      '</div>';
    floater.style.position = "fixed"; document.body.appendChild(floater);

    var iframe = floater.querySelector("#slb3d-iframe");
    iframe.src = baseDir + "avatar-engine.html?transparent=1&v=5";

    var speechEl = floater.querySelector("#slb3d-speech");
    var hitEl = floater.querySelector("#slb3d-hit");
    var moodBtn = floater.querySelector("#slb3d-mood-btn");
    var roamBtn = floater.querySelector("#slb3d-roam-btn");
    var dockBtn = floater.querySelector("#slb3d-dock-btn");
    var styleBtn = floater.querySelector("#slb3d-style-btn");

    var lastSent = { mood: null, name: null, styleKey: null };
function post(msg, force) {
  if (!iframe || !iframe.contentWindow || !msg) return;
  if (msg.type === "tw:mood") {
    if (!force && lastSent.mood === msg.mood) return;
    lastSent.mood = msg.mood;
  } else if (msg.type === "tw:name") {
    if (!force && lastSent.name === msg.name) return;
    lastSent.name = msg.name;
  } else if (msg.type === "tw:style") {
    var k = JSON.stringify([msg.hair, msg.color, msg.hairGear, msg.eyeGear, msg.neckGear]);
    if (!force && lastSent.styleKey === k) return;
    lastSent.styleKey = k;
  }
  iframe.contentWindow.postMessage(msg, "*");
}

    var speechTimer = null;
    function showBubble(text, dur) {
      if (!text) return;
      speechEl.textContent = text;
      speechEl.classList.add("show");
      clearTimeout(speechTimer);
      speechTimer = setTimeout(function () {
        speechEl.classList.remove("show");
      }, dur || 2600);
    }

    function getDockEl() {
      return (
        document.getElementById("mood-avatar-ring") ||
        document.getElementById("mood-avatar") ||
        document.querySelector(".mood-avatar-ring, [data-slb-avatar]")
      );
    }

    function syncRingVisual() {
      var dock = getDockEl();
      if (!dock) return;
      dock.classList.add("slb3d-dock-ready");
      if (look.ring) {
        
      }
    }

    var lastSyncedMood = 5;
    function setAvatarMood(score) {
      var s = Number(score);
      if (s >= 1 && s <= 5) {
        lastSyncedMood = s;
        post({ type: "tw:mood", mood: s });
      }
    }

    function syncMoodFromPage() {
      var pill = document.getElementById("welcome-mood-pill");
      if (pill && pill.textContent) {
        var txt = pill.textContent.replace(/[^\w\s]/g, "").trim().toLowerCase();
        for (var k in MOOD_BY_TEXT) {
          if (txt.indexOf(k) !== -1) {
            if (MOOD_BY_TEXT[k] !== lastSyncedMood) {
              setAvatarMood(MOOD_BY_TEXT[k]);
            }
            return;
          }
        }
      }
    }

    function syncUserNameFromPage() {
      var uEl = document.getElementById("user-name");
      var h1 = document.getElementById("welcome-heading");
      var name = "";
      if (uEl && uEl.textContent.trim()) {
        name = uEl.textContent.trim().split(/\s+/)[0];
      } else if (h1 && h1.textContent) {
        var m = h1.textContent.match(/Welcome back,\s*([^!👋\n]+)/i);
        if (m) name = m[1].trim();
      }
      if (name) post({ type: "tw:name", name: name });
      return name;
    }

    function sendFullStyle(force) {
      post({ type: "tw:mode", transparent: true }, force);
      post({
        type: "tw:style",
        hair: look.hair,
        color: look.color,
        hairGear: look.hairGear,
        eyeGear: look.eyeGear,
        neckGear: look.neckGear
      }, force);
      syncRingVisual();
      syncMoodFromPage();
      post({ type: "tw:mood", mood: lastSyncedMood }, force);
      syncUserNameFromPage();
    }

    var mode = "docked";
    var isCustomizing = false;
    var curX = 120, curY = 120;
    var targetX = curX, targetY = curY;
    var dragging = false, dragOffX = 0, dragOffY = 0, dragDist = 0;
    var roamTimer = null;

    function updateModeUI() {
      var isAway = (mode !== "docked") && !isCustomizing;
      floater.classList.toggle("is-roaming", isAway);
      floater.classList.toggle("is-customizing", isCustomizing);
      roamBtn.classList.toggle("active", mode === "roaming");
      roamBtn.textContent = mode === "roaming" ? "Roaming" : "Roam";
      var dock = getDockEl();
      if (dock) dock.classList.toggle("slb3d-dock-away", isAway);
      var cb = document.getElementById("slb3d-roam-check");
      if (cb) cb.checked = (mode === "roaming");
    }

    function setMode(nextMode, announce) { if (floater.classList.contains("is-embedded") && nextMode !== "docked") { nextMode = "docked"; }
      mode = nextMode;
      look.roam = (mode === "roaming");
      saveLook();
      updateModeUI();
      clearTimeout(roamTimer);
      if (mode === "roaming") {
        if (announce) showBubble("Exploring the portal!", 2000);
        pickNextRoamSpot(600);
      } else if (mode === "docked" && announce) {
        showBubble("Back at my post!", 1800);
      }
    }

    function pickNextRoamSpot(delay) {
      clearTimeout(roamTimer);
      if (mode !== "roaming") return;
      roamTimer = setTimeout(function () {
        if (mode !== "roaming" || dragging || isCustomizing) {
          pickNextRoamSpot(3000);
          return;
        }
        var candidates = Array.prototype.slice.call(
          document.querySelectorAll(".app-card, .welcome-hero-card, [data-slb-landmark]")
        ).filter(function (el) {
          var r = el.getBoundingClientRect();
          return r.width > 60 && r.height > 30 && r.top > 60 && r.bottom < window.innerHeight - 20;
        });

        if (candidates.length > 0 && Math.random() < 0.78) {
          var pick = candidates[Math.floor(Math.random() * candidates.length)];
          var rect = pick.getBoundingClientRect();
          targetX = Math.max(12, Math.min(window.innerWidth - STAGE_SIZE - 12, rect.right - STAGE_SIZE * 0.72));
          targetY = Math.max(56, Math.min(window.innerHeight - STAGE_SIZE - 20, rect.top - STAGE_SIZE * 0.36));
          var titleEl = pick.querySelector("h3, h2, .app-title");
          if (titleEl && Math.random() < 0.38) {
            setTimeout(function () {
              if (mode === "roaming" && !isCustomizing) {
                showBubble("Checking " + titleEl.textContent.trim() + "!", 2200);
              }
            }, 950);
          }
        } else {
          targetX = 28 + Math.random() * Math.max(80, window.innerWidth - STAGE_SIZE - 56);
          targetY = 68 + Math.random() * Math.max(80, window.innerHeight - STAGE_SIZE - 96);
        }
        pickNextRoamSpot(6000 + Math.random() * 5000);
      }, delay !== undefined ? delay : 4500);
    }

    var initDock = getDockEl();
    if (initDock) {
      var ir = initDock.getBoundingClientRect();
      if (ir.width > 0) {
        curX = targetX = ir.left + ir.width / 2 - STAGE_SIZE / 2;
        curY = targetY = ir.top + ir.height / 2 - STAGE_SIZE / 2 - 4;
      }
      initDock.addEventListener("click", function () {
        if (mode !== "docked") setMode("docked", true);
      });
    }

    function checkPortalVisibility() {
      var authView = document.getElementById("auth-view");
      var portalView = document.getElementById("portal-view");
      if (authView && portalView) {
        var onLogin = !authView.classList.contains("hidden") && portalView.classList.contains("hidden"); var dashSec = document.getElementById("dashboard-section"); var pluginCont = document.getElementById("plugin-container"); var onTool = (pluginCont && !pluginCont.classList.contains("hidden")) || (dashSec && dashSec.classList.contains("hidden")); var moodOpen = !!document.querySelector("#mood-survey-modal:not(.hidden)"); var bcOpen = !!document.querySelector("#infographic-viewer-modal:not(.hidden), #broadcast-modal:not(.hidden)"); var dockEl = getDockEl(); var noDock = !dockEl || dockEl.getBoundingClientRect().width === 0; var hideIt = onLogin || onTool || (noDock && !isCustomizing && !moodOpen && !bcOpen);
        floater.classList.toggle("slb3d-hidden", hideIt);
      }
    }

    function tick() {
      requestAnimationFrame(tick);
      checkPortalVisibility();

      var dock = getDockEl();
      var scale = 1.0; var moodModalOpen = !!document.querySelector("#mood-survey-modal:not(.hidden)"); var broadcastModalOpen = !!document.querySelector("#infographic-viewer-modal:not(.hidden), #broadcast-modal:not(.hidden)"); floater.classList.toggle("is-customizing", isCustomizing); floater.classList.toggle("is-modal-companion", !isCustomizing && (moodModalOpen || broadcastModalOpen));

      if (isCustomizing) {
        var slot = document.getElementById("slb3d-preview-slot");
        if (slot) {
          var sr = slot.getBoundingClientRect();
          if (sr.width > 0) {
            var sz = Math.round(Math.min(sr.width, sr.height) * 0.94);
            floater.style.transform = "none";
            floater.style.left = Math.round(sr.left + (sr.width - sz) / 2) + "px";
            floater.style.top = Math.round(sr.top + (sr.height - sz) / 2) + "px";
            floater.style.width = sz + "px";
            floater.style.height = sz + "px";
            return;
          }
        }
      } else if (!dragging && document.querySelector("#mood-survey-modal:not(.hidden)")) { var md = document.querySelector("#mood-survey-modal .bc-dialog"); if (md) { var mr = md.getBoundingClientRect(); if (mr.width > 0) { var mx = mr.right + 12; if (mx + STAGE_SIZE > window.innerWidth - 12) mx = mr.left - STAGE_SIZE - 12; targetX = Math.max(12, Math.min(window.innerWidth - STAGE_SIZE - 12, mx)); targetY = Math.max(12, Math.min(window.innerHeight - STAGE_SIZE - 12, mr.top + 24)); scale = 0.88; } } } else if (!dragging && document.querySelector("#infographic-viewer-modal:not(.hidden)")) { var ic = document.getElementById("infographic-card-shell"); if (ic) { var ir2 = ic.getBoundingClientRect(); if (ir2.width > 0) { var ix = ir2.right + 12; if (ix + STAGE_SIZE > window.innerWidth - 12) ix = ir2.left - STAGE_SIZE - 12; targetX = Math.max(12, Math.min(window.innerWidth - STAGE_SIZE - 12, ix)); targetY = Math.max(12, Math.min(window.innerHeight - STAGE_SIZE - 12, ir2.top + 24)); scale = 0.88; } } } else if (mode === "docked" && dock && !dragging) {
        var r = dock.getBoundingClientRect();
        if (r.width > 0) {
          targetX = r.left + r.width / 2 - STAGE_SIZE / 2;
          targetY = r.top + r.height / 2 - STAGE_SIZE / 2 - 4;
          scale = Math.max(0.75, Math.min(0.92, (dock.offsetWidth || 92) / 116));
        }
      }

      if (!dragging) {
        var ease = (mode === "docked" || isCustomizing) ? 0.28 : 0.055;
        var dx = targetX - curX;
        var dy = targetY - curY;
        curX += dx * ease;
        curY += dy * ease;

        if (mode !== "docked" && !isCustomizing && Math.hypot(dx, dy) > 6) {
          post({
            type: "tw:tilt",
            yaw: Math.max(-0.55, Math.min(0.55, dx * 0.004)),
            pitch: Math.max(-0.35, Math.min(0.35, dy * 0.003))
          });
        }
      }

      if (floater.classList.contains("is-embedded") || isCustomizing) { floater.style.transform = ""; } else { floater.style.left = "0px"; floater.style.top = "0px"; floater.style.width = STAGE_SIZE + "px"; floater.style.height = STAGE_SIZE + "px"; floater.style.transform = "translate3d(" + curX.toFixed(1) + "px," + curY.toFixed(1) + "px,0) scale(" + scale.toFixed(3) + ")"; }
    }
    requestAnimationFrame(tick);

    var lastGazeX = -99, lastGazeY = -99, lastGazeAt = 0;
    window.addEventListener("pointermove", function (e) {
      if (dragging && !isCustomizing) {
        var nx = Math.max(8, Math.min(window.innerWidth - STAGE_SIZE - 8, e.clientX - dragOffX));
        var ny = Math.max(8, Math.min(window.innerHeight - STAGE_SIZE - 8, e.clientY - dragOffY));
        var vx = nx - curX, vy = ny - curY;
        dragDist += Math.hypot(vx, vy);
        curX = targetX = nx;
        curY = targetY = ny;
        post({
          type: "tw:tilt",
          yaw: Math.max(-1.1, Math.min(1.1, vx * 0.045)),
          pitch: Math.max(-0.7, Math.min(0.7, vy * 0.04)),
          vx: vx * 0.003,
          vy: -vy * 0.003
        });
        return;
      }
      if (!document.hidden && !isCustomizing) {
        var cx = curX + STAGE_SIZE / 2;
        var cy = curY + STAGE_SIZE / 2;
        var gx = Math.max(-1, Math.min(1, (e.clientX - cx) / 280));
        var gy = Math.max(-1, Math.min(1, (e.clientY - cy) / 220));
        var now = performance.now();
        if (now - lastGazeAt > 65 && (Math.abs(gx - lastGazeX) > 0.03 || Math.abs(gy - lastGazeY) > 0.03)) {
          lastGazeAt = now;
          lastGazeX = gx;
          lastGazeY = gy;
          post({ type: "tw:gaze", x: gx, y: gy });
        }
      }
    }, { passive: true });

    hitEl.addEventListener("pointerdown", function (e) {
      if (isCustomizing) {
        post({ type: "tw:poke", text: "Looking sharp!" });
        return;
      }
      dragging = true;
      dragDist = 0;
      dragOffX = e.clientX - curX;
      dragOffY = e.clientY - curY;
      try { hitEl.setPointerCapture(e.pointerId); } catch (err) {}
    });

    window.addEventListener("pointerup", function () {
      if (!dragging) return;
      dragging = false;
      if (dragDist < 8) {
        var quips = ["Hey there!", "Tap 'Mood' to check in!", "Boop!", "Ready for your shift!"];
        post({ type: "tw:poke", text: quips[Math.floor(Math.random() * quips.length)] });
      } else {
        if (mode === "docked") {
          mode = "free";
          updateModeUI();
        }
        post({ type: "tw:tilt", yaw: 0, pitch: 0, jelly: 0.55 });
      }
    });

    hitEl.addEventListener("dblclick", function () {
      if (!isCustomizing) setMode("docked", true);
    });

    function triggerPortalMoodModal() {
      var btn =
        document.getElementById("open-mood-now-btn") ||
        document.getElementById("open-mood-btn") ||
        document.querySelector("[data-open-mood]");
      if (btn) btn.click();
    }

    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;

      var moodOpt = t.closest(".mood-choice, [data-mood], [data-score], [data-mood-score]");
      if (moodOpt) {
        var val = Number(moodOpt.dataset.mood || moodOpt.dataset.score || moodOpt.dataset.moodScore);
        if (!val) {
          var labelTxt = moodOpt.textContent.trim().toLowerCase();
          for (var k in MOOD_BY_TEXT) {
            if (labelTxt.indexOf(k) !== -1) { val = MOOD_BY_TEXT[k]; break; }
          }
        }
        if (val >= 1 && val <= 5) setAvatarMood(val);
        return;
      }

      var btnEl = t.closest("button");
      if (btnEl) {
        var bTxt = btnEl.textContent.replace(/[^\w\s-]/g, "").trim().toLowerCase();
        if (bTxt.indexOf("save check-in") !== -1 || btnEl.id === "mood-submit-btn") {
          setTimeout(function () {
            syncMoodFromPage();
            if (lastSyncedMood >= 4) {
              post({ type: "tw:fx", fx: lastSyncedMood === 5 ? "star" : "love", duration: 2800 });
              showBubble("Awesome! Have a great shift!", 2800);
            } else if (lastSyncedMood === 3) {
              showBubble("Check-in saved. Steady shift ahead!", 2600);
            } else {
              showBubble("Check-in saved. We're here for you!", 3000);
            }
          }, 350);
          return;
        }
      }

      var appCard = t.closest(".app-card");
      if (appCard) {
        var appTitle = appCard.querySelector("h3, h2, .app-title");
        if (appTitle) showBubble("Opening " + appTitle.textContent.trim() + "!", 2000);
      }
    }, true);

    moodBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      triggerPortalMoodModal();
    });
    roamBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setMode(mode === "roaming" ? "docked" : "roaming", true);
    });
    dockBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setMode("docked", true);
    });
    styleBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      openCustomizer();
    });

    window.addEventListener("message", function (e) {
      var d = e.data;
      if (!d || typeof d.type !== "string") return;
      if (d.type === "tw:ready") {
        lastSent = { mood: null, name: null, styleKey: null }; sendFullStyle(true);
        var nm = syncUserNameFromPage();
        setTimeout(function () {
          showBubble(nm ? "Welcome back, " + nm + "!" : "Ready for your shift!", 2800);
        }, 500);
      } else if (d.type === "tw:spoke" && d.text) {
        showBubble(d.text, d.duration);
      }
    });

    iframe.addEventListener("load", function () {
     lastSent = { mood: null, name: null, styleKey: null };  sendFullStyle(true);
      if (mode === "roaming") pickNextRoamSpot(1400);
    });
    var moTimer = null;
    var mo = new MutationObserver(function () {
      if (document.hidden || moTimer) return;
      moTimer = setTimeout(function () {
        moTimer = null;
        syncRingVisual();
        syncMoodFromPage();
        syncUserNameFromPage();
        bindCustomizeButton();
      }, 400);
    });
    mo.observe(document.body, { childList: true, characterData: true, subtree: true });

    var backdrop = document.createElement("div");
    backdrop.className = "slb3d-modal-backdrop";
    backdrop.innerHTML =
      '<div class="slb3d-modal" role="dialog" aria-modal="true">' +
        '<div class="slb3d-modal-head">' +
          '<h3>✨ Customize Your 3D Emoji Avatar</h3>' +
          '<button type="button" class="slb3d-close-btn" id="slb3d-close">✕</button>' +
        '</div>' +
        '<div class="slb3d-preview-slot" id="slb3d-preview-slot"></div>' + '<div class="slb3d-turn-bar" id="slb3d-turn-bar"><div class="slb3d-turn-btns"><button type="button" data-yaw="0" class="active">Front</button><button type="button" data-yaw="-1.57">Left</button><button type="button" data-yaw="3.14">Back</button><button type="button" data-yaw="1.57">Right</button></div><input type="range" id="slb3d-yaw-slider" min="-3.14" max="3.14" step="0.05" value="0" aria-label="Rotate avatar 360 degrees" /></div>' +
        '<div class="slb3d-tabs" id="slb3d-tabs"></div>' +
        '<div class="slb3d-modal-body" id="slb3d-body"></div>' +
        '<div class="slb3d-modal-foot">' +
          '<label class="slb3d-roam-toggle">' +
            '<input type="checkbox" id="slb3d-roam-check" />' +
            '<span>Walk & roam freely on page</span>' +
          '</label>' +
          '<button type="button" class="slb3d-done-btn" id="slb3d-done">Save & Done</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(backdrop);

    var activeTab = "hair";
    var activeGender = "boys";
    var MODAL_TABS = [
      ["hair", "Hairstyle"],
      ["color", "Hair Color"],
      ["hairGear", "Hair & Hats"],
      ["eyeGear", "Eyes"],
      ["neckGear", "Neck"],
      ["fx", "Emotions & Ring"]
    ];

    function renderModal() {
      var tabsEl = backdrop.querySelector("#slb3d-tabs");
      var bodyEl = backdrop.querySelector("#slb3d-body");
      tabsEl.innerHTML = MODAL_TABS.map(function (t) {
        return '<button type="button" class="slb3d-tab ' + (activeTab === t[0] ? "active" : "") + '" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join("");

      tabsEl.querySelectorAll("[data-tab]").forEach(function (b) {
        b.onclick = function () { activeTab = b.dataset.tab; renderModal(); };
      });

      var hexStr = "#" + Number(look.color || 0x6e3617).toString(16).padStart(6, "0");

      if (activeTab === "hair") {
        var list = activeGender === "girls" ? CATALOG.girls : CATALOG.boys;
        bodyEl.innerHTML =
          '<div class="slb3d-subbar">' +
            '<button type="button" class="slb3d-subbtn ' + (activeGender === "boys" ? "active" : "") + '" data-gen="boys">Boys (8)</button>' +
            '<button type="button" class="slb3d-subbtn ' + (activeGender === "girls" ? "active" : "") + '" data-gen="girls">Girls (8)</button>' +
          '</div>' +
          '<div class="slb3d-grid">' +
            list.map(function (it) {
              return '<button type="button" class="slb3d-card ' + (look.hair === it[0] ? "active" : "") + '" data-hair="' + it[0] + '">' +
                '<span class="slb3d-swatch" style="background:' + hexStr + '"></span>' +
                '<span>' + it[1] + '</span></button>';
            }).join("") +
            '<button type="button" class="slb3d-card ' + (look.hair === "none" ? "active" : "") + '" data-hair="none">' +
              '<span class="slb3d-swatch" style="background:#facc15">—</span><span>Bald</span></button>' +
          '</div>';
        bodyEl.querySelectorAll("[data-gen]").forEach(function (b) {
          b.onclick = function () { activeGender = b.dataset.gen; renderModal(); };
        });
        bodyEl.querySelectorAll("[data-hair]").forEach(function (b) {
          b.onclick = function () { look.hair = b.dataset.hair; saveLook(); sendFullStyle(true); renderModal(); };
        });
      } else if (activeTab === "color") {
        bodyEl.innerHTML = '<div class="slb3d-grid">' +
          CATALOG.colors.map(function (c) {
            var ch = "#" + Number(c[1]).toString(16).padStart(6, "0");
            return '<button type="button" class="slb3d-card ' + (look.color === c[1] ? "active" : "") + '" data-col="' + c[1] + '">' +
              '<span class="slb3d-swatch" style="background:' + ch + '"></span>' +
              '<span>' + c[0] + '</span></button>';
          }).join("") + '</div>';
        bodyEl.querySelectorAll("[data-col]").forEach(function (b) {
          b.onclick = function () { look.color = Number(b.dataset.col); saveLook(); sendFullStyle(true); renderModal(); };
        });
      } else if (activeTab === "hairGear" || activeTab === "eyeGear" || activeTab === "neckGear") {
        var items = activeTab === "hairGear" ? CATALOG.hairAcc : activeTab === "eyeGear" ? CATALOG.eyeAcc : CATALOG.neckAcc;
        var cur = look[activeTab] || "none";
        bodyEl.innerHTML = '<div class="slb3d-grid">' +
          items.map(function (it) {
            return '<button type="button" class="slb3d-card ' + (cur === it[0] ? "active" : "") + '" data-acc="' + it[0] + '">' +
              '<span class="slb3d-swatch" style="background:' + it[3] + '22">' + it[2] + '</span>' +
              '<span>' + it[1] + '</span></button>';
          }).join("") + '</div>';
        bodyEl.querySelectorAll("[data-acc]").forEach(function (b) {
          b.onclick = function () {
            var id = b.dataset.acc;
            look[activeTab] = (look[activeTab] === id && id !== "none") ? "none" : id;
            saveLook(); sendFullStyle(true); renderModal();
          };
        });
      } else {
        bodyEl.innerHTML =
          '<p style="margin:0 0 8px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Trigger Live Emoji Reaction</p>' +
          '<div class="slb3d-grid" style="margin-bottom:16px;">' +
            CATALOG.reactions.map(function (rx) {
              return '<button type="button" class="slb3d-card" data-rx="' + rx[0] + '">' +
                '<span class="slb3d-swatch">' + rx[2] + '</span><span>' + rx[1] + '</span></button>';
            }).join("") +
          '</div>' +
          '<p style="margin:0 0 8px;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Portal Ring Color</p>' +
          '<div class="slb3d-grid">' +
            CATALOG.rings.map(function (rg) {
              return '<button type="button" class="slb3d-card ' + (look.ring === rg[1] ? "active" : "") + '" data-ring="' + rg[1] + '">' +
                '<span class="slb3d-swatch" style="background:' + rg[1] + '"></span><span>' + rg[0] + '</span></button>';
            }).join("") +
          '</div>';
        bodyEl.querySelectorAll("[data-rx]").forEach(function (b) {
          b.onclick = function () { post({ type: "tw:fx", fx: b.dataset.rx, duration: 3600 }); };
        });
        bodyEl.querySelectorAll("[data-ring]").forEach(function (b) {
          b.onclick = function () { look.ring = b.dataset.ring; saveLook(); syncRingVisual(); renderModal(); };
        });
      }
    }

    function openCustomizer() {
      isCustomizing = true;
      renderModal();
      updateModeUI();
      backdrop.classList.add("open");
    }
    function closeCustomizer() {
      isCustomizing = false;
      backdrop.classList.remove("open"); post({ type: "tw:yaw", yaw: 0 }, true); var ys = backdrop.querySelector("#slb3d-yaw-slider"); if (ys) ys.value = "0"; backdrop.querySelectorAll("[data-yaw]").forEach(function (b) { b.classList.toggle("active", Number(b.dataset.yaw) === 0); });
      updateModeUI();
      var hud = document.querySelector(".slb3d-hud");
      if (hud) hud.classList.remove("is-pinned");
    }

    backdrop.querySelector("#slb3d-close").onclick = closeCustomizer;
    backdrop.querySelector("#slb3d-done").onclick = closeCustomizer;
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) closeCustomizer();
    });
    backdrop.querySelector("#slb3d-roam-check").onchange = function (e) {
      setMode(e.target.checked ? "roaming" : "docked", true);
    };

    function bindCustomizeButton() {
      var btn = document.getElementById("open-avatar-custom-btn");
      if (btn && !btn.__slb3dBound) {
        btn.__slb3dBound = true;
        btn.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopImmediatePropagation();
          var oldModal = document.getElementById("avatar-custom-modal");
          if (oldModal) oldModal.classList.add("hidden");
          var hud = document.querySelector(".slb3d-hud");
if (hud) hud.classList.add("is-pinned");
if (window.SLBPortalAvatar && typeof window.SLBPortalAvatar.customize === "function") {
  window.SLBPortalAvatar.customize();
} else {
  openCustomizer();
}
        }, true);
      }
    }
    bindCustomizeButton();
    syncRingVisual();
    updateModeUI();

    var turnSlider = backdrop.querySelector("#slb3d-yaw-slider"); var turnBtns = backdrop.querySelectorAll("[data-yaw]"); function syncTurnUI(val) { if (turnSlider) turnSlider.value = String(val); turnBtns.forEach(function (b) { b.classList.toggle("active", Math.abs(Number(b.dataset.yaw) - val) < 0.15); }); } turnBtns.forEach(function (b) { b.addEventListener("click", function () { var val = Number(b.dataset.yaw) || 0; syncTurnUI(val); post({ type: "tw:yaw", yaw: val }, true); }); }); if (turnSlider) { turnSlider.addEventListener("input", function () { var val = Number(turnSlider.value) || 0; syncTurnUI(val); post({ type: "tw:yaw", yaw: val }, true); }); } function say(text, ms) { showBubble(text, ms || 2600); } var MOOD_FX = { 5: "star", 4: "love", 3: "", 2: "sweat", 1: "hug" }; var MOOD_SAY = { 5: "Amazing energy!", 4: "Feeling great!", 3: "Steady and balanced.", 2: "Hang in there!", 1: "Sending a big hug!" }; function bindModalObserver(id, onOpen, onClose) { var el = document.getElementById(id); if (!el) return; var wasOpen = !el.classList.contains("hidden"); var obs = new MutationObserver(function () { var isOpen = !el.classList.contains("hidden"); if (isOpen && !wasOpen) onOpen(); else if (!isOpen && wasOpen) onClose(); wasOpen = isOpen; }); obs.observe(el, { attributes: true, attributeFilter: ["class"] }); } bindModalObserver("mood-survey-modal", function () { post({ type: "tw:yaw", yaw: -0.25 }, true); say("How are you feeling today?", 2800); }, function () { post({ type: "tw:yaw", yaw: 0 }, true); syncMoodFromPage(); }); function handleMoodBtnEvent(e) { var t = e.target; if (!t || !t.closest) return; var grid = t.closest("#mood-score-grid"); if (!grid) return; var btn = t.closest("button, .mood-choice, [data-score], [data-mood], [data-mood-score]"); if (!btn || !grid.contains(btn)) return; var s = Number(btn.getAttribute("data-score") || btn.getAttribute("data-mood") || btn.getAttribute("data-mood-score")); if (!(s >= 1 && s <= 5)) { var m = (btn.textContent || "").match(/[1-5]/); if (m) s = Number(m[0]); } if (s >= 1 && s <= 5) { lastSyncedMood = s; post({ type: "tw:mood", mood: s }, true); post({ type: "tw:fx", fx: MOOD_FX[s] || "", duration: 2200 }, true); say(MOOD_SAY[s] || "", 2000); } } ["pointerenter", "mouseover", "click"].forEach(function (ev) { document.addEventListener(ev, handleMoodBtnEvent, true); }); document.addEventListener("click", function (e) { var t = e.target; if (!t || !t.closest) return; if (t.closest("#mood-submit-btn")) { post({ type: "tw:fx", fx: lastSyncedMood >= 4 ? "star" : "love", duration: 2800 }, true); say("Check-in saved! Thanks for sharing.", 2600); } }, true); bindModalObserver("infographic-viewer-modal", function () { post({ type: "tw:yaw", yaw: -0.2 }, true); say("Reading this update...", 2600); setTimeout(function () { var ackBtn = document.getElementById("ig-ack-trigger-btn"); if (ackBtn && !ackBtn.classList.contains("hidden")) { post({ type: "tw:fx", fx: "star", duration: 2400 }, true); say("Please review & acknowledge!", 4000); } }, 450); }, function () { post({ type: "tw:yaw", yaw: 0 }, true); }); window.SLBPortalAvatar = {
      roam: function () { setMode("roaming", true); },
      dock: function () { setMode("docked", true); },
      say: function (text, ms) { showBubble(text, ms || 2600); },
      setMood: setAvatarMood,
      react: function (fx, ms) { post({ type: "tw:fx", fx: fx, duration: ms || 3200 }); },
      customize: openCustomizer
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
