
// Simple JSON file store for user accounts and saved deals
const USERS_FILE = path.join(__dirname, "users.json");
const activeSessions = new Map(); // token -> userId

// AUTH & ACCOUNT ROUTES

// POST /api/auth/register
app.post("/api/auth/register", (req, res) => {
  const { username, email, password } = req.body || {};

  if (!username || !email || !password) {
    return res.status(400).json({ error: "Username, email, and password are required." });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters long." });
  }

  const users = readUsers();
  const normalizedEmail = email.trim().toLowerCase();

  if (users.some((u) => u.email === normalizedEmail)) {
    return res.status(409).json({ error: "An account with that email already exists." });
  }

  const newUser = {
    id: crypto.randomUUID(),
    username: username.trim(),
    email: normalizedEmail,
    passwordHash: hashPassword(password),
    savedDeals: [],
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  writeUsers(users);

  const token = crypto.randomBytes(32).toString("hex");
  activeSessions.set(token, newUser.id);

  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

// POST /api/auth/login
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const users = readUsers();
  const user = users.find((u) => u.email === email.trim().toLowerCase());

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const token = crypto.randomBytes(32).toString("hex");
  activeSessions.set(token, user.id);

  res.json({ token, user: sanitizeUser(user) });
});

// POST /api/auth/logout
app.post("/api/auth/logout", (req, res) => {
  if (req.token) {
    activeSessions.delete(req.token);
  }
  res.json({ success: true });
});

// GET /api/auth/me
app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

// POST /api/account/saved-deals (Toggle save/unsave deal for logged-in user)
app.post("/api/account/saved-deals", requireAuth, (req, res) => {
  const { deal } = req.body || {};
  if (!deal || !deal.id) {
    return res.status(400).json({ error: "Valid deal object is required." });
  }

  const users = readUsers();
  const userIndex = users.findIndex((u) => u.id === req.user.id);
  if (userIndex === -1) return res.status(404).json({ error: "User not found." });

  const saved = users[userIndex].savedDeals || [];
  const existingIdx = saved.findIndex((d) => d.id === deal.id);

  if (existingIdx >= 0) {
    saved.splice(existingIdx, 1);
  } else {
    saved.push(deal);
  }

  users[userIndex].savedDeals = saved;
  writeUsers(users);

  res.json({ savedDeals: saved });
});
