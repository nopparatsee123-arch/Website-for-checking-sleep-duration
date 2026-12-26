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
    const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 20) : "";
    const emoji = typeof raw.emoji === "string" ? raw.emoji.trim().slice(0, 16) : "";
    const avatar = typeof raw.avatarUrl === "string" ? raw.avatarUrl : "";
    const safeAvatar = /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(avatar) ||
      /^https:\/\/[a-z0-9.-]+(?::\d+)?\/[\w./%?&=#-]*$/i.test(avatar);
    return {
      name: name || fallback.name,
      emoji: emoji || fallback.emoji,
      avatarUrl: safeAvatar && avatar.length <= 700000 ? avatar : ""
    };
  }

  function normalizeLog(log) {
    if (!log || typeof log !== "object") return null;
    const bedTime = Number(log.bedTime);
    const wakeTime = Number(log.wakeTime);
    const durationMinutes = Number(log.durationMinutes);
    if (!Number.isFinite(bedTime) || !Number.isFinite(wakeTime) ||
        wakeTime <= bedTime || !Number.isFinite(durationMinutes) ||
        durationMinutes <= 0 || durationMinutes > 1440 ||
        Math.abs((wakeTime - bedTime) / 60000 - durationMinutes) > 2) return null;
    const score = Number(log.score);
    const tiers = ["low", "fair", "good", "excellent"];
    return {
      id: typeof log.id === "string" ? log.id.slice(0, 100) : "",
      bedTime, wakeTime, durationMinutes,
      score: Number.isFinite(score) ? Math.max(1, Math.min(100, Math.round(score))) : 0,
      scoreLabel: typeof log.scoreLabel === "string" ? log.scoreLabel.slice(0, 30) : "ยังไม่มีคะแนน",
      scoreTier: tiers.includes(log.scoreTier) ? log.scoreTier : "good"
    };
  }

  function normalizeUserNode(node) {
    if (!node || typeof node !== "object") {
      return { isSleeping: false, sleepStart: null, logs: [] };
    }
    let logsArray = [];
    if (Array.isArray(node.logs)) {
      logsArray = node.logs.map(normalizeLog).filter(Boolean);
    } else if (node.logs && typeof node.logs === "object") {
      logsArray = Object.values(node.logs).map(normalizeLog).filter(Boolean);
    }
    logsArray.sort((a, b) => b.wakeTime - a.wakeTime);

    return {
      isSleeping: Boolean(node.isSleeping) && Number.isFinite(Number(node.sleepStart)) && Number(node.sleepStart) > 0,
      sleepStart: Number.isFinite(Number(node.sleepStart)) && Number(node.sleepStart) > 0 ? Number(node.sleepStart) : null,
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
      return true;
    } catch (e) {
      console.error("ไม่สามารถบันทึก localStorage ได้:", e);
      throw new Error("พื้นที่จัดเก็บเต็มหรือเบราว์เซอร์ไม่อนุญาตให้บันทึกข้อมูล");
    }
  }

  function notifyChange() {
    if (typeof onChangeCallback === "function") {
      onChangeCallback(currentData, mode);
    }
  }

  function init(callback) {
    onChangeCallback = callback;
    currentData = cloneDefault();
    mode = "connecting";
    let isConnected = false;
    let hasInitialSnapshot = false;
    notifyChange();

    const cfg = window.APP_CONFIG || {};
    const authUser = window.firebase && firebase.auth ? firebase.auth().currentUser : null;
    const expectedUid = cfg.SHARED_AUTH && cfg.SHARED_AUTH.uid;

    if (!isFirebaseConfigured() || !window.firebase || !firebase.database ||
        !authUser || !expectedUid || authUser.uid !== expectedUid) {
      mode = "error";
      console.error("SleepDuo requires an authenticated shared Firebase account before loading data.");
      notifyChange();
      return;
    }

    try {
      if (!firebase.apps.length) firebase.initializeApp(cfg.FIREBASE_CONFIG);
      db = firebase.database();

      db.ref(".info/connected").on("value", (snapshot) => {
        isConnected = snapshot.val() === true;
        if (!isConnected) {
          mode = "offline";
        } else if (hasInitialSnapshot) {
          mode = "firebase";
        } else {
          mode = "connecting";
        }
        notifyChange();
      });

      const rootRef = db.ref(cfg.FIREBASE_ROOT_PATH);
      rootRef.on(
        "value",
        (snapshot) => {
          const val = snapshot.val();
          currentData = val ? normalizeAllData(val) : cloneDefault();
          hasInitialSnapshot = true;
          mode = isConnected ? "firebase" : "offline";
          notifyChange();
        },
        (err) => {
          console.error("Firebase read failed; local fallback is disabled:", err);
          mode = "error";
          notifyChange();
        }
      );
    } catch (err) {
      console.error("Firebase initialization failed; local fallback is disabled:", err);
      mode = "error";
      notifyChange();
    }
  }

  function canEdit(userId) {
    return window.SleepDuoRole === "shared" ||
      (window.SleepDuoRole === userId && (userId === "me" || userId === "partner"));
  }

  function getDeviceUser() {
    if (window.SleepDuoRole === "me" || window.SleepDuoRole === "partner") return window.SleepDuoRole;
    const key = window.APP_CONFIG.STORAGE_KEYS.DEVICE_USER;
    try {
      const saved = localStorage.getItem(key);
      return saved === "partner" ? "partner" : "me";
    } catch (_) {
      return "me";
    }
  }

  function setDeviceUser(userId) {
    if (window.SleepDuoRole === "me" || window.SleepDuoRole === "partner") return window.SleepDuoRole;
    const valid = userId === "partner" ? "partner" : "me";
    try { localStorage.setItem(window.APP_CONFIG.STORAGE_KEYS.DEVICE_USER, valid); }
    catch (error) { console.warn("บันทึกผู้ใช้ของเครื่องนี้ไม่ได้:", error); }
    return valid;
  }

  function getData() {
    return currentData;
  }

  function getConnectionMode() {
    return mode;
  }

  function requireOnlineDatabase() {
    if (mode !== "firebase" || !db) {
      return Promise.reject(new Error(
        mode === "offline"
          ? "ขณะนี้ออฟไลน์ ยังไม่ได้บันทึกข้อมูล กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง"
          : "Firebase ยังไม่พร้อมใช้งาน ข้อมูลยังไม่ได้ถูกบันทึก กรุณาตรวจสอบการเข้าสู่ระบบและสิทธิ์ฐานข้อมูล"
      ));
    }
    return Promise.resolve();
  }

  function persistUserNode(userId, userNode) {
    const normalized = normalizeUserNode(userNode);
    return requireOnlineDatabase().then(() => {
      const rootPath = window.APP_CONFIG.FIREBASE_ROOT_PATH;
      return db.ref(`${rootPath}/${userId}`).set(normalized);
    });
  }

  function updateProfile(userId, profilePatch) {
    if (!canEdit(userId)) return Promise.reject(new Error("คุณแก้ไขได้เฉพาะโปรไฟล์ของบัญชีตัวเอง"));
    const defaults = getDefaultProfiles();
    const target = userId === "partner" ? "partner" : "me";
    const merged = normalizeProfile(
      { ...currentData.profiles[target], ...profilePatch },
      defaults[target]
    );
    return requireOnlineDatabase().then(() => {
      const rootPath = window.APP_CONFIG.FIREBASE_ROOT_PATH;
      return db.ref(`${rootPath}/profiles/${target}`).set(merged);
    });
  }

  function startSleep(userId, startMs = Date.now()) {
    if (!canEdit(userId)) return Promise.reject(new Error("บัญชีนี้ไม่มีสิทธิ์แก้ไขข้อมูลของอีกคน"));
    if (userId !== "me" && userId !== "partner") return Promise.reject(new Error("ไม่พบผู้ใช้"));
    if (currentData[userId].isSleeping) return Promise.reject(new Error("กำลังบันทึกการนอนอยู่แล้ว"));
    if (!Number.isFinite(Number(startMs)) || Number(startMs) <= 0) return Promise.reject(new Error("เวลาไม่ถูกต้อง"));
    const node = normalizeUserNode(currentData[userId]);
    node.isSleeping = true;
    node.sleepStart = startMs;
    return persistUserNode(userId, node);
  }

  function wakeUp(userId, endMs = Date.now()) {
    if (!canEdit(userId)) return Promise.reject(new Error("บัญชีนี้ไม่มีสิทธิ์แก้ไขข้อมูลของอีกคน"));
    if (userId !== "me" && userId !== "partner") return Promise.reject(new Error("ไม่พบผู้ใช้"));
    const node = normalizeUserNode(currentData[userId]);
    if (!node.isSleeping || !node.sleepStart) return Promise.reject(new Error("ยังไม่มีเวลาเข้านอนที่กำลังบันทึก"));
    if (!Number.isFinite(Number(endMs)) || Number(endMs) <= 0) return Promise.reject(new Error("เวลาตื่นไม่ถูกต้อง"));
    const startMs = node.sleepStart;
    const safeEnd = endMs > startMs ? endMs : startMs + 60 * 1000;

    const durationMinutes = window.SleepCalc.calculateDurationMinutes(startMs, safeEnd);
    if (durationMinutes <= 0 || durationMinutes > 1440) return Promise.reject(new Error("ระยะเวลานอนไม่ถูกต้อง"));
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
    if (!canEdit(userId)) return Promise.reject(new Error("บันทึกย้อนหลังได้เฉพาะบัญชีของตัวเอง"));
    if (userId !== "me" && userId !== "partner") return Promise.reject(new Error("ไม่พบผู้ใช้"));
    if (!Number.isFinite(Number(bedMs)) || !Number.isFinite(Number(wakeMs)) ||
        Number(wakeMs) <= Number(bedMs) || Number(wakeMs) - Number(bedMs) > 86400000) {
      return Promise.reject(new Error("ช่วงเวลานอนไม่ถูกต้อง"));
    }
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
    if (!canEdit(userId)) return Promise.reject(new Error("ลบได้เฉพาะประวัติของบัญชีตัวเอง"));
    if (userId !== "me" && userId !== "partner") return Promise.reject(new Error("ไม่พบผู้ใช้"));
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
