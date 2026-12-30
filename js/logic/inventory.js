/* ================================================================
   Mossoqen - Miss Egypt
   File: js/logic/inventory.js
   الوصف: إدارة المخزون + الحجوزات المؤقتة للسلة + الخصم المؤقت/النهائي
   ================================================================ */

const Inventory = {

  // ─── حساب الكمية المتاحة فعلياً ───
  available(variant) {
    if (!variant) return 0;
    const cartReserved = this.getActiveCartReserved(variant.id);
    return Math.max(0,
      (variant.stockQuantity || 0)
      - (variant.reservedQuantity || 0)
      - (variant.tempDeduction || 0)
      - cartReserved
    );
  },

  // ─── حجز السلة المؤقت (5 دقائق) ───
  getActiveCartReserved(variantId) {
    if (!DB.cartReservations) DB.cartReservations = [];
    const currentTime = now();
    // تنظيف الحجوزات المنتهية
    DB.cartReservations = DB.cartReservations.filter(r => r.expiresAt > currentTime);
    return DB.cartReservations
      .filter(r => r.variantId === variantId)
      .reduce((sum, r) => sum + r.qty, 0);
  },

  reserveCart(marketerId, variantId, qty) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');

    const avail = this.available(v);
    if (avail < qty) {
      throw new Error(`الكمية المتاحة ${avail} فقط (المطلوب ${qty})`);
    }

    if (!DB.cartReservations) DB.cartReservations = [];

    // التحقق من عدم وجود حجز سابق لنفس المسوق ونفس الصنف
    const existing = DB.cartReservations.find(
      r => r.marketerId === marketerId && r.variantId === variantId
    );

    if (existing) {
      existing.qty += qty;
      // تجديد وقت الانتهاء
      const exp = new Date(now());
      exp.setMinutes(exp.getMinutes() + 5);
      existing.expiresAt = exp.toISOString();
    } else {
      const exp = new Date(now());
      exp.setMinutes(exp.getMinutes() + 5);
      DB.cartReservations.push({
        id: uuid(),
        marketerId,
        variantId,
        qty,
        expiresAt: exp.toISOString(),
      });
    }
  },

  releaseCart(marketerId, variantId, qty) {
    if (!DB.cartReservations) return;
    const idx = DB.cartReservations.findIndex(
      r => r.marketerId === marketerId && r.variantId === variantId
    );
    if (idx === -1) return;

    const res = DB.cartReservations[idx];
    if (res.qty <= qty) {
      DB.cartReservations.splice(idx, 1);
      const remainder = qty - res.qty;
      if (remainder > 0) this.releaseCart(marketerId, variantId, remainder);
    } else {
      res.qty -= qty;
    }
  },

  releaseAllCartForMarketer(marketerId) {
    if (!DB.cartReservations) return;
    DB.cartReservations = DB.cartReservations.filter(r => r.marketerId !== marketerId);
  },

  // ─── الخصم المؤقت (عند إرسال الطلب) ───
  tempDeduct(variantId, qty) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');
    if (!v.tempDeduction) v.tempDeduction = 0;
    v.tempDeduction += qty;
    this.checkAlert(v);
  },

  // ─── إلغاء الخصم المؤقت (عند إلغاء الطلب قبل التأكيد) ───
  releaseTempDeduction(variantId, qty) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) return;
    if (!v.tempDeduction) v.tempDeduction = 0;
    v.tempDeduction = Math.max(0, v.tempDeduction - qty);
    this.checkAlert(v);
  },

  // ─── الخصم النهائي (عند تأكيد الأدمن) ───
  finalizeDeduction(variantId, qty) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');
    if (!v.tempDeduction) v.tempDeduction = 0;
    v.tempDeduction = Math.max(0, v.tempDeduction - qty);
    v.stockQuantity = Math.max(0, (v.stockQuantity || 0) - qty);
    v.reservedQuantity = (v.reservedQuantity || 0) + qty;
    this.checkAlert(v);
  },

  // ─── التسليم (خصم من المحجوز) ───
  deliver(variantId, qty) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');
    if ((v.reservedQuantity || 0) < qty) {
      throw new Error(`المحجوز ${v.reservedQuantity || 0} فقط، لا يمكن تسليم ${qty}`);
    }
    v.reservedQuantity -= qty;
    this.checkAlert(v);
  },

  // ─── الإرجاع ───
  restore(variantId, qty, restoreStock) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');
    if (restoreStock) {
      v.stockQuantity = (v.stockQuantity || 0) + qty;
    } else {
      v.damagedQuantity = (v.damagedQuantity || 0) + qty;
    }
    this.checkAlert(v);
  },

  // ─── الإفراج عن المحجوز (إلغاء طلب مؤكد) ───
  release(variantId, qty) {
    const v = DB.variants.find(x => x.id === variantId);
    if (!v) throw new Error('الصنف غير موجود');
    if ((v.reservedQuantity || 0) < qty) {
      throw new Error('المحجوز غير كافٍ للإفراج');
    }
    v.reservedQuantity -= qty;
    this.checkAlert(v);
  },

  // ─── تنبيهات المخزون ───
  checkAlert(v) {
    const avail = this.available(v);
    if (!DB.stockAlerts) DB.stockAlerts = [];
    const active = DB.stockAlerts.find(a => a.variantId === v.id && a.isActive);

    if (avail <= 0) {
      if (!active || active.alertType !== 'out_of_stock') {
        if (active) active.isActive = false;
        DB.stockAlerts.push({
          id: uuid(),
          variantId: v.id,
          stockQuantity: 0,
          alertType: 'out_of_stock',
          isActive: true,
          sentAt: now(),
          acknowledgedAt: null,
          acknowledgedBy: null,
        });
      }
    } else if (avail < (v.lowStockAlert || 5)) {
      if (!active || active.alertType !== 'low_stock') {
        if (active) active.isActive = false;
        DB.stockAlerts.push({
          id: uuid(),
          variantId: v.id,
          stockQuantity: avail,
          alertType: 'low_stock',
          isActive: true,
          sentAt: now(),
          acknowledgedAt: null,
          acknowledgedBy: null,
        });
      }
    } else if (active) {
      active.isActive = false;
    }
  },
};
