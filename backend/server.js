require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const express = require("express");
const helmet = require("helmet");
const app = express();
const PORT = process.env.PORT || 8000;
const isProduction = process.env.NODE_ENV === "production";
const cookieParser = require("cookie-parser");
const connectDB = require("./config/db");
const authRoutes = require("./routes/auth.routes");
const groupRoutes = require("./routes/group.routes");
const userRoutes = require("./routes/user.routes");
const {logResReq} = require("./middlewares/expense.middleware");
const { verifyToken } = require("./middlewares/auth.middleware");

app.disable("x-powered-by");
app.use(
  helmet({
    strictTransportSecurity: isProduction,
  })
);

app.use(logResReq("log.txt"));

app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(cookieParser());

app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.use("/api/auth", authRoutes );
app.use("/api/groups", verifyToken, groupRoutes);
app.use("/api/users", verifyToken, userRoutes);

app.use((req, res) => {
  return res.status(404).json({ message: "Not found" });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  console.error(err);
  const status = Number(err.status || err.statusCode) || 500;
  const clientStatus = status >= 400 && status < 500 ? status : 500;
  const message =
    clientStatus === 400
      ? "Invalid request"
      : clientStatus === 413
        ? "Request payload too large"
        : clientStatus < 500
          ? "Request failed"
          : "Internal server error";
  return res.status(clientStatus).json({ message });
});

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      console.log("Connected to MongoDB");
      app.listen(PORT, () => {
        console.log(`Server started at PORT ${PORT}`);
      });
    } catch (error) {
      const message =
        error && typeof error.message === "string"
          ? error.message
          : "Database connection failed";
      console.error(`Failed to start server: ${message}`);
      process.exit(1);
    }
  })();
}

module.exports = app;
