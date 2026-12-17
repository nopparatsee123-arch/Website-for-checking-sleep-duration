/**
 * config.js
 * ค่าตั้งต้นของแอป SleepDuo และ Firebase Realtime Database
 * ------------------------------------------------------------------
 * วิธีเปิดใช้งานซิงค์ออนไลน์ผ่าน Firebase:
 * 1. สร้างโปรเจกต์ใน https://console.firebase.google.com/
 * 2. เปิดใช้งาน Realtime Database และตั้ง Security Rules ให้จำกัดสิทธิ์ผู้ใช้ (ห้ามเปิด read/write สาธารณะ)
 * 3. เปิด Email/Password Authentication และสร้างบัญชีผู้ใช้สองบัญชี
 * 4. ใส่ Firebase Web config และ UID ของบัญชีทั้งสองด้านล่าง
 *    (ระบบออนไลน์จะไม่เปิด Dashboard หากยังตั้งค่าไม่ครบ)
 */

window.APP_CONFIG = {
  FIREBASE_CONFIG: {
    apiKey: "",
    authDomain: "",
    databaseURL: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  },

  FIREBASE_ROOT_PATH: "sleepDuoData",

  // ใส่ Firebase Auth UID ของบัญชีแต่ละคนหลังสร้างบัญชีใน Firebase Console
  AUTH_USERS: { meUid: "", partnerUid: "" },

  SLEEP_TARGET_HOURS: 8,

  STORAGE_KEYS: {
    DEVICE_USER: "sleepduo_device_user",
    LOCAL_DATA: "sleepduo_local_data_v1"
  },

  PROFILES: {
    me: {
      id: "me",
      name: "ผม",
      emoji: "🐺",
      color: "#38bdf8"
    },
    partner: {
      id: "partner",
      name: "แมวอ้วง",
      emoji: "🐱",
      color: "#c084fc"
    }
  }
};
