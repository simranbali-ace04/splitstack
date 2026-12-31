const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/user.model");
const { clearAuthCookie } = require("../config/cookie");

async function verifyToken(req, res, next) {
  const token = req.cookies?.token;

  if (!token) {
    return res.status(401).json({ message: "Access denied. No token provided" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch (error) {
    clearAuthCookie(res);
    return res.status(401).json({ message: "Invalid token" });
  }

  if (
    !decoded ||
    typeof decoded !== "object" ||
    typeof decoded.id !== "string" ||
    !mongoose.isObjectIdOrHexString(decoded.id)
  ) {
    clearAuthCookie(res);
    return res.status(401).json({ message: "Invalid token" });
  }

  try {
    const userExists = await User.exists({ _id: decoded.id });
    if (!userExists) {
      clearAuthCookie(res);
      return res.status(401).json({ message: "User not found" });
    }
  } catch (error) {
    return next(error);
  }

  res.setHeader("Cache-Control", "no-store");
  req.user = decoded;
  next();
}

module.exports = { verifyToken };
