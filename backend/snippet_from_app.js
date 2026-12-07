
 // Calculates the percentage discount between list price and live Amazon price.
 
function getDiscountPercent(item) {
  if (!item.listPrice || item.listPrice <= item.amazonPrice) return 0;
  return Math.round(((item.listPrice - item.amazonPrice) / item.listPrice) * 100);
}
