"use strict";

const {
  resolveMongoConfig,
  normalizeNodeEnv,
  sanitizeMongoConnectionError,
} = require("../config/db");

const results = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertThrows(fn, expectedMessage, forbiddenSubstrings = []) {
  try {
    fn();
  } catch (error) {
    assert(
      error && typeof error.message === "string",
      "expected an error with a message"
    );
    assert(
      error.message.includes(expectedMessage),
      `expected error containing "${expectedMessage}", got "${error.message}"`
    );
    for (const forbidden of forbiddenSubstrings) {
      assert(
        !error.message.includes(forbidden),
        `error message exposed forbidden value "${forbidden}"`
      );
    }
    return;
  }
  throw new Error("expected configuration to be rejected");
}

function run(name, fn) {
  try {
    fn();
    results.push({ name, passed: true, detail: "PASS" });
  } catch (error) {
    results.push({ name, passed: false, detail: error.message });
  }
}

function main() {
  run("Missing NODE_ENV defaults to development and uses MONGO_DEV_URI", () => {
    const config = resolveMongoConfig({
      env: {
        MONGO_DEV_URI: "mongodb://localhost:27017/splitstack_dev",
        MONGO_TEST_URI: "mongodb://127.0.0.1:27017/splitstack_test",
        MONGO_PROD_URI: "mongodb+srv://user:pass@cluster.example.net/prod",
      },
    });
    assert(config.environment === "development", "expected development mode");
    assert(
      config.uriVariable === "MONGO_DEV_URI",
      "expected MONGO_DEV_URI to be selected"
    );
    assert(
      config.uri === "mongodb://localhost:27017/splitstack_dev",
      "unexpected development URI selected"
    );
    assert(normalizeNodeEnv("") === "development", "blank NODE_ENV should default to development");
  });

  run("Loopback hosts accepted for development and test", () => {
    for (const [environment, variable, host] of [
      ["development", "MONGO_DEV_URI", "localhost"],
      ["development", "MONGO_DEV_URI", "127.0.0.1"],
      ["test", "MONGO_TEST_URI", "::1"],
    ]) {
      const hostInUri = host === "::1" ? "[::1]" : host;
      const config = resolveMongoConfig({
        environment,
        env: {
          [variable]: `mongodb://${hostInUri}:27017/splitstack`,
        },
      });
      assert(config.environment === environment, `expected ${environment}`);
      assert(config.uriVariable === variable, `expected ${variable}`);
    }
  });

  run("Development and test reject remote hosts, including credentials", () => {
    const secret = "super-secret-password";
    const remoteUri = `mongodb+srv://appuser:${secret}@cluster0.example.net/splitstack`;
    for (const [environment, variable] of [
      ["development", "MONGO_DEV_URI"],
      ["test", "MONGO_TEST_URI"],
    ]) {
      assertThrows(
        () =>
          resolveMongoConfig({
            environment,
            env: { [variable]: remoteUri },
          }),
        "loopback",
        [secret, "cluster0.example.net"]
      );
    }

    assertThrows(
      () =>
        resolveMongoConfig({
          environment: "test",
          env: {
            MONGO_TEST_URI:
              "mongodb+srv://localhost:27017/splitstack_test",
          },
        }),
      "mongodb:// with a local loopback host"
    );

    assertThrows(
      () =>
        resolveMongoConfig({
          environment: "test",
          env: {
            MONGO_TEST_URI:
              "mongodb://localhost:27017,remote.example.net:27017/splitstack_test",
          },
        }),
      "loopback"
    );
  });

  run("Test mode requires MONGO_TEST_URI and ignores other variables", () => {
    assertThrows(
      () =>
        resolveMongoConfig({
          environment: "test",
          env: {
            MONGO_DEV_URI: "mongodb://localhost:27017/splitstack_dev",
            MONGO_PROD_URI: "mongodb+srv://user:pass@cluster.example.net/prod",
          },
        }),
      "MONGO_TEST_URI is required"
    );
  });

  run("Production requires MONGO_PROD_URI without local fallback", () => {
    assertThrows(
      () =>
        resolveMongoConfig({
          environment: "production",
          env: {
            MONGO_DEV_URI: "mongodb://localhost:27017/splitstack_dev",
            MONGO_TEST_URI: "mongodb://localhost:27017/splitstack_test",
          },
        }),
      "MONGO_PROD_URI is required"
    );

    const config = resolveMongoConfig({
      environment: "production",
      env: {
        MONGO_DEV_URI: "mongodb://localhost:27017/splitstack_dev",
        MONGO_TEST_URI: "mongodb://localhost:27017/splitstack_test",
        MONGO_PROD_URI:
          "mongodb+srv://user:pass@cluster0.example.net/splitstack",
      },
    });
    assert(config.environment === "production", "expected production mode");
    assert(
      config.uriVariable === "MONGO_PROD_URI",
      "expected MONGO_PROD_URI to be selected"
    );
  });

  run("Unsupported NODE_ENV is rejected", () => {
    assertThrows(
      () => resolveMongoConfig({ environment: "staging", env: {} }),
      "NODE_ENV must be one of development, test, or production"
    );
  });

  run("Sanitized connection errors omit credentials and URI", () => {
    const raw = new Error(
      "connect failed for mongodb+srv://user:super-secret@cluster.example.net/db"
    );
    raw.name = "MongooseServerSelectionError";
    raw.code = "ECONNREFUSED";
    const sanitized = sanitizeMongoConnectionError(raw);
    assert(
      sanitized.message ===
        "MongoDB connection failed (MongooseServerSelectionError, code ECONNREFUSED)",
      `unexpected sanitized message: ${sanitized.message}`
    );
    assert(!sanitized.message.includes("super-secret"), "secret exposed");
    assert(!sanitized.message.includes("cluster.example.net"), "host exposed");
  });
}

function printResults() {
  console.log("\nEnvironment-based MongoDB configuration");
  console.log("| Test case | Result |");
  console.log("| --- | --- |");
  for (const result of results) {
    console.log(`| ${result.name} | ${result.passed ? "PASS" : "FAIL"} |`);
  }

  const passed = results.filter((result) => result.passed).length;
  console.log(`\n${passed}/${results.length} passed`);

  const failures = results.filter((result) => !result.passed);
  if (failures.length) {
    console.log("\nFailure details:");
    for (const failure of failures) {
      console.log(`- ${failure.name}: ${failure.detail}`);
    }
    process.exitCode = 1;
  }
}

try {
  main();
} catch (error) {
  console.error("Test setup/run error:", error.message);
  process.exitCode = 1;
} finally {
  printResults();
}
