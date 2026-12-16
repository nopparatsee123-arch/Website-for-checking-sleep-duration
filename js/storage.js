/**
 * storage.js
 * จัดการข้อมูลผ่าน Firebase Realtime Database (แบบเรียลไทม์)
 * พร้อม fallback เป็น localStorage เมื่อยังไม่ได้ตั้งค่า firebaseConfig
 * รองรับการแก้ไขชื่อและรูปโปรไฟล์แบบซิงค์ข้ามเครื่อง
 */

window.SleepStorage = (function () {
  function getDefaultProfiles() {
    const p = (window.APP_CONFIG && window.APP_CONFIG.PROFILES) || {};
    return {
      me: {
        name: (p.me && p.me.name) || "ผม",
        emoji: (p.me && p.me.emoji) || "🐺",
        avatarUrl: ""
      },
      partner: {
        name: (p.partner && p.partner.name) || "แมวอ้วง",
        emoji: (p.partner && p.partner.emoji) || "🐱",
        avatarUrl: ""
      }
    };
  }

  function cloneDefault() {
    return {
      profiles: getDefaultProfiles(),
      me: { isSleeping: false, sleepStart: null, logs: [] },
      partner: { isSleeping: false, sleepStart: null, logs: [] }
    };
  }

  let db = null;
  let mode = "local"; // "firebase" | "local"
  let currentData = cloneDefault();
  let onChangeCallback = null;

  function normalizeProfile(raw, fallback) {
    if (!raw || typeof raw !== "object") return { ...fallback };
    return {
      name: (raw.name && String(raw.name).trim()) || fallback.name,
      emoji: (raw.emoji && String(raw.emoji).trim()) || fallback.emoji,
      avatarUrl: raw.avatarUrl ? String(raw.avatarUrl) : ""
    };
  }

  function normalizeUserNode(node) {
    if (!node || typeof node !== "object") {
      return { isSleeping: false, sleepStart: null, logs: [] };
    }
    let logsArray = [];
    if (Array.isArray(node.logs)) {
      logsArray = node.logs.filter(Boolean);
    } else if (node.logs && typeof node.logs === "object") {
      logsArray = Object.values(node.logs).filter(Boolean);
    }
    logsArray.sort((a, b) => (b.wakeTime || 0) - (a.wakeTime || 0));

    return {
      isSleeping: Boolean(node.isSleeping),
      sleepStart: node.sleepStart ? Number(node.sleepStart) : null,
      logs: logsArray
    };
  }

  function normalizeAllData(raw) {
    const defaults = getDefaultProfiles();
    return {
      profiles: {
        me: normalizeProfile(raw && raw.profiles && raw.profiles.me, defaults.me),
        partner: normalizeProfile(raw && raw.profiles && raw.profiles.partner, defaults.partner)
      },
      me: normalizeUserNode(raw && raw.me),
      partner: normalizeUserNode(raw && raw.partner)
    };
  }

  function isFirebaseConfigured() {
    const cfg = window.APP_CONFIG && window.APP_CONFIG.FIREBASE_CONFIG;
    return Boolean(cfg && cfg.databaseURL && cfg.databaseURL.trim() !== "");
  }

  function readLocalData() {
    try {
      const key = window.APP_CONFIG.STORAGE_KEYS.LOCAL_DATA;
      const raw = localStorage.getItem(key);
      if (!raw) return cloneDefault();
      return normalizeAllData(JSON.parse(raw));
    } catch (e) {
      return cloneDefault();
    }
  }

  function writeLocalData(data) {
    try {
      const key = window.APP_CONFIG.STORAGE_KEYS.LOCAL_DATA;
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      console.warn("ไม่สามารถบันทึก localStorage ได้:", e);
    }
  }

  function notifyChange() {
    if (typeof onChangeCallback === "function") {
      onChangeCallback(currentData, mode);
    }
  }

  function init(callback) {
    onChangeCallback = callback;

    if (isFirebaseConfigured() && window.firebase) {
      try {
        if (!firebase.apps.length) {
          firebase.initializeApp(window.APP_CONFIG.FIREBASE_CONFIG);
        }
        db = firebase.database();
        mode = "firebase";

        const rootRef = db.ref(window.APP_CONFIG.FIREBASE_ROOT_PATH);
        rootRef.on(
          "value",
          (snapshot) => {
            const val = snapshot.val();
            currentData = val ? normalizeAllData(val) : cloneDefault();
            notifyChange();
          },
          (err) => {
            console.error("Firebase read error, switching to localStorage:", err);
            mode = "local";
            currentData = readLocalData();
            notifyChange();
          }
        );
        return;
      } catch (err) {
        console.warn("Firebase init failed, using localStorage fallback:", err);
      }
    }

    mode = "local";
    currentData = readLocalData();
    notifyChange();

    window.addEventListener("storage", (event) => {
      if (event.key === window.APP_CONFIG.STORAGE_KEYS.LOCAL_DATA) {
        currentData = readLocalData();
        notifyChange();
      }
    });
  }

  function getDeviceUser() {
    const key = window.APP_CONFIG.STORAGE_KEYS.DEVICE_USER;
    const saved = localStorage.getItem(key);
    return saved === "partner" ? "partner" : "me";
  }

  function setDeviceUser(userId) {
    const valid = userId === "partner" ? "partner" : "me";
    localStorage.setItem(window.APP_CONFIG.STORAGE_KEYS.DEVICE_USER, valid);
    return valid;
  }

  function getData() {
    return currentData;
  }

  function getConnectionMode() {
    return mode;
  }

  function persistUserNode(userId, userNode) {
    currentData[userId] = normalizeUserNode(userNode);

    if (mode === "firebase" && db) {
      const rootPath = window.APP_CONFIG.FIREBASE_ROOT_PATH;
      return db.ref(`${rootPath}/${userId}`).set(currentData[userId]);
    } else {
      writeLocalData(currentData);
      notifyChange();
      return Promise.resolve();
    }
  }

  function updateProfile(userId, profilePatch) {
    const defaults = getDefaultProfiles();
    const target = userId === "partner" ? "partner" : "me";
    const merged = normalizeProfile(
      { ...currentData.profiles[target], ...profilePatch },
      defaults[target]
    );
    currentData.profiles[target] = merged;

    if (mode === "firebase" && db) {
      const rootPath = window.APP_CONFIG.FIREBASE_ROOT_PATH;
      return db.ref(`${rootPath}/profiles/${target}`).set(merged);
    } else {
      writeLocalData(currentData);
      notifyChange();
      return Promise.resolve();
    }
  }

  function startSleep(userId, startMs = Date.now()) {
    const node = normalizeUserNode(currentData[userId]);
    node.isSleeping = true;
    node.sleepStart = startMs;
    return persistUserNode(userId, node);
  }

  function wakeUp(userId, endMs = Date.now()) {
    const node = normalizeUserNode(currentData[userId]);
    const startMs = node.sleepStart || endMs - 60 * 60 * 1000;
    const safeEnd = endMs > startMs ? endMs : startMs + 60 * 1000;

    const durationMinutes = window.SleepCalc.calculateDurationMinutes(startMs, safeEnd);
    const scoreInfo = window.SleepCalc.calculateSleepScore(durationMinutes, startMs);

    const newLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      bedTime: startMs,
      wakeTime: safeEnd,
      durationMinutes,
      score: scoreInfo.score,
      scoreLabel: scoreInfo.label,
      scoreTier: scoreInfo.tier
    };

    node.isSleeping = false;
    node.sleepStart = null;
    node.logs = [newLog, ...node.logs];

    return persistUserNode(userId, node).then(() => newLog);
  }

  function addManualLog(userId, bedMs, wakeMs) {
    const node = normalizeUserNode(currentData[userId]);
    const durationMinutes = window.SleepCalc.calculateDurationMinutes(bedMs, wakeMs);
    const scoreInfo = window.SleepCalc.calculateSleepScore(durationMinutes, bedMs);

    const newLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      bedTime: bedMs,
      wakeTime: wakeMs,
      durationMinutes,
      score: scoreInfo.score,
      scoreLabel: scoreInfo.label,
      scoreTier: scoreInfo.tier
    };

    node.logs = [newLog, ...node.logs].sort((a, b) => b.wakeTime - a.wakeTime);
    return persistUserNode(userId, node).then(() => newLog);
  }

  function deleteLog(userId, logId) {
    const node = normalizeUserNode(currentData[userId]);
    node.logs = node.logs.filter((item) => item.id !== logId);
    return persistUserNode(userId, node);
  }

  return {
    init,
    getDeviceUser,
    setDeviceUser,
    getData,
    getConnectionMode,
    updateProfile,
    startSleep,
    wakeUp,
    addManualLog,
    deleteLog
  };
})();
