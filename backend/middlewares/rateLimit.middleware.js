const { rateLimit } = require("express-rate-limit");

const RATE_LIMIT_MESSAGE = "Too many requests. Please try again later.";

const createAuthLimiter = ({ windowMs, limit }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => {
      return res.status(429).json({ message: RATE_LIMIT_MESSAGE });
    },
  });

const loginRateLimiter = createAuthLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
});

const registerRateLimiter = createAuthLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
});

module.exports = {
  loginRateLimiter,
  registerRateLimiter,
};
