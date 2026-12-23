const AUTH_COOKIE_NAME = "token";
const AUTH_COOKIE_PATH = "/";
const AUTH_SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const AUTH_JWT_EXPIRES_IN = AUTH_SESSION_DURATION_MS / 1000;

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: AUTH_SESSION_DURATION_MS,
    path: AUTH_COOKIE_PATH,
  };
}

function getClearCookieOptions() {
  const { maxAge, ...options } = getCookieOptions();
  return options;
}

function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
}

module.exports = {
  AUTH_COOKIE_NAME,
  AUTH_COOKIE_PATH,
  AUTH_SESSION_DURATION_MS,
  AUTH_JWT_EXPIRES_IN,
  getCookieOptions,
  getClearCookieOptions,
  setAuthCookie,
  clearAuthCookie,
};
