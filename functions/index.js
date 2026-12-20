const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { timingSafeEqual } = require("node:crypto");

initializeApp();

const sharedUsername = defineSecret("SLEEPDUO_USERNAME");
const sharedPassword = defineSecret("SLEEPDUO_PASSWORD");

// Keep this UID identical to the UID already allowed by database.rules.json.
// This preserves access to the existing Realtime Database data.
const SHARED_UID = "4AYMcsB0slgjByIDVsoG9KgCcQf1";

function safeEqual(a, b) {
  const left = Buffer.from(String(a), "utf8");
  const right = Buffer.from(String(b), "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

exports.loginWithUsername = onCall(
  {
    region: "asia-southeast1",
    secrets: [sharedUsername, sharedPassword],
    maxInstances: 5
  },
  async (request) => {
    const input = request.data || {};
    const username = typeof input.username === "string" ? input.username.trim() : "";
    const password = typeof input.password === "string" ? input.password : "";

    if (!username || !password || username.length > 64 || password.length > 256) {
      throw new HttpsError("unauthenticated", "Invalid username or password.");
    }

    const validUsername = safeEqual(username, sharedUsername.value());
    const validPassword = safeEqual(password, sharedPassword.value());

    if (!validUsername || !validPassword) {
      throw new HttpsError("unauthenticated", "Invalid username or password.");
    }

    const token = await getAuth().createCustomToken(SHARED_UID, {
      access: "sleepduo-shared"
    });
    return { token };
  }
);
