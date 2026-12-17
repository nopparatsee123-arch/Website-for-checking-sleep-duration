/* Two-person Firebase Authentication gate. Accounts are created in Firebase Console. */
(function () {
  const cfg = window.APP_CONFIG;
  const gate = document.getElementById("authGate");
  const app = document.getElementById("appRoot");
  const form = document.getElementById("loginForm");
  const email = document.getElementById("loginEmail");
  const password = document.getElementById("loginPassword");
  const errorEl = document.getElementById("loginError");
  const logout = document.getElementById("logoutBtn");
  let auth = null;
  let role = null;

  function showError(message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  function configured() {
    const f = cfg.FIREBASE_CONFIG || {};
    return Boolean(f.apiKey && f.authDomain && f.databaseURL && f.projectId &&
      cfg.AUTH_USERS && cfg.AUTH_USERS.meUid && cfg.AUTH_USERS.partnerUid);
  }

  function resolveRole(user) {
    if (!user) return null;
    if (user.uid === cfg.AUTH_USERS.meUid) return "me";
    if (user.uid === cfg.AUTH_USERS.partnerUid) return "partner";
    return null;
  }

  function showLogin(message) {
    app.hidden = true;
    gate.hidden = false;
    logout.hidden = true;
    if (message) showError(message);
  }

  if (!configured() || !window.firebase || !firebase.auth) {
    showLogin("ยังตั้งค่า Firebase ไม่ครบ กรุณาตั้งค่า Firebase Config และ UID ของบัญชีทั้งสองคนก่อน");
    form.addEventListener("submit", e => { e.preventDefault(); showError("ยังไม่สามารถเข้าสู่ระบบได้ เพราะยังไม่ได้ตั้งค่า Firebase"); });
    return;
  }

  try {
    if (!firebase.apps.length) firebase.initializeApp(cfg.FIREBASE_CONFIG);
    auth = firebase.auth();
  } catch (error) {
    showLogin("เริ่มต้น Firebase ไม่สำเร็จ กรุณาตรวจสอบการตั้งค่า");
    return;
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    errorEl.hidden = true;
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await auth.signInWithEmailAndPassword(email.value.trim(), password.value);
    } catch (error) {
      showError("เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบอีเมลและรหัสผ่าน");
    } finally {
      submit.disabled = false;
    }
  });

  logout.addEventListener("click", () => auth.signOut());

  auth.onAuthStateChanged(user => {
    role = resolveRole(user);
    if (!user) {
      window.SleepDuoRole = null;
      showLogin();
      return;
    }
    if (!role) {
      auth.signOut();
      showLogin("บัญชีนี้ไม่ได้รับอนุญาตให้เข้าถึงพื้นที่ SleepDuo");
      return;
    }
    window.SleepDuoRole = role;
    gate.hidden = true;
    app.hidden = false;
    logout.hidden = false;
    window.dispatchEvent(new CustomEvent("sleepduo:ready", { detail: { role } }));
  });
})();
