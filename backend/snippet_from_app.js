
 // Calculates the percentage discount between list price and live Amazon price.
 
function getDiscountPercent(item) {
  if (!item.listPrice || item.listPrice <= item.amazonPrice) return 0;
  return Math.round(((item.listPrice - item.amazonPrice) / item.listPrice) * 100);
}

// this is also called for the current vs strikethrough list display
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
