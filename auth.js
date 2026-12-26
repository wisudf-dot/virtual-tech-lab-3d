
let googleCredential = null;

function updateLoginStatus(message, color = "#fbbf24") {
  const status = document.getElementById("login-status");

  if (status) {
    status.textContent = message;
    status.style.color = color;
  }
}

function handleGoogleSignIn(response) {
  if (!response || !response.credential) {
    updateLoginStatus("ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่");
    return;
  }

  // เก็บ ID Token ไว้ชั่วคราวในหน่วยความจำ
  googleCredential = response.credential;

  // อ่านข้อมูลเบื้องต้นจาก ID Token
  // ยังไม่ถือว่าเป็นการยืนยันตัวตนที่เชื่อถือได้
  try {
    const parts = response.credential.split(".");
    const payload = JSON.parse(
      atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))
    );

    const email = String(payload.email || "").toLowerCase();
    const domain = email.split("@")[1];

    if (
      payload.email_verified !== true ||
      domain !== window.APP_CONFIG.ALLOWED_EMAIL_DOMAIN
    ) {
      googleCredential = null;
      updateLoginStatus(
        "กรุณาใช้บัญชี Google ของโรงเรียน @lscn.ac.th",
        "#f87171"
      );
      return;
    }

    updateLoginStatus(
      "ได้รับข้อมูลบัญชีแล้ว กำลังรอการตรวจสอบจากระบบ",
      "#60a5fa"
    );

  } catch (error) {
    googleCredential = null;
    updateLoginStatus("ไม่สามารถอ่านข้อมูลบัญชีได้", "#f87171");
  }
}

function initializeGoogleSignIn() {
  if (!window.APP_CONFIG?.GOOGLE_CLIENT_ID) {
    updateLoginStatus("ไม่พบการตั้งค่า Google Client ID", "#f87171");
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

  google.accounts.id.renderButton(
    document.getElementById("google-signin-button"),
    {
      theme: "outline",
      size: "large",
      shape: "rectangular",
      text: "signin_with",
      width: 280
    }
  );
}

window.addEventListener("load", initializeGoogleSignIn);
