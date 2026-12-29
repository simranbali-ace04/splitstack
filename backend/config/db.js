const mongoose = require("mongoose");

const VALID_ENVIRONMENTS = new Set(["development", "test", "production"]);
const URI_VARIABLES = {
  development: "MONGO_DEV_URI",
  test: "MONGO_TEST_URI",
  production: "MONGO_PROD_URI",
};
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

class MongoConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "MongoConfigError";
  }
}

function normalizeNodeEnv(nodeEnv) {
  const value =
    nodeEnv === undefined || nodeEnv === null
      ? ""
      : String(nodeEnv).trim().toLowerCase();

  if (!value) {
    return "development";
  }

  if (!VALID_ENVIRONMENTS.has(value)) {
    throw new MongoConfigError(
      "NODE_ENV must be one of development, test, or production"
    );
  }

  return value;
}

function parseMongoUri(uri, variableName) {
  if (typeof uri !== "string" || !uri.trim()) {
    throw new MongoConfigError(`${variableName} is required`);
  }

  const value = uri.trim();
  if (/\s/.test(value)) {
    throw new MongoConfigError(
      `${variableName} must be a valid MongoDB connection string`
    );
  }

  const schemeMatch = /^(mongodb(?:\+srv)?):\/\//i.exec(value);
  if (!schemeMatch) {
    throw new MongoConfigError(
      `${variableName} must start with mongodb:// or mongodb+srv://`
    );
  }

  const protocol = schemeMatch[1].toLowerCase();
  const remainder = value.slice(schemeMatch[0].length);
  const authorityEnd = remainder.search(/[/?#]/);
  const authority =
    authorityEnd === -1 ? remainder : remainder.slice(0, authorityEnd);
  if (!authority) {
    throw new MongoConfigError(`${variableName} must include a host`);
  }

  const hostPart = authority.slice(authority.lastIndexOf("@") + 1);
  if (!hostPart) {
    throw new MongoConfigError(`${variableName} must include a host`);
  }

  const rawHosts = hostPart.split(",");
  if (protocol === "mongodb+srv" && rawHosts.length !== 1) {
    throw new MongoConfigError(
      `${variableName} must include a single host for mongodb+srv`
    );
  }

  const hosts = rawHosts.map((entry) => {
    if (!entry) {
      throw new MongoConfigError(
        `${variableName} must include a valid host`
      );
    }

    let host;
    if (entry.startsWith("[")) {
      const closingBracket = entry.indexOf("]");
      if (closingBracket === -1) {
        throw new MongoConfigError(
          `${variableName} must include a valid host`
        );
      }
      host = entry.slice(1, closingBracket);
      const suffix = entry.slice(closingBracket + 1);
      if (suffix && !/^:\d+$/.test(suffix)) {
        throw new MongoConfigError(
          `${variableName} must include a valid host`
        );
      }
    } else {
      const colonIndex = entry.indexOf(":");
      if (colonIndex !== -1) {
        if (entry.indexOf(":", colonIndex + 1) !== -1) {
          throw new MongoConfigError(
            `${variableName} must include a valid host`
          );
        }
        host = entry.slice(0, colonIndex);
        const port = entry.slice(colonIndex + 1);
        if (!/^\d+$/.test(port)) {
          throw new MongoConfigError(
            `${variableName} must include a valid host`
          );
        }
      } else {
        host = entry;
      }
    }

    if (!host) {
      throw new MongoConfigError(`${variableName} must include a valid host`);
    }

    return host.toLowerCase();
  });

  return { protocol, hosts, uri: value };
}

function assertLoopbackHost(parsedUri, variableName) {
  if (parsedUri.protocol !== "mongodb") {
    throw new MongoConfigError(
      `${variableName} must use mongodb:// with a local loopback host`
    );
  }

  if (!parsedUri.hosts.every((host) => LOOPBACK_HOSTS.has(host))) {
    throw new MongoConfigError(
      `${variableName} must point to a local loopback MongoDB host (localhost, 127.0.0.1, or ::1)`
    );
  }
}

function resolveMongoConfig(options = {}) {
  const env = options.env || process.env;
  const environment = normalizeNodeEnv(
    options.environment === undefined ? env.NODE_ENV : options.environment
  );
  const variableName = URI_VARIABLES[environment];
  const rawUri = env[variableName];

  if (typeof rawUri !== "string" || !rawUri.trim()) {
    throw new MongoConfigError(
      `${variableName} is required when NODE_ENV=${environment}`
    );
  }

  const parsedUri = parseMongoUri(rawUri, variableName);
  if (environment !== "production") {
    assertLoopbackHost(parsedUri, variableName);
  }

  return {
    environment,
    uriVariable: variableName,
    uri: parsedUri.uri,
  };
}

function sanitizeMongoConnectionError(error) {
  const errorName =
    error &&
    typeof error.name === "string" &&
    /^[A-Za-z0-9_.-]+$/.test(error.name)
      ? error.name
      : "MongoError";
  const rawCode = error && error.code;
  const safeCode =
    (typeof rawCode === "number" && Number.isFinite(rawCode)) ||
    (typeof rawCode === "string" && /^[A-Za-z0-9_.-]+$/.test(rawCode))
      ? rawCode
      : undefined;

  const message =
    safeCode === undefined
      ? `MongoDB connection failed (${errorName})`
      : `MongoDB connection failed (${errorName}, code ${safeCode})`;

  const sanitized = new Error(message);
  sanitized.name = "MongoConnectionError";
  if (safeCode !== undefined) {
    sanitized.code = safeCode;
  }
  return sanitized;
}

async function connectDB(options = {}) {
  const config = resolveMongoConfig(options);
  const connectOptions = {};
  if (options.dbName) {
    connectOptions.dbName = options.dbName;
  }

  try {
    return await mongoose.connect(config.uri, connectOptions);
  } catch (error) {
    throw sanitizeMongoConnectionError(error);
  }
}

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.resolveMongoConfig = resolveMongoConfig;
module.exports.normalizeNodeEnv = normalizeNodeEnv;
module.exports.sanitizeMongoConnectionError = sanitizeMongoConnectionError;
module.exports.MongoConfigError = MongoConfigError;
