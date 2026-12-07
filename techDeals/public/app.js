// Load frontend state variables tracking live product arrays, auth, and active modal selections
let liveCatalog = [];
let activeProduct = null;
let currentUser = null;
let authToken = localStorage.getItem("techdeals_token") || null;
let authMode = "login"; // "login" | "register"
let showingSavedOnly = false;

// Cache core DOM element references
const dealsGrid = document.getElementById("dealsGrid");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const sortFilter = document.getElementById("sortFilter");
const refreshApiBtn = document.getElementById("refreshApiBtn");
const lastSyncTime = document.getElementById("lastSyncTime");

const trendModal = document.getElementById("trendModal");
const closeModalBtn = document.getElementById("closeModalBtn");

// Auth DOM references
const loggedOutNav = document.getElementById("loggedOutNav");
const loggedInNav = document.getElementById("loggedInNav");
const navUsername = document.getElementById("navUsername");
const savedCount = document.getElementById("savedCount");
const toggleSavedViewBtn = document.getElementById("toggleSavedViewBtn");

const authModal = document.getElementById("authModal");
const authForm = document.getElementById("authForm");
const authModalTitle = document.getElementById("authModalTitle");
const authModalSub = document.getElementById("authModalSub");
const usernameFieldGroup = document.getElementById("usernameFieldGroup");
const authUsername = document.getElementById("authUsername");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authErrorMsg = document.getElementById("authErrorMsg");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authSwitchPrompt = document.getElementById("authSwitchPrompt");
const switchAuthModeBtn = document.getElementById("switchAuthModeBtn");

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

// DEALS & RENDERING LOGIC

function getValueRatio(item) {
  return (item.normalizedScore / item.amazonPrice).toFixed(1);
}

function getDiscountPercent(item) {
  if (!item.listPrice || item.listPrice <= item.amazonPrice) return 0;
  return Math.round(((item.listPrice - item.amazonPrice) / item.listPrice) * 100);
}

async function loadLiveDeals(queryText, categoryCode) {
  showingSavedOnly = false;
  updateAuthUI();

  refreshApiBtn.textContent = "↻ Fetching RapidAPI...";
  refreshApiBtn.disabled = true;
  dealsGrid.innerHTML = `<p style="color: var(--accent-blue); grid-column: 1 / -1;">Querying RapidAPI for live Amazon hardware deals...</p>`;

  try {
    const res = await fetch(
      `/api/deals?q=${encodeURIComponent(queryText)}&cat=${encodeURIComponent(categoryCode)}`
    );
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.details || data.error || "RapidAPI request failed");
    }

    liveCatalog = data.deals || [];
    lastSyncTime.textContent = new Date(data.timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    renderDeals();
  } catch (err) {
    dealsGrid.innerHTML = `
      <div style="grid-column: 1 / -1; background: rgba(239, 68, 68, 0.12); border: 1px solid #ef4444; padding: 1.25rem; border-radius: 8px;">
        <strong>RapidAPI Connection Error:</strong> ${err.message}<br/>
        <small style="color: var(--text-secondary);">Verify that your Express server is running and <code>RAPIDAPI_KEY</code> is set in your <code>.env</code> file.</small>
      </div>
    `;
  } finally {
    refreshApiBtn.textContent = "↻ Fetch Live Deals";
    refreshApiBtn.disabled = false;
  }
}

function renderDeals() {
  const sortBy = sortFilter.value;
  const sourceList = showingSavedOnly && currentUser ? currentUser.savedDeals || [] : liveCatalog;

  const sorted = [...sourceList].sort((a, b) => {
    if (sortBy === "discount") return getDiscountPercent(b) - getDiscountPercent(a);
    if (sortBy === "value") return parseFloat(getValueRatio(b)) - parseFloat(getValueRatio(a));
    if (sortBy === "priceAsc") return a.amazonPrice - b.amazonPrice;
    if (sortBy === "sales") return b.monthlySales - a.monthlySales;
    return 0;
  });

  if (sorted.length === 0) {
    dealsGrid.innerHTML = `<p style="color: var(--text-secondary); grid-column: 1 / -1;">${
      showingSavedOnly ? "You haven't saved any deals yet." : "No live deals returned for this search."
    }</p>`;
    return;
  }

  const savedIds = new Set((currentUser?.savedDeals || []).map((d) => d.id));

  dealsGrid.innerHTML = sorted
    .map((item) => {
      const discount = getDiscountPercent(item);
      const valueRatio = getValueRatio(item);
      const isSaved = savedIds.has(item.id);

      return `
        <article class="deal-card">
          <div>
            <div class="card-top">
              <span class="badge-cat">${item.category} &bull; ASIN ${item.asin}</span>
              <div style="display:flex; align-items:center; gap:0.4rem;">
                ${discount > 0 ? `<span class="badge-discount">-${discount}% OFF</span>` : ""}
                <button class="btn-save ${isSaved ? "saved" : ""}" data-save-deal="${item.id}">
                  ${isSaved ? "&#9733; Saved" : "&#9734; Save"}
                </button>
              </div>
            </div>
            <h2 class="deal-title">${item.name}</h2>
            <p class="deal-desc">${item.description}</p>

            <div class="metrics-box">
              <div class="metric-item">
                <span>${item.benchmarkLabel}</span>
                <strong>${item.benchmarkScore.toLocaleString()}</strong>
              </div>
              <div class="metric-item">
                <span>Value Efficiency</span>
                <strong class="text-accent">${valueRatio} pts/$</strong>
              </div>
              <div class="metric-item">
                <span>Est. 30-Day Vol</span>
                <strong>${item.monthlySales.toLocaleString()} units</strong>
              </div>
              <div class="metric-item">
                <span>Retailers Tracked</span>
                <strong>${item.retailers.length} Stores</strong>
              </div>
            </div>
          </div>

          <div>
            <div class="price-row">
              <span class="current-price">$${item.amazonPrice.toFixed(2)}</span>
              ${item.listPrice > item.amazonPrice ? `<span class="list-price">$${item.listPrice.toFixed(2)}</span>` : ""}
            </div>

            <div class="card-actions">
              <button class="btn-secondary" data-open-trend="${item.id}">
                Compare Stores
              </button>
              <a href="${item.amazonUrl}" target="_blank" rel="noopener noreferrer" class="btn-amazon">
                View on Amazon ↗
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  document.querySelectorAll("[data-open-trend]").forEach((btn) => {
    btn.addEventListener("click", () => openTrendModal(btn.getAttribute("data-open-trend")));
  });

  document.querySelectorAll("[data-save-deal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-save-deal");
      const deal = sourceList.find((d) => d.id === id);
      if (deal) toggleSaveDeal(deal);
    });
  });
}

function openTrendModal(productId) {
  const sourceList = showingSavedOnly && currentUser ? currentUser.savedDeals || [] : liveCatalog;
  activeProduct = sourceList.find((p) => p.id === productId);
  if (!activeProduct) return;

  document.getElementById("modalCategoryBadge").textContent = activeProduct.category;
  document.getElementById("modalTitle").textContent = activeProduct.name;
  document.getElementById("modalSubtitle").textContent = `ASIN: ${activeProduct.asin} | ${activeProduct.benchmarkLabel}: ${activeProduct.benchmarkScore.toLocaleString()}`;
  document.getElementById("modalAmazonPrice").textContent = `$${activeProduct.amazonPrice.toFixed(2)}`;
  document.getElementById("modalAmazonLink").href = activeProduct.amazonUrl;

  document.getElementById("retailerTableBody").innerHTML = activeProduct.retailers
    .map(
      (r) => `
      <tr>
        <td><strong>${r.name}</strong></td>
        <td>$${r.price.toFixed(2)}</td>
        <td>${r.stock}</td>
        <td><a href="${r.url}" target="_blank" rel="noopener noreferrer" class="mini-link">Open Link ↗</a></td>
      </tr>
    `
    )
    .join("");

  trendModal.classList.remove("hidden");
}

const CATEGORY_QUERIES = {
  RAM: "DDR5 32GB RAM",
  GPU: "RTX Graphics Card",
  CPU: "AMD Ryzen Processor",
  SSD: "2TB NVMe SSD"
};

categoryFilter.addEventListener("change", () => {
  const cat = categoryFilter.value;
  const q = CATEGORY_QUERIES[cat] || "DDR5 32GB RAM";
  searchInput.value = q;
  loadLiveDeals(q, cat);
});

searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    loadLiveDeals(searchInput.value.trim() || "DDR5 32GB RAM", categoryFilter.value);
  }
});

refreshApiBtn.addEventListener("click", () => {
  loadLiveDeals(searchInput.value.trim() || CATEGORY_QUERIES[categoryFilter.value], categoryFilter.value);
});

sortFilter.addEventListener("change", renderDeals);
closeModalBtn.addEventListener("click", () => trendModal.classList.add("hidden"));
trendModal.addEventListener("click", (e) => {
  if (e.target === trendModal) trendModal.classList.add("hidden");
});

// Initialize session and trigger initial live deal fetch
(async function init() {
  await restoreSession();
  searchInput.value = CATEGORY_QUERIES.RAM;
  loadLiveDeals(CATEGORY_QUERIES.RAM, "RAM");
})();