/**
 * ui.js
 * ควบคุมการแสดงผล UI, สถานะเรียลไทม์, ปุ่มเข้านอน/ตื่นนอน, Modal บันทึกย้อนหลัง และ Modal แก้ไขโปรไฟล์
 */

(function () {
  const Calc = window.SleepCalc;
  const Storage = window.SleepStorage;
  const Chart = window.SleepChart;
  const Config = window.APP_CONFIG;

  let activeViewUser = "me";
  let deviceUser = Storage.getDeviceUser();
  let liveTimerInterval = null;

  // Profile editor state
  let editingProfileUser = "me";
  let draftEmoji = "🐺";
  let draftAvatarUrl = "";

  const els = {
    sidebar: document.getElementById("sidebar"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    brandSub: document.getElementById("brandSub"),
    navViewMe: document.getElementById("navViewMe"),
    navViewPartner: document.getElementById("navViewPartner"),
    navIconMe: document.getElementById("navIconMe"),
    navIconPartner: document.getElementById("navIconPartner"),
    navTextMe: document.getElementById("navTextMe"),
    navTextPartner: document.getElementById("navTextPartner"),
    navDotMe: document.getElementById("navDotMe"),
    navDotPartner: document.getElementById("navDotPartner"),
    deviceBtnMe: document.getElementById("deviceBtnMe"),
    deviceBtnPartner: document.getElementById("deviceBtnPartner"),
    syncBadge: document.getElementById("syncBadge"),
    syncText: document.getElementById("syncText"),

    partnerStatusDot: document.getElementById("partnerStatusDot"),
    partnerStatusText: document.getElementById("partnerStatusText"),
    sleepToggleBtn: document.getElementById("sleepToggleBtn"),
    currentDevicePill: document.getElementById("currentDevicePill"),
    currentDeviceAvatar: document.getElementById("currentDeviceAvatar"),
    currentDeviceName: document.getElementById("currentDeviceName"),

    pageTitle: document.getElementById("pageTitle"),
    pageDate: document.getElementById("pageDate"),

    kpiLatestValue: document.getElementById("kpiLatestValue"),
    kpiLatestBar: document.getElementById("kpiLatestBar"),
    kpiAvgValue: document.getElementById("kpiAvgValue"),
    kpiAvgBar: document.getElementById("kpiAvgBar"),
    kpiScoreValue: document.getElementById("kpiScoreValue"),
    kpiScoreBar: document.getElementById("kpiScoreBar"),
    kpiGoalValue: document.getElementById("kpiGoalValue"),
    kpiGoalBar: document.getElementById("kpiGoalBar"),
    kpiGoalSub: document.getElementById("kpiGoalSub"),

    compareSegMe: document.getElementById("compareSegMe"),
    compareSegPartner: document.getElementById("compareSegPartner"),
    statusAvatarMe: document.getElementById("statusAvatarMe"),
    statusAvatarPartner: document.getElementById("statusAvatarPartner"),
    statusNameMe: document.getElementById("statusNameMe"),
    statusNamePartner: document.getElementById("statusNamePartner"),
    liveStatusMe: document.getElementById("liveStatusMe"),
    liveStatusPartner: document.getElementById("liveStatusPartner"),
    compareHoursMe: document.getElementById("compareHoursMe"),
    compareHoursPartner: document.getElementById("compareHoursPartner"),
    comparePctMe: document.getElementById("comparePctMe"),
    comparePctPartner: document.getElementById("comparePctPartner"),

    legendMeText: document.getElementById("legendMeText"),
    legendPartnerText: document.getElementById("legendPartnerText"),
    chartCanvas: document.getElementById("weeklySleepChart"),
    chartTooltip: document.getElementById("chartTooltip"),

    historySectionTitle: document.getElementById("historySectionTitle"),
    historyCount: document.getElementById("historyCount"),
    historyGrid: document.getElementById("historyGrid"),

    openManualModalBtn: document.getElementById("openManualModalBtn"),
    headerAddLogBtn: document.getElementById("headerAddLogBtn"),
    manualModal: document.getElementById("manualModal"),
    closeModalBtn: document.getElementById("closeModalBtn"),
    cancelModalBtn: document.getElementById("cancelModalBtn"),
    manualSleepForm: document.getElementById("manualSleepForm"),
    manualUserSelect: document.getElementById("manualUserSelect"),
    manualBedTime: document.getElementById("manualBedTime"),
    manualWakeTime: document.getElementById("manualWakeTime"),
    manualPreviewDuration: document.getElementById("manualPreviewDuration"),
    manualError: document.getElementById("manualError"),

    openProfileModalBtn: document.getElementById("openProfileModalBtn"),
    profileModal: document.getElementById("profileModal"),
    closeProfileModalBtn: document.getElementById("closeProfileModalBtn"),
    cancelProfileModalBtn: document.getElementById("cancelProfileModalBtn"),
    profileTabMe: document.getElementById("profileTabMe"),
    profileTabPartner: document.getElementById("profileTabPartner"),
    profileForm: document.getElementById("profileForm"),
    profilePreviewAvatar: document.getElementById("profilePreviewAvatar"),
    profileImageInput: document.getElementById("profileImageInput"),
    clearProfileImageBtn: document.getElementById("clearProfileImageBtn"),
    profileNameInput: document.getElementById("profileNameInput"),
    emojiGrid: document.getElementById("emojiGrid"),

    toast: document.getElementById("toast")
  };

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      els.toast.hidden = true;
    }, 2800);
  }

  function closeMobileSidebar() {
    els.sidebar.classList.remove("open");
    els.sidebarBackdrop.classList.remove("open");
  }

  function renderAvatarInto(containerEl, profile) {
    if (!containerEl || !profile) return;
    containerEl.replaceChildren();
    if (profile.avatarUrl && /^(https:\/\/|data:image\/(png|jpeg|webp|gif);base64,)/i.test(profile.avatarUrl)) {
      const img = document.createElement("img");
      img.src = profile.avatarUrl;
      img.alt = String(profile.name || "รูปโปรไฟล์").slice(0, 30);
      img.className = "avatar-img";
      img.onerror = () => { containerEl.textContent = profile.emoji || "🙂"; };
      containerEl.appendChild(img);
    } else {
      containerEl.textContent = profile.emoji || "🙂";
    }
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function handleActionError(error) {
    console.error(error);
    showToast(error && error.message ? error.message : "ดำเนินการไม่สำเร็จ กรุณาลองใหม่");
  }

  function renderTopBar(data) {
    const profiles = data.profiles;
    const myNode = data[deviceUser];
    const otherId = deviceUser === "me" ? "partner" : "me";
    const otherNode = data[otherId];
    const otherProfile = profiles[otherId];

    if (otherNode.isSleeping) {
      els.partnerStatusText.textContent =
        otherId === "partner" ? "หลับแล้ว 😴" : `${otherProfile.name}หลับแล้ว 😴`;
      els.partnerStatusDot.classList.add("sleeping");
    } else {
      els.partnerStatusText.textContent = `${otherProfile.name}ยังตื่น ${otherProfile.emoji}`;
      els.partnerStatusDot.classList.remove("sleeping");
    }

    if (myNode.isSleeping) {
      els.sleepToggleBtn.textContent = "☀️ กดเมื่อตื่นนอน";
      els.sleepToggleBtn.classList.add("is-sleeping");
    } else {
      els.sleepToggleBtn.textContent = "🌙 กดเพื่อเข้านอน";
      els.sleepToggleBtn.classList.remove("is-sleeping");
    }

    const activeProfile = profiles[deviceUser];
    renderAvatarInto(els.currentDeviceAvatar, activeProfile);
    els.currentDeviceName.textContent = activeProfile.name;

    els.deviceBtnMe.classList.toggle("active", deviceUser === "me");
    els.deviceBtnPartner.classList.toggle("active", deviceUser === "partner");
  }

  function renderSidebarState(data) {
    const { me, partner } = data.profiles;

    els.brandSub.textContent = `${me.name} & ${partner.name}`;
    renderAvatarInto(els.navIconMe, me);
    renderAvatarInto(els.navIconPartner, partner);
    els.navTextMe.textContent = `ข้อมูลของ${me.name}`;
    els.navTextPartner.textContent = `ข้อมูล${partner.name}`;

    els.deviceBtnMe.textContent = `${me.emoji} ${me.name}`;
    els.deviceBtnPartner.textContent = `${partner.emoji} ${partner.name}`;

    els.navViewMe.classList.toggle("active", activeViewUser === "me");
    els.navViewPartner.classList.toggle("active", activeViewUser === "partner");
    els.navDotMe.classList.toggle("sleeping", data.me.isSleeping);
    els.navDotPartner.classList.toggle("sleeping", data.partner.isSleeping);

    const mode = Storage.getConnectionMode();
    els.syncBadge.className = `sync-badge ${mode === "firebase" ? "online" : "local"}`;
    const syncMessages = {
      firebase: "ออนไลน์ — ซิงค์เรียลไทม์",
      connecting: "กำลังเชื่อมต่อ Firebase...",
      offline: "ออฟไลน์ — ยังไม่บันทึกข้อมูล",
      error: "Firebase ผิดพลาด — ไม่ได้บันทึกข้อมูล"
    };
    els.syncText.textContent = syncMessages[mode] || "ยังไม่พร้อมซิงค์";
  }

  function renderKPIs(data) {
    const profile = data.profiles[activeViewUser];
    const targetHours = Config.SLEEP_TARGET_HOURS;
    const logs = data[activeViewUser].logs || [];
    const kpi = Calc.computeKPIs(logs, targetHours);

    els.pageTitle.textContent = `ติดตามการนอนของ${profile.name}`;
    els.pageDate.textContent = Calc.formatThaiDateFull(new Date());

    els.kpiLatestValue.textContent = kpi.latestHours.toFixed(2);
    els.kpiLatestBar.style.width = `${Math.min(100, (kpi.latestHours / targetHours) * 100)}%`;

    els.kpiAvgValue.textContent = kpi.avg7Hours.toFixed(2);
    els.kpiAvgBar.style.width = `${Math.min(100, (kpi.avg7Hours / targetHours) * 100)}%`;

    els.kpiScoreValue.textContent = kpi.avgScore !== null ? kpi.avgScore : "--";
    els.kpiScoreBar.style.width = `${kpi.avgScore !== null ? Math.min(100, kpi.avgScore) : 0}%`;

    els.kpiGoalValue.textContent = kpi.goalPercent;
    els.kpiGoalBar.style.width = `${kpi.goalPercent}%`;
    els.kpiGoalSub.textContent =
      kpi.totalCount > 0
        ? `สำเร็จ ${kpi.goalCount}/${kpi.totalCount} วัน (เป้า 80%+)`
        : "เป้าหมาย: 80%+";
  }

  function renderLiveStatuses(data) {
    const { me: meProf, partner: pProf } = data.profiles;
    const me = data.me;
    const partner = data.partner;

    renderAvatarInto(els.statusAvatarMe, meProf);
    renderAvatarInto(els.statusAvatarPartner, pProf);
    els.statusNameMe.textContent = meProf.name;
    els.statusNamePartner.textContent = pProf.name;

    if (me.isSleeping && me.sleepStart) {
      els.liveStatusMe.textContent = `หลับแล้ว 😴 (${Calc.formatElapsedLive(me.sleepStart)})`;
      els.liveStatusMe.classList.add("is-sleeping");
    } else {
      els.liveStatusMe.textContent = `ตื่นอยู่ ${meProf.emoji}`;
      els.liveStatusMe.classList.remove("is-sleeping");
    }

    if (partner.isSleeping && partner.sleepStart) {
      els.liveStatusPartner.textContent = `หลับแล้ว 😴 (${Calc.formatElapsedLive(partner.sleepStart)})`;
      els.liveStatusPartner.classList.add("is-sleeping");
    } else {
      els.liveStatusPartner.textContent = `ตื่นอยู่ ${pProf.emoji}`;
      els.liveStatusPartner.classList.remove("is-sleeping");
    }
  }

  function renderComparisonAndChart(data) {
    const weekly = Calc.getWeeklyComparisonData(data.me.logs, data.partner.logs);
    const total = weekly.totalMe + weekly.totalPartner;

    let pctMe = 50;
    let pctPartner = 50;
    if (total > 0) {
      pctMe = Math.round((weekly.totalMe / total) * 100);
      pctPartner = 100 - pctMe;
    }

    els.compareSegMe.style.width = `${pctMe}%`;
    els.compareSegPartner.style.width = `${pctPartner}%`;
    els.compareHoursMe.textContent = `${weekly.totalMe.toFixed(2)} ชม.`;
    els.compareHoursPartner.textContent = `${weekly.totalPartner.toFixed(2)} ชม.`;
    els.comparePctMe.textContent = `${pctMe}%`;
    els.comparePctPartner.textContent = `${pctPartner}%`;

    els.legendMeText.textContent = data.profiles.me.name;
    els.legendPartnerText.textContent = data.profiles.partner.name;

    renderLiveStatuses(data);
    Chart.render(els.chartCanvas, weekly.days, data.profiles);
  }

  function renderHistory(data) {
    const profile = data.profiles[activeViewUser];
    const logs = data[activeViewUser].logs || [];

    els.historySectionTitle.textContent = `ประวัติการนอนของ${profile.name} (Sleep History)`;
    els.historyCount.textContent = `${logs.length} รายการ`;

    if (logs.length === 0) {
      els.historyGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🌙</div>
          <div class="empty-state-title">ยังไม่มีประวัติการนอนของ${escapeHtml(profile.name)}</div>
          <div class="empty-state-desc">กดปุ่ม "🌙 กดเพื่อเข้านอน" ด้านบน หรือกด "บันทึกเวลาย้อนหลัง" เพื่อเริ่มต้นบันทึก</div>
        </div>
      `;
      return;
    }

    els.historyGrid.innerHTML = logs
      .map((log) => {
        const dateStr = Calc.formatThaiShortDate(log.wakeTime);
        const bedStr = Calc.formatTimeHHMM(log.bedTime);
        const wakeStr = Calc.formatTimeHHMM(log.wakeTime);
        const durationStr = Calc.formatDurationThai(log.durationMinutes);
        const allowedTiers = ["low", "fair", "good", "excellent"];
        const tierClass = `score-${allowedTiers.includes(log.scoreTier) ? log.scoreTier : "good"}`;
        const safeId = escapeHtml(log.id);
        const safeScore = Number.isFinite(Number(log.score)) ? Math.max(0, Math.min(100, Number(log.score))) : "--";
        const safeLabel = escapeHtml(log.scoreLabel || "ยังไม่มีคะแนน");

        return `
          <article class="history-card">
            <div class="history-top">
              <span class="history-date">${dateStr}</span>
              <span class="score-pill ${tierClass}">${safeScore} - ${safeLabel}</span>
            </div>
            <div class="history-times">
              <div class="time-box">
                <span class="time-icon bed">🌙</span>
                <div>
                  <div class="time-val">${bedStr}</div>
                  <div class="time-sub">เข้านอน</div>
                </div>
              </div>
              <div class="time-box">
                <span class="time-icon wake">☀️</span>
                <div>
                  <div class="time-val">${wakeStr}</div>
                  <div class="time-sub">ตื่นนอน</div>
                </div>
              </div>
            </div>
            <div class="history-bottom">
              <span class="history-duration">รวม <strong>${durationStr}</strong></span>
              <button type="button" class="delete-log-btn" data-log-id="${safeId}" title="ลบรายการนี้">ลบ</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderAll() {
    const data = Storage.getData();
    renderSidebarState(data);
    renderTopBar(data);
    renderKPIs(data);
    renderComparisonAndChart(data);
    renderHistory(data);
  }

  // Manual Sleep Modal Helpers
  function toLocalInputValue(date) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function updateManualPreview() {
    const bedVal = els.manualBedTime.value;
    const wakeVal = els.manualWakeTime.value;
    if (!bedVal || !wakeVal) {
      els.manualPreviewDuration.textContent = "--";
      return;
    }
    const bedMs = new Date(bedVal).getTime();
    const wakeMs = new Date(wakeVal).getTime();
    if (wakeMs <= bedMs) {
      els.manualPreviewDuration.textContent = "เวลาตื่นต้องหลังเวลาเข้านอน";
      return;
    }
    const mins = Calc.calculateDurationMinutes(bedMs, wakeMs);
    els.manualPreviewDuration.textContent = Calc.formatDurationThai(mins);
  }

  function openManualModal() {
    const data = Storage.getData();
    const { me, partner } = data.profiles;
    els.manualUserSelect.options[0].textContent = `${me.emoji} ${me.name}`;
    els.manualUserSelect.options[1].textContent = `${partner.emoji} ${partner.name}`;

    const now = new Date();
    const lastNight = new Date(now);
    lastNight.setDate(now.getDate() - 1);
    lastNight.setHours(23, 0, 0, 0);

    const morning = new Date(now);
    morning.setHours(7, 0, 0, 0);
    if (morning <= lastNight) morning.setDate(morning.getDate() + 1);

    els.manualUserSelect.value = activeViewUser;
    els.manualBedTime.value = toLocalInputValue(lastNight);
    els.manualWakeTime.value = toLocalInputValue(morning);
    els.manualError.hidden = true;
    updateManualPreview();

    els.manualModal.hidden = false;
    els.manualModal.setAttribute("aria-hidden", "false");
    closeMobileSidebar();
  }

  function closeManualModal() {
    els.manualModal.hidden = true;
    els.manualModal.setAttribute("aria-hidden", "true");
  }

  // Profile Modal Helpers
  function loadProfileFormForUser(userId) {
    editingProfileUser = userId;
    const data = Storage.getData();
    const prof = data.profiles[userId];

    els.profileTabMe.textContent = data.profiles.me.name;
    els.profileTabPartner.textContent = data.profiles.partner.name;
    els.profileTabMe.classList.toggle("active", userId === "me");
    els.profileTabPartner.classList.toggle("active", userId === "partner");

    draftEmoji = prof.emoji;
    draftAvatarUrl = prof.avatarUrl || "";
    els.profileNameInput.value = prof.name;
    updateProfilePreviewUI();
  }

  function updateProfilePreviewUI() {
    if (draftAvatarUrl && /^(https:\/\/|data:image\/(png|jpeg|webp|gif);base64,)/i.test(draftAvatarUrl)) {
      const img = document.createElement("img");
      img.src = draftAvatarUrl;
      img.alt = "preview";
      img.className = "avatar-img";
      img.onerror = () => { els.profilePreviewAvatar.textContent = draftEmoji; };
      els.profilePreviewAvatar.replaceChildren(img);
      els.clearProfileImageBtn.hidden = false;
    } else {
      els.profilePreviewAvatar.textContent = draftEmoji;
      els.profilePreviewAvatar.replaceChildren(document.createTextNode(draftEmoji));
      els.clearProfileImageBtn.hidden = true;
    }

    els.emojiGrid.querySelectorAll(".emoji-btn").forEach((btn) => {
      btn.classList.toggle("selected", !draftAvatarUrl && btn.dataset.emoji === draftEmoji);
    });
  }

  function resizeImageToDataUrl(file, maxSize = 128) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = maxSize;
          canvas.height = maxSize;
          const ctx = canvas.getContext("2d");

          // Crop center square
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxSize, maxSize);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function openProfileModal(defaultUserId) {
    loadProfileFormForUser(defaultUserId || deviceUser);
    els.profileModal.hidden = false;
    els.profileModal.setAttribute("aria-hidden", "false");
    closeMobileSidebar();
  }

  function closeProfileModal() {
    els.profileModal.hidden = true;
    els.profileModal.setAttribute("aria-hidden", "true");
  }

  // Event Listeners
  function bindEvents() {
    els.mobileMenuBtn.addEventListener("click", () => {
      els.sidebar.classList.toggle("open");
      els.sidebarBackdrop.classList.toggle("open");
    });

    els.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    els.navViewMe.addEventListener("click", () => {
      activeViewUser = "me";
      renderAll();
      closeMobileSidebar();
    });

    els.navViewPartner.addEventListener("click", () => {
      activeViewUser = "partner";
      renderAll();
      closeMobileSidebar();
    });

    els.deviceBtnMe.addEventListener("click", () => {
      deviceUser = Storage.setDeviceUser("me");
      activeViewUser = "me";
      const prof = Storage.getData().profiles.me;
      renderAll();
      showToast(`ตั้งค่าเครื่องนี้เป็น: ${prof.emoji} ${prof.name}`);
    });

    els.deviceBtnPartner.addEventListener("click", () => {
      deviceUser = Storage.setDeviceUser("partner");
      activeViewUser = "partner";
      const prof = Storage.getData().profiles.partner;
      renderAll();
      showToast(`ตั้งค่าเครื่องนี้เป็น: ${prof.emoji} ${prof.name}`);
    });

    els.sleepToggleBtn.addEventListener("click", () => {
      const data = Storage.getData();
      const myNode = data[deviceUser];
      const profile = data.profiles[deviceUser];

      els.sleepToggleBtn.disabled = true;
      const action = myNode.isSleeping
        ? Storage.wakeUp(deviceUser).then((log) => showToast(`☀️ ${profile.name}ตื่นแล้ว! นอนไป ${Calc.formatDurationThai(log.durationMinutes)}`))
        : Storage.startSleep(deviceUser).then(() => showToast(`🌙 ${profile.name}เข้านอนแล้ว ฝันดีนะ`));
      action.catch(handleActionError).finally(() => { els.sleepToggleBtn.disabled = false; });
    });

    // Manual Sleep Modal
    els.openManualModalBtn.addEventListener("click", openManualModal);
    els.headerAddLogBtn.addEventListener("click", openManualModal);
    els.closeModalBtn.addEventListener("click", closeManualModal);
    els.cancelModalBtn.addEventListener("click", closeManualModal);
    els.manualModal.addEventListener("click", (e) => {
      if (e.target === els.manualModal) closeManualModal();
    });
    els.manualBedTime.addEventListener("input", updateManualPreview);
    els.manualWakeTime.addEventListener("input", updateManualPreview);

    els.manualSleepForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const targetUser = els.manualUserSelect.value;
      const bedMs = new Date(els.manualBedTime.value).getTime();
      const wakeMs = new Date(els.manualWakeTime.value).getTime();

      if (!bedMs || !wakeMs || wakeMs <= bedMs) {
        els.manualError.textContent = "กรุณาเลือกเวลาตื่นนอนให้มากกว่าเวลาเข้านอน";
        els.manualError.hidden = false;
        return;
      }

      if (wakeMs - bedMs > 24 * 60 * 60 * 1000) {
        els.manualError.textContent = "ระยะเวลานอนเกิน 24 ชั่วโมง กรุณาตรวจสอบเวลาอีกครั้ง";
        els.manualError.hidden = false;
        return;
      }

      const submitButton = els.manualSleepForm.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      Storage.addManualLog(targetUser, bedMs, wakeMs).then(() => {
        activeViewUser = targetUser;
        closeManualModal();
        showToast("บันทึกเวลานอนย้อนหลังเรียบร้อยแล้ว");
      }).catch((error) => {
        els.manualError.textContent = error.message || "บันทึกไม่สำเร็จ กรุณาลองใหม่";
        els.manualError.hidden = false;
      }).finally(() => { submitButton.disabled = false; });
    });

    // Profile Modal
    els.openProfileModalBtn.addEventListener("click", () => openProfileModal(deviceUser));
    els.currentDevicePill.addEventListener("click", () => openProfileModal(deviceUser));
    els.closeProfileModalBtn.addEventListener("click", closeProfileModal);
    els.cancelProfileModalBtn.addEventListener("click", closeProfileModal);
    els.profileModal.addEventListener("click", (e) => {
      if (e.target === els.profileModal) closeProfileModal();
    });

    els.profileTabMe.addEventListener("click", () => loadProfileFormForUser("me"));
    els.profileTabPartner.addEventListener("click", () => loadProfileFormForUser("partner"));

    els.emojiGrid.addEventListener("click", (e) => {
      const btn = e.target.closest(".emoji-btn");
      if (!btn) return;
      draftEmoji = btn.dataset.emoji;
      draftAvatarUrl = "";
      updateProfilePreviewUI();
    });

    els.profileImageInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/i.test(file.type) || file.size > 5 * 1024 * 1024) {
        showToast("กรุณาเลือกภาพ PNG, JPG หรือ WebP ขนาดไม่เกิน 5 MB");
        els.profileImageInput.value = "";
        return;
      }
      resizeImageToDataUrl(file, 128)
        .then((dataUrl) => {
          draftAvatarUrl = dataUrl;
          updateProfilePreviewUI();
        })
        .catch(() => {
          showToast("ไม่สามารถโหลดรูปภาพได้ กรุณาลองไฟล์อื่น");
        })
        .finally(() => {
          els.profileImageInput.value = "";
        });
    });

    els.clearProfileImageBtn.addEventListener("click", () => {
      draftAvatarUrl = "";
      updateProfilePreviewUI();
    });

    els.profileForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const newName = els.profileNameInput.value.trim();
      if (!newName) return;

      Storage.updateProfile(editingProfileUser, {
        name: newName,
        emoji: draftEmoji,
        avatarUrl: draftAvatarUrl
      }).then(() => {
        closeProfileModal();
        showToast(`อัปเดตโปรไฟล์ "${newName}" เรียบร้อยแล้ว`);
      }).catch(handleActionError);
    });

    // Delete Log
    els.historyGrid.addEventListener("click", (e) => {
      const btn = e.target.closest(".delete-log-btn");
      if (!btn) return;
      const logId = btn.getAttribute("data-log-id");
      if (logId && confirm("ต้องการลบประวัติการนอนรายการนี้ใช่ไหม?")) {
        Storage.deleteLog(activeViewUser, logId).then(() => {
          showToast("ลบรายการเรียบร้อยแล้ว");
        }).catch(handleActionError);
      }
    });

    window.addEventListener("resize", () => {
      const data = Storage.getData();
      const weekly = Calc.getWeeklyComparisonData(data.me.logs, data.partner.logs);
      Chart.render(els.chartCanvas, weekly.days, data.profiles);
    });

    Chart.bindTooltip(els.chartCanvas, els.chartTooltip);
  }

  function startLiveTimer() {
    if (liveTimerInterval) clearInterval(liveTimerInterval);
    liveTimerInterval = setInterval(() => {
      const data = Storage.getData();
      if (data.me.isSleeping || data.partner.isSleeping) {
        renderLiveStatuses(data);
      }
    }, 1000);
  }

  window.addEventListener("sleepduo:ready", (event) => {
    const sharedAccess = event.detail.role === "shared";
    deviceUser = sharedAccess ? Storage.getDeviceUser() : event.detail.role;
    activeViewUser = deviceUser;
    // Shared anniversary-code access can switch between both profiles.
    els.deviceBtnMe.hidden = !sharedAccess && deviceUser !== "me";
    els.deviceBtnPartner.hidden = !sharedAccess && deviceUser !== "partner";
    els.deviceBtnMe.disabled = !sharedAccess && deviceUser !== "me";
    els.deviceBtnPartner.disabled = !sharedAccess && deviceUser !== "partner";
    els.profileTabMe.hidden = !sharedAccess && deviceUser !== "me";
    els.profileTabPartner.hidden = !sharedAccess && deviceUser !== "partner";
    els.manualUserSelect.value = deviceUser;
    els.manualUserSelect.disabled = !sharedAccess;
    bindEvents();
    Storage.init(() => { renderAll(); });
    startLiveTimer();
  });
})();
