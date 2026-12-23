const Express = require("express");
const router = Express.Router();
const {handleRegister, handleLogin, handleLogout} = require("../controllers/auth.controller");
const { loginRateLimiter, registerRateLimiter } = require("../middlewares/rateLimit.middleware");

router.post("/register", registerRateLimiter, handleRegister);
router.post("/login", loginRateLimiter, handleLogin);
router.post("/logout", handleLogout);

module.exports = router;