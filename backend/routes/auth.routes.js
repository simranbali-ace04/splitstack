const Express = require("express");
const router = Express.Router();
const {handleRegister, handleLogin, handleLogout, handleGetMe} = require("../controllers/auth.controller");
const { loginRateLimiter, registerRateLimiter } = require("../middlewares/rateLimit.middleware");
const { verifyToken } = require("../middlewares/auth.middleware");

router.post("/register", registerRateLimiter, handleRegister);
router.post("/login", loginRateLimiter, handleLogin);
router.post("/logout", handleLogout);
router.get("/me", verifyToken, handleGetMe);

module.exports = router;