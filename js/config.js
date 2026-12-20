/**
 * config.js
 * ค่าตั้งต้นของแอป SleepDuo และ Firebase Realtime Database
 *
 * Firebase Web App: sleepduo-fcf50
 * Database location: Singapore (asia-southeast1)
 * เติม UID ของบัญชีทั้งสองคนก่อนเปิดใช้งานระบบออนไลน์
 */

window.APP_CONFIG = {
  FIREBASE_CONFIG: {
    apiKey: "AIzaSyBu4RCoY0zwJ6y_gm0pE27rwc8-nGnwAtY",
    authDomain: "sleepduo-fcf50.firebaseapp.com",
    databaseURL: "https://sleepduo-fcf50-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "sleepduo-fcf50",
    storageBucket: "sleepduo-fcf50.firebasestorage.app",
    messagingSenderId: "71710646584",
    appId: "1:71710646584:web:32862432ef12e77ab2e1cd"
  },

  FIREBASE_ROOT_PATH: "sleepDuoData",

  // UID เดิมที่ Realtime Database Rules อนุญาตไว้ ต้องคงเดิมเพื่อรักษาสิทธิ์ข้อมูลเก่า
  // ชื่อบัญชีและรหัสผ่านจะเก็บใน Firebase Secret Manager ไม่ใส่ในไฟล์นี้
  SHARED_AUTH: {
    uid: "4AYMcsB0slgjByIDVsoG9KgCcQf1",
    functionsRegion: "asia-southeast1"
  },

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
