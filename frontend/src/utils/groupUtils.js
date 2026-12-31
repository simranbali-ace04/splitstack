export function getEntityId(entity) {
  if (!entity) return "";
  if (typeof entity === "string") return entity;
  if (typeof entity === "object") {
    if (entity._id !== undefined && entity._id !== null) return String(entity._id);
    if (entity.id !== undefined && entity.id !== null) return String(entity.id);
  }
  return "";
}

export function normalizeUser(user, fallbackId = "") {
  const id = getEntityId(user) || String(fallbackId || "");

  if (user && typeof user === "object" && !Array.isArray(user)) {
    return {
      _id: id,
      name: typeof user.name === "string" ? user.name.trim() : "",
      email: typeof user.email === "string" ? user.email.trim() : "",
    };
  }

  return { _id: id, name: "", email: "" };
}

export function buildUserDirectory(group, balances) {
  const directory = new Map();

  function addUser(rawUser) {
    const id = getEntityId(rawUser);
    if (!id) return;

    const normalized = normalizeUser(rawUser, id);
    const existing = directory.get(id) || { _id: id, name: "", email: "" };

    directory.set(id, {
      _id: id,
      name: existing.name || normalized.name,
      email: existing.email || normalized.email,
    });
  }

  for (const member of Array.isArray(group?.members) ? group.members : []) {
    const rawUser =
      member && typeof member === "object" && "user" in member
        ? member.user
        : member;
    addUser(rawUser);
  }

  for (const balance of Array.isArray(balances?.balances)
    ? balances.balances
    : []) {
    addUser(balance?.user);
  }

  return directory;
}

export function resolveDirectoryUser(directory, rawUser) {
  const id = getEntityId(rawUser);
  const normalized = normalizeUser(rawUser, id);
  const known = id ? directory?.get(id) : null;
  const name = known?.name || normalized.name || "";
  const email = known?.email || normalized.email || "";
  const resolvedId = id || normalized._id || "";

  return {
    _id: resolvedId,
    name,
    email,
    isMissing: !name && !email,
  };
}

export function getGroupMembers(group, balances) {
  const directory = buildUserDirectory(group, balances);
  const rawMembers = Array.isArray(group?.members) ? group.members : [];

  return rawMembers.map((member, index) => {
    const rawUser =
      member && typeof member === "object" && "user" in member
        ? member.user
        : member;
    const user = resolveDirectoryUser(directory, rawUser);

    return {
      key: `${user._id || "member"}-${index}`,
      ...user,
      role: member?.role === "admin" ? "admin" : "member",
    };
  });
}

export function getUserDisplayName(user) {
  return user?.name || "Unknown user";
}

export function getUserMeta(user) {
  if (user?.email) return user.email;
  if (user?._id) return `User ID: ${user._id}`;
  return "User record unavailable";
}
