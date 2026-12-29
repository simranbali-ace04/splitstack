"use strict";

const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });

const mongoose = require("mongoose");
const { connectDB } = require("../../config/db");

async function connectTestDB(dbName) {
  if (typeof dbName !== "string" || !dbName.trim()) {
    throw new Error("A non-empty test database name is required");
  }

  return connectDB({
    environment: "test",
    dbName,
  });
}

async function cleanupTestDB() {
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  }
}

module.exports = {
  connectTestDB,
  cleanupTestDB,
};
