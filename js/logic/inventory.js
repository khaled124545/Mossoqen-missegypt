/* ================================================================
   PART 2: BUSINESS LOGIC
   ================================================================ */

// ---------- Inventory (Section 3.1) ----------
const Inventory = {
  available(v) { return v.stockQuantity - v.reservedQuantity; },
  isOut(v) { return this.available(v) <= 0; },

  reserve(variantId, qty) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');
    const avail = this.available(v);
    if (avail < qty) throw new Error(`الكمية المتاحة ${avail} فقط (مطلوب ${qty})`);
    v.reservedQuantity += qty;
    this.checkAlert(v);
  },

  deliver(variantId, qty) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');
    if (v.reservedQuantity < qty) throw new Error(`محجوز ${v.reservedQuantity} فقط`);
    if (v.stockQuantity < qty) throw new Error('مخزون غير كافٍ');
    v.stockQuantity -= qty;
    v.reservedQuantity -= qty;
    this.checkAlert(v);
  },

  restore(variantId, qty, restoreStock) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');
    if (restoreStock) v.stockQuantity += qty;
    else v.damagedQuantity += qty;
    this.checkAlert(v);
  },

  release(variantId, qty) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');
    if (v.reservedQuantity < qty) throw new Error('محجوز غير كافٍ للإفراج');
    v.reservedQuantity -= qty;
    this.checkAlert(v);
  },

  checkAlert(v) {
    const avail = this.available(v);
    const active = DB.stockAlerts.find(a => a.variantId === v.id && a.isActive);
    if (avail < v.lowStockAlert && avail > 0) {
      if (!active) DB.stockAlerts.push({
        id: uuid(), variantId: v.id, stockQuantity: avail,
        alertType: 'low_stock', isActive: true, sentAt: now(),
        acknowledgedAt: null, acknowledgedBy: null,
      });
    } else if (avail <= 0) {
      if (!active || active.alertType !== 'out_of_stock') {
        if (active) active.isActive = false;
        DB.stockAlerts.push({
          id: uuid(), variantId: v.id, stockQuantity: 0,
          alertType: 'out_of_stock', isActive: true, sentAt: now(),
          acknowledgedAt: null, acknowledgedBy: null,
        });
      }
    } else if (avail >= v.lowStockAlert && active) {
      active.isActive = false;
    }
  },
};
function acknowledgeAlert(alertId) {
  const a = DB.stockAlerts.find(x => x.id === alertId);
  if (!a || !a.isActive) throw new Error('التنبيه غير نشط');
  a.acknowledgedAt = now();
  a.acknowledgedBy = STATE.userId;
  audit('AcknowledgeAlert', 'stock_alert', alertId);
}
