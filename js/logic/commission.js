// ---------- Commission ----------
const Commission = {
  calcPerUnit(product, variant, custom = null) {
    if (custom !== null && custom !== undefined && custom !== '') return round2(Number(custom));
    return round2((product.basePrice + variant.priceModifier) - (product.wholesalePrice + variant.priceModifier));
  },
  forDelivery(perUnit, qty) { return round2(perUnit * qty); },
  holdingUntil(deliveryDate, days) {
    const d = new Date(deliveryDate);
    d.setDate(d.getDate() + Number(days || 0));
    return d.toISOString();
  },
  isWithdrawable(c) {
    if (c.status !== 'realized') return false;
    if (!c.holdingUntil) return false;
    return new Date() >= new Date(c.holdingUntil);
  },
};
