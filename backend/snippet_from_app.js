// Snippet including the functioning for the searching function in app.js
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
