// Computes and formats the benchmark efficiency ratio (normalized performance score per dollar).

function getValueRatio(item) {
  return (item.normalizedScore / item.amazonPrice).toFixed(1);
}
