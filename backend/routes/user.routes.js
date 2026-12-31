const express = require("express");
const router = express.Router();
const { handleSearchUsers } = require("../controllers/user.controller");

router.get("/search", handleSearchUsers);

module.exports = router;
