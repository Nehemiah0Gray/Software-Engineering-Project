// ACCOUNT & SESSION LOGIC

function updateAuthUI() {
  if (currentUser) {
    loggedOutNav.classList.add("hidden");
    loggedInNav.classList.remove("hidden");
    navUsername.textContent = currentUser.username;
    savedCount.textContent = (currentUser.savedDeals || []).length;
    toggleSavedViewBtn.innerHTML = showingSavedOnly
      ? `&larr; Back to Live Deals`
      : `&#9733; Saved (<span id="savedCount">${(currentUser.savedDeals || []).length}</span>)`;
  } else {
    loggedInNav.classList.add("hidden");
    loggedOutNav.classList.remove("hidden");
    showingSavedOnly = false;
  }
}

function openAuthModal(mode = "login") {
  authMode = mode;
  authErrorMsg.classList.add("hidden");
  authForm.reset();

  if (mode === "register") {
    authModalTitle.textContent = "Create an Account";
    authModalSub.textContent = "Sign up to bookmark deals and build your hardware watchlist.";
    usernameFieldGroup.classList.remove("hidden");
    authUsername.required = true;
    authSubmitBtn.textContent = "Create Account";
    authSwitchPrompt.textContent = "Already have an account?";
    switchAuthModeBtn.textContent = "Log in";
  } else {
    authModalTitle.textContent = "Log In";
    authModalSub.textContent = "Access your saved deals across sessions.";
    usernameFieldGroup.classList.add("hidden");
    authUsername.required = false;
    authSubmitBtn.textContent = "Log In";
    authSwitchPrompt.textContent = "Don't have an account?";
    switchAuthModeBtn.textContent = "Create one";
  }

  authModal.classList.remove("hidden");
}

async function restoreSession() {
  if (!authToken) {
    updateAuthUI();
    return;
  }
  try {
    const res = await fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    if (!res.ok) throw new Error("Session expired");
    const data = await res.json();
    currentUser = data.user;
  } catch {
    authToken = null;
    currentUser = null;
    localStorage.removeItem("techdeals_token");
  }
  updateAuthUI();
}

async function toggleSaveDeal(deal) {
  if (!currentUser || !authToken) {
    openAuthModal("login");
    return;
  }

  try {
    const res = await fetch("/api/account/saved-deals", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ deal })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not update saved deals");

    currentUser.savedDeals = data.savedDeals;
    updateAuthUI();
    renderDeals();
  } catch (err) {
    alert(err.message);
  }
}

document.getElementById("openLoginBtn").addEventListener("click", () => openAuthModal("login"));
document.getElementById("openRegisterBtn").addEventListener("click", () => openAuthModal("register"));
document.getElementById("closeAuthModalBtn").addEventListener("click", () => authModal.classList.add("hidden"));
authModal.addEventListener("click", (e) => {
  if (e.target === authModal) authModal.classList.add("hidden");
});

switchAuthModeBtn.addEventListener("click", () => {
  openAuthModal(authMode === "login" ? "register" : "login");
});

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authErrorMsg.classList.add("hidden");

  const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
  const payload = {
    email: authEmail.value.trim(),
    password: authPassword.value
  };
  if (authMode === "register") {
    payload.username = authUsername.value.trim();
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Authentication failed");
    }

    authToken = data.token;
    currentUser = data.user;
    localStorage.setItem("techdeals_token", authToken);

    authModal.classList.add("hidden");
    updateAuthUI();
    renderDeals();
  } catch (err) {
    authErrorMsg.textContent = err.message;
    authErrorMsg.classList.remove("hidden");
  }
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  if (authToken) {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${authToken}` }
    }).catch(() => {});
  }
  authToken = null;
  currentUser = null;
  localStorage.removeItem("techdeals_token");
  updateAuthUI();
  renderDeals();
});

toggleSavedViewBtn.addEventListener("click", () => {
  showingSavedOnly = !showingSavedOnly;
  updateAuthUI();
  renderDeals();
});
