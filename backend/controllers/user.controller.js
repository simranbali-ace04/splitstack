const User = require("../models/user.model");

const SEARCH_RESULT_LIMIT = 10;
const MAX_QUERY_LENGTH = 100;
const MIN_QUERY_LENGTH = 2;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function handleSearchUsers(req, res) {
  const { q } = req.query;

  if (q === undefined) {
    return res.status(200).json({ users: [] });
  }

  if (typeof q !== "string") {
    return res.status(400).json({ message: "Invalid search query" });
  }

  const query = q.trim();

  if (query.length > MAX_QUERY_LENGTH) {
    return res.status(400).json({ message: "Search query is too long" });
  }

  if (query.length < MIN_QUERY_LENGTH) {
    return res.status(200).json({ users: [] });
  }

  try {
    const pattern = new RegExp(escapeRegex(query), "i");
    const users = await User.find({
      _id: { $ne: req.user.id },
      $or: [{ name: pattern }, { email: pattern }],
    })
      .select("_id name")
      .sort({ name: 1, _id: 1 })
      .limit(SEARCH_RESULT_LIMIT)
      .lean();

    // Only return fields needed by the member picker; never expose email or password.
    return res.status(200).json({
      users: users.map((user) => ({
        _id: user._id.toString(),
        name: user.name,
      })),
    });
  } catch (error) {
    console.error("Error searching users", error);
    return res.status(500).json({ message: "Error searching users" });
  }
}

module.exports = {
  handleSearchUsers,
};
