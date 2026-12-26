
/**
 * VIRTUAL TECH LAB 3D
 * Authentication Manager
 * Google Sign-In + Apps Script Session API
 */

(() => {
  "use strict";

  const SESSION_KEY = "VTL3D_SESSION_TOKEN";
  const USER_KEY = "VTL3D_USER";

  let isLoggingIn = false;
  let isLoggingOut = false;

  // -----------------------------
  // UI STATUS
  // -----------------------------

  function updateLoginStatus(message, color = "#fbbf24") {
    const status = document.getElementById("login-status");

    if (status) {
      status.textContent = message;
      status.style.color = color;
    }
  }

  function getSessionToken() {
    return sessionStorage.getItem(SESSION_KEY);
  }

  function saveSession(data) {
    sessionStorage.setItem(SESSION_KEY, data.sessionToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(USER_KEY);
  }

  function getCurrentUser() {
    try {
      const value = sessionStorage.getItem(USER_KEY);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      return null;
    }
  }

  // -----------------------------
  // BACKEND API
  // -----------------------------

  async function apiRequest(action, data = {}) {
    const apiUrl = window.APP_CONFIG?.API_URL;

    if (!apiUrl) {
      throw new Error("API_URL_NOT_CONFIGURED");
    }

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify({
        action,
        ...data
      }),
      redirect: "follow",
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("HTTP_" + response.status);
    }

    const text = await response.text();

    let result;

    try {
      result = JSON.parse(text);
    } catch (error) {
      throw new Error("INVALID_SERVER_RESPONSE");
    }

    if (!result || result.success !== true) {
      throw new Error(result?.message || "API_REQUEST_FAILED");
    }

    return result;
  }

  // -----------------------------
  // GOOGLE SIGN-IN
  // -----------------------------

  async function handleGoogleSignIn(response) {
    if (isLoggingIn) return;

    if (!response || !response.credential) {
      updateLoginStatus(
        "ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่",
        "#f87171"
      );
      return;
    }

    isLoggingIn = true;
    updateLoginStatus(
      "กำลังตรวจสอบบัญชี Google กับระบบโรงเรียน..."
    );

    try {
      // ส่ง ID Token ให้ Backend ตรวจสอบ
      const result = await apiRequest("LOGIN", {
        idToken: response.credential
      });

      if (!result.sessionToken || !result.user) {
        throw new Error("INVALID_LOGIN_RESPONSE");
      }

      // เก็บเฉพาะ Session Token ไม่เก็บ Google ID Token
      saveSession(result);

      updateLoginStatus(
        "เข้าสู่ระบบสำเร็จ",
        "#4ade80"
      );

      // แจ้งส่วนอื่นของเว็บไซต์
      window.dispatchEvent(
        new CustomEvent("vtl3d:login", {
          detail: {
            user: result.user,
            expiresAt: result.expiresAt
          }
        })
      );

    } catch (error) {
      clearSession();

      console.error("Login error:", error);

      const message = error.message || "";

      if (message === "INVALID_GOOGLE_TOKEN") {
        updateLoginStatus(
          "บัญชี Google ไม่ผ่านการตรวจสอบ",
          "#f87171"
        );
      } else if (
        message === "DOMAIN_NOT_ALLOWED" ||
        message === "EMAIL_NOT_VERIFIED"
      ) {
        updateLoginStatus(
          "กรุณาใช้บัญชี Google ของโรงเรียน @lscn.ac.th",
          "#f87171"
        );
      } else if (message === "USER_INACTIVE") {
        updateLoginStatus(
          "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
          "#f87171"
        );
      } else if (
        message.includes("Failed to fetch") ||
        message.includes("NetworkError") ||
        message.includes("Load failed")
      ) {
        updateLoginStatus(
          "เชื่อมต่อ Backend ไม่สำเร็จ กรุณาตรวจสอบเครือข่ายหรือ CORS",
          "#f87171"
        );
      } else {
        updateLoginStatus(
          "เข้าสู่ระบบไม่สำเร็จ: " + message,
          "#f87171"
        );
      }

    } finally {
      isLoggingIn = false;
    }
  }

  // -----------------------------
  // CHECK SESSION
  // -----------------------------

  async function checkSession() {
    const token = getSessionToken();

    if (!token) {
      return false;
    }

    updateLoginStatus("กำลังตรวจสอบ Session...");

    try {
      const result = await apiRequest("ME", {
        sessionToken: token
      });

      sessionStorage.setItem(
        USER_KEY,
        JSON.stringify(result.user)
      );

      updateLoginStatus(
        "เข้าสู่ระบบแล้ว",
        "#4ade80"
      );

      window.dispatchEvent(
        new CustomEvent("vtl3d:session-restored", {
          detail: {
            user: result.user,
            expiresAt: result.expiresAt
          }
        })
      );

      return true;

    } catch (error) {
      clearSession();

      updateLoginStatus(
        "Session หมดอายุ กรุณาเข้าสู่ระบบใหม่",
        "#fbbf24"
      );

      return false;
    }
  }

  // -----------------------------
  // LOGOUT
  // -----------------------------

  async function logout() {
    if (isLoggingOut) return;

    const token = getSessionToken();

    if (!token) {
      clearSession();
      updateLoginStatus("ออกจากระบบแล้ว");
      return;
    }

    isLoggingOut = true;
    updateLoginStatus("กำลังออกจากระบบ...");

    try {
      await apiRequest("LOGOUT", {
        sessionToken: token
      });

      updateLoginStatus(
        "ออกจากระบบเรียบร้อยแล้ว",
        "#4ade80"
      );

    } catch (error) {
      console.error("Logout error:", error);

      updateLoginStatus(
        "ไม่สามารถยืนยันการออกจากระบบกับเซิร์ฟเวอร์ได้",
        "#f87171"
      );

    } finally {
      clearSession();
      isLoggingOut = false;

      window.dispatchEvent(
        new CustomEvent("vtl3d:logout")
      );
    }
  }

  // -----------------------------
  // GOOGLE INITIALIZATION
  // -----------------------------

  function initializeGoogleSignIn() {
    const button = document.getElementById(
      "google-signin-button"
    );

    if (!button) {
      console.error("Google Sign-In button not found");
      return;
    }

    if (!window.APP_CONFIG?.GOOGLE_CLIENT_ID) {
      updateLoginStatus(
        "ไม่พบ Google Client ID",
        "#f87171"
      );
      return;
    }

    if (!window.APP_CONFIG?.API_URL) {
      updateLoginStatus(
        "ไม่พบ Backend API URL",
        "#f87171"
      );
      return;
    }

    if (!window.google?.accounts?.id) {
      updateLoginStatus("กำลังโหลด Google Sign-In...");
      setTimeout(initializeGoogleSignIn, 500);
      return;
    }

    google.accounts.id.initialize({
      client_id: window.APP_CONFIG.GOOGLE_CLIENT_ID,
      callback: handleGoogleSignIn
    });

    google.accounts.id.renderButton(button, {
      theme: "outline",
      size: "large",
      shape: "rectangular",
      text: "signin_with",
      width: 280
    });

    // ตรวจสอบ Session เดิม
    checkSession();
  }

  // -----------------------------
  // PUBLIC API
  // -----------------------------

  window.APP_AUTH = Object.freeze({
    login: handleGoogleSignIn,
    logout,
    checkSession,
    getCurrentUser,
    getSessionToken,
    isAuthenticated: () => Boolean(getSessionToken())
  });

  window.addEventListener(
    "load",
    initializeGoogleSignIn
  );

})();
