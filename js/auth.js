/* Shared anniversary-code gate for the two-person SleepDuo space.
 * The code is verified by Firebase Authentication; it is never stored in this file.
 */
(function () {
  const cfg = window.APP_CONFIG || {};
  const shared = cfg.SHARED_AUTH || {};
  const gate = document.getElementById("authGate");
  const app = document.getElementById("appRoot");
  const form = document.getElementById("loginForm");
  const password = document.getElementById("loginPassword");
  const errorEl = document.getElementById("loginError");
  const logout = document.getElementById("logoutBtn");
  let auth = null;

  function showError(message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  function showLogin(message) {
    app.hidden = true;
    gate.hidden = false;
    logout.hidden = true;
    if (message) showError(message);
  }

  function configured() {
    const f = cfg.FIREBASE_CONFIG || {};
    return Boolean(
      f.apiKey && f.authDomain && f.databaseURL && f.projectId &&
      shared.email && shared.uid
    );
  }

  if (!configured() || !window.firebase || !firebase.auth) {
    showLogin("ยังตั้งค่า Firebase ไม่ครบ กรุณาสร้างบัญชีรหัสร่วมใน Authentication และใส่ UID ใน js/config.js ก่อน");
    form.addEventListener("submit", event => {
      event.preventDefault();
      showError("ระบบยังไม่พร้อมใช้งาน กรุณาตั้งค่า Firebase ให้ครบก่อน");
    });
    return;
  }

  try {
    if (!firebase.apps.length) firebase.initializeApp(cfg.FIREBASE_CONFIG);
    auth = firebase.auth();
  } catch (error) {
    showLogin("เริ่มต้น Firebase ไม่สำเร็จ กรุณาตรวจสอบการตั้งค่า");
    return;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    errorEl.hidden = true;
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await auth.signInWithEmailAndPassword(shared.email, password.value);
      password.value = "";
    } catch (error) {
      showError("รหัสไม่ถูกต้อง หรือยังไม่ได้สร้างบัญชีรหัสร่วมใน Firebase");
    } finally {
      submit.disabled = false;
    }
  });

  logout.addEventListener("click", () => auth.signOut());

  auth.onAuthStateChanged(user => {
    if (!user) {
      window.SleepDuoRole = null;
      showLogin();
      return;
    }
    if (user.uid !== shared.uid) {
      auth.signOut();
      showLogin("บัญชีนี้ไม่ได้รับอนุญาตให้เข้าถึง SleepDuo");
      return;
    }
    window.SleepDuoRole = "shared";
    gate.hidden = true;
    app.hidden = false;
    logout.hidden = false;
    window.dispatchEvent(new CustomEvent("sleepduo:ready", {
      detail: { role: "shared" }
    }));
  });
})();
