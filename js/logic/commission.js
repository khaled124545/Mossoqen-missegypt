/* ================================================================
   Mossoqen - Miss Egypt
   File: js/logic/commission.js
   الوصف: حساب عمولة المسوق بشرائح حسب الكمية المُسلّمة
   ================================================================ */

const Commission = {

  /**
   * حساب عمولة القطعة الواحدة
   * @param {Object} marketer - بيانات المسوق (يحتوي commissionTiers)
   * @param {Object} variant - الصنف
   * @param {Object} product - المنتج
   * @param {Number} deliveredQty - عدد القطع المُسلّمة فعلياً في هذه الشحنة
   * @param {Number|null} custom - عمولة مخصصة (إن وجدت)
   * @returns {Number} عمولة القطعة الواحدة
   */
  calcPerUnit(marketer, variant, product, deliveredQty = 1, custom = null) {
    // إذا كانت هناك عمولة مخصصة، استخدمها مباشرة
    if (custom !== null && custom !== undefined && custom !== '') {
      return round2(Number(custom));
    }

    // البحث عن شرائح العمولة: أولاً للمسوق، ثم الافتراضية
    const tiers = (marketer && marketer.commissionTiers && marketer.commissionTiers.length > 0)
      ? marketer.commissionTiers
      : (DB.settings && DB.settings.defaultCommissionTiers
        ? DB.settings.defaultCommissionTiers
        : null);

    if (tiers && Array.isArray(tiers) && tiers.length > 0) {
      // ترتيب الشرائح تنازلياً حسب الحد
      const sorted = [...tiers].sort((a, b) => (b.threshold || 0) - (a.threshold || 0));

      // إيجاد أعلى شريحة تنطبق على الكمية المُسلّمة
      for (const tier of sorted) {
        if (deliveredQty >= (tier.threshold || 0)) {
          return round2(tier.rate);
        }
      }

      // إذا لم تنطبق أي شريحة، استخدم أقل شريحة
      return round2(sorted[sorted.length - 1].rate);
    }

    // الافتراضي: هامش الربح (سعر البيع - سعر الجملة)
    const retailPrice = (product.basePrice || 0) + (variant.priceModifier || 0);
    const wholesalePrice = (product.wholesalePrice || 0) + (variant.priceModifier || 0);
    return round2(retailPrice - wholesalePrice);
  },

  /**
   * حساب إجمالي العمولة لشحنة تسليم
   * @param {Number} perUnit - عمولة القطعة
   * @param {Number} qty - عدد القطع المُسلّمة
   * @returns {Number} إجمالي العمولة
   */
  forDelivery(perUnit, qty) {
    return round2(perUnit * qty);
  },

  /**
   * حساب تاريخ انتهاء فترة الحجز
   * @param {String} deliveryDate - تاريخ التسليم
   * @param {Number} days - عدد أيام الحجز
   * @returns {String} تاريخ الانتهاء بصيغة ISO
   */
  holdingUntil(deliveryDate, days) {
    const d = new Date(deliveryDate);
    d.setDate(d.getDate() + Number(days || 0));
    return d.toISOString();
  },

  /**
   * التحقق مما إذا كانت العمولة قابلة للسحب
   * @param {Object} commission - سجل العمولة
   * @returns {Boolean}
   */
  isWithdrawable(commission) {
    if (commission.status !== 'realized') return false;
    if (!commission.holdingUntil) return true;
    return new Date() >= new Date(commission.holdingUntil);
  },
};
