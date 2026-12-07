// snippet from app.js for filtering and sorting
const sorted = [...liveCatalog].sort((a, b) => {
    if (sortBy === "discount") return getDiscountPercent(b) - getDiscountPercent(a);
    if (sortBy === "value") return parseFloat(getValueRatio(b)) - parseFloat(getValueRatio(a));
    if (sortBy === "priceAsc") return a.amazonPrice - b.amazonPrice;
    if (sortBy === "sales") return b.monthlySales - a.monthlySales;
    return 0;
  }
