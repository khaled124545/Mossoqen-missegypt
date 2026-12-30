/* ================================================================
   PART 1: DATA LAYER
   ================================================================ */
const DB_KEY = 'shop_admin_marketer_v2';
let DB = null;
const STATE = { userId: null, view: 'catalog', cart: [], modal: null, editing: null };


/* ================================================================
   ترقية قاعدة البيانات - إضافة حقول الحجز والعمولات الجديدة
   هذا الكود آمن تماماً: يضيف فقط الحقول الناقصة دون المساس بالبيانات الحالية
   ================================================================ */
(function upgradeDB() {

  // 1. مصفوفات جديدة مطلوبة للنظام الجديد
  if (!Array.isArray(DB.cartReservations)) DB.cartReservations = [];
  if (!Array.isArray(DB.orderStatusHistory)) DB.orderStatusHistory = [];
  if (!Array.isArray(DB.deliveries)) DB.deliveries = [];
  if (!Array.isArray(DB.commissions)) DB.commissions = [];
  if (!Array.isArray(DB.returns)) DB.returns = [];
  if (!Array.isArray(DB.stockAlerts)) DB.stockAlerts = [];

  // 2. التأكد من وجود كائن الإعدادات
  if (!DB.settings) DB.settings = {};

  // 3. شرائح العمولة الافتراضية (50 ج للقطعة، و65 ج من 3 قطع)
  if (!DB.settings.defaultCommissionTiers) {
    DB.settings.defaultCommissionTiers = [
      { threshold: 0, rate: 50 },   // 50 جنيهاً لكل قطعة
      { threshold: 3, rate: 65 },   // 65 جنيهاً لكل قطعة عند تسليم 3 قطع أو أكثر
    ];
  }

  // 4. إعدادات أخرى
  if (typeof DB.settings.holdingPeriodDays === 'undefined') {
    DB.settings.holdingPeriodDays = 0;        // أيام حجز العمولة قبل السحب (0 = فوري)
  }
  if (typeof DB.settings.fixedShippingRate === 'undefined') {
    DB.settings.fixedShippingRate = 30;       // تكلفة الشحن الثابتة
  }
  if (typeof DB.settings.vatPercent === 'undefined') {
    DB.settings.vatPercent = 14;              // نسبة الضريبة
  }
  if (typeof DB.settings.cartReservationMinutes === 'undefined') {
    DB.settings.cartReservationMinutes = 5;   // مدة حجز السلة بالدقائق
  }

  // 5. ترقية المستخدمين (المسوقين) لإضافة حقول العمولة الجديدة
  if (Array.isArray(DB.users)) {
    DB.users.forEach(user => {
      if (user.role === 'marketer') {
        // إضافة شرائح عمولة لكل مسوق إذا لم تكن موجودة
        if (!Array.isArray(user.commissionTiers)) {
          user.commissionTiers = DB.settings.defaultCommissionTiers;
        }
        // إضافة فترة حجز العمولة للمسوق إذا لم تكن موجودة
        if (typeof user.holdingPeriodDays === 'undefined') {
          user.holdingPeriodDays = DB.settings.holdingPeriodDays;
        }
      }
    });
  }

  // 6. ترقية الأصناف لإضافة حقل الخصم المؤقت
  if (Array.isArray(DB.variants)) {
    DB.variants.forEach(v => {
      if (typeof v.tempDeduction === 'undefined') v.tempDeduction = 0;
      if (typeof v.reservedQuantity === 'undefined') v.reservedQuantity = 0;
      if (typeof v.damagedQuantity === 'undefined') v.damagedQuantity = 0;
      if (typeof v.lowStockAlert === 'undefined') v.lowStockAlert = 5;
    });
  }

  // 7. حفظ التغييرات (إذا كانت دالة الحفظ موجودة)
  if (typeof saveDB === 'function') {
    saveDB();
  }

  console.log('✅ تم ترقية قاعدة البيانات بنجاح');
})();


function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) { DB = JSON.parse(raw); return; }
  } catch (e) {}
  DB = createSeedDB();
  saveDB();
}
function saveDB() { localStorage.setItem(DB_KEY, JSON.stringify(DB)); }
function resetDB() {
  localStorage.removeItem(DB_KEY);
  DB = createSeedDB();
  saveDB();
  STATE.userId = null;
  STATE.cart = [];
  renderApp();
  toast('تم إعادة تعيين البيانات', 'success');
}

function createSeedDB() {
  const adminId = uuid(), marketerId = uuid();
  const cust1 = uuid(), cust2 = uuid();
  const cat1 = uuid(), cat2 = uuid();
  const p1 = uuid(), p2 = uuid(), p3 = uuid();
  const v1 = uuid(), v2 = uuid(), v3 = uuid(), v4 = uuid(), v5 = uuid();

  return {
    settings: { vatPercent: 15, holdingPeriodDays: 0, fixedShippingRate: 30, shopName: 'متجر الذهب' },
    users: [
      { id: adminId, email: 'admin@shop.com', password: '123456', name: 'المدير', role: 'admin', holdingPeriodDays: 0 },
      { id: marketerId, email: 'marketer@shop.com', password: '123456', name: 'أحمد المسوق', role: 'marketer', holdingPeriodDays: 0 },
    ],
    marketerCustomers: [
      { id: cust1, marketerId, fullName: 'سارة محمد', phone: '01012345678', whatsapp: '01012345678', createdAt: now() },
      { id: cust2, marketerId, fullName: 'محمد علي', phone: '01187654321', whatsapp: '', createdAt: now() },
    ],
    addresses: [
      { id: uuid(), customerId: cust1, address: 'القاهرة - مدينة نصر - شارع 10', city: 'القاهرة', isDefault: true, deliveryNotes: '' },
      { id: uuid(), customerId: cust2, address: 'الجيزة - الدقي - شارع التحرير', city: 'الجيزة', isDefault: true, deliveryNotes: '' },
    ],
    categories: [
      { id: cat1, name: 'ملابس', parentId: null, status: 'active' },
      { id: cat2, name: 'إكسسوارات', parentId: null, status: 'active' },
    ],
    products: [
      { id: p1, name: 'قميص قطني', description: 'قميص رجالي قطني عالي الجودة', basePrice: 250, wholesalePrice: 180, categoryId: cat1, status: 'active' },
      { id: p2, name: 'بنطلون جينز', description: 'بنطلون جينز أزرق', basePrice: 400, wholesalePrice: 300, categoryId: cat1, status: 'active' },
      { id: p3, name: 'ساعة يد كلاسيكية', description: 'ساعة يد كلاسيكية', basePrice: 1500, wholesalePrice: 1100, categoryId: cat2, status: 'active' },
    ],
    variants: [
      { id: v1, productId: p1, sku: 'SHIRT-WHT-M', variantName: 'أبيض - M', priceModifier: 0, stockQuantity: 25, reservedQuantity: 0, damagedQuantity: 0, lowStockAlert: 5 },
      { id: v2, productId: p1, sku: 'SHIRT-BLK-L', variantName: 'أسود - L', priceModifier: 10, stockQuantity: 15, reservedQuantity: 0, damagedQuantity: 0, lowStockAlert: 5 },
      { id: v3, productId: p2, sku: 'JEANS-32', variantName: 'أزرق - 32', priceModifier: 0, stockQuantity: 20, reservedQuantity: 0, damagedQuantity: 0, lowStockAlert: 5 },
      { id: v4, productId: p2, sku: 'JEANS-34', variantName: 'أزرق - 34', priceModifier: 20, stockQuantity: 8, reservedQuantity: 0, damagedQuantity: 0, lowStockAlert: 5 },
      { id: v5, productId: p3, sku: 'WATCH-GLD', variantName: 'ذهبي', priceModifier: 0, stockQuantity: 12, reservedQuantity: 0, damagedQuantity: 0, lowStockAlert: 3 },
    ],
    orders: [], orderItems: [], deliveries: [], returns: [],
    commissions: [], payments: [], payoutRequests: [],
    ledger: [], auditLogs: [], orderStatusHistory: [], stockAlerts: [],
  };
}


