/* Shared username/password login via Firebase Callable Function.
 * Credentials are verified server-side; no email is requested or stored in the browser.
 */
(function () {
  const cfg = window.APP_CONFIG || {};
  const shared = cfg.SHARED_AUTH || {};
  const gate = document.getElementById("authGate");
  const app = document.getElementById("appRoot");
  const form = document.getElementById("loginForm");
  const username = document.getElementById("loginUsername");
  const password = document.getElementById("loginPassword");
  const errorEl = document.getElementById("loginError");
  const logout = document.getElementById("logoutBtn");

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
    return Boolean(f.apiKey && f.authDomain && f.databaseURL && f.projectId &&
      shared.uid && shared.functionsRegion);
  }

  if (!configured() || !window.firebase || !firebase.auth || !firebase.functions) {
    showLogin("ระบบเข้าสู่ระบบยังตั้งค่าไม่ครบ กรุณาตรวจสอบ Firebase และ Cloud Functions");
    form.addEventListener("submit", event => {
      event.preventDefault();
      showError("ระบบยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ");
    });
    return;
  }

  try {
    if (!firebase.apps.length) firebase.initializeApp(cfg.FIREBASE_CONFIG);
  } catch (error) {
    showLogin("เริ่มต้น Firebase ไม่สำเร็จ กรุณาตรวจสอบการตั้งค่า");
    return;
  }

  const auth = firebase.auth();
  const functions = firebase.app().functions(shared.functionsRegion);
  const loginWithUsername = functions.httpsCallable("loginWithUsername");
  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(error => {
    console.warn("ตั้งค่าการจดจำเซสชันไม่สำเร็จ:", error);
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    errorEl.hidden = true;
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const result = await loginWithUsername({
        username: username.value.trim(),
        password: password.value
      });
      if (!result.data || !result.data.token) throw new Error("missing-token");
      await auth.signInWithCustomToken(result.data.token);
      password.value = "";
    } catch (error) {
      console.error("SleepDuo login failed:", error);
      showError("ชื่อบัญชีหรือรหัสผ่านไม่ถูกต้อง หรือระบบล็อกอินยังไม่ได้เปิดใช้งาน");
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
