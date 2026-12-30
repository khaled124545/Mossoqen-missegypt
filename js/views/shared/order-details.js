function openOrderDetailsModal(orderId, viewerRole) {
  const order = DB.orders.find(o => o.id === orderId);
  if (!order) return;
  const items = DB.orderItems.filter(oi => oi.orderId === orderId);
  const customer = DB.marketerCustomers.find(c => c.id === order.customerId);
  const marketer = DB.users.find(u => u.id === order.marketerId);

  openModal(`📦 الطلب #${order.id.slice(0, 8)}`, body => {
    const info = el('div', { style: { background: '#F8F9FB', padding: '10px', borderRadius: '6px', marginBottom: '12px', fontSize: '12px' } });
    info.appendChild(el('div', null, `💼 المسوق: ${marketer?.name || '—'}`));
    info.appendChild(el('div', null, `👤 العميل: ${customer?.fullName || '—'} - ${customer?.phone || ''}`));
    info.appendChild(el('div', null, `الحالة: `, badge(order.status)));
    info.appendChild(el('div', null, `💳 الدفع: `, badge(order.paymentStatus), ` (${order.paymentSchedule === 'upfront' ? 'مقدم' : 'عند التسليم'})`));
    info.appendChild(el('div', { style: { marginTop: '6px', paddingTop: '6px', borderTop: '1px solid var(--border)' } },
      `الإجمالي: ${fmt(order.totalAmount)} ج.م | مدفوع: ${fmt(order.paidAmount)} ج.م`));
    body.appendChild(info);

    body.appendChild(el('h4', { style: { fontSize: '13px', marginBottom: '8px', color: 'var(--navy)' } }, '📋 الأصناف'));
    items.forEach(oi => {
      const variant = DB.variants.find(v => v.id === oi.variantId);
      const product = DB.products.find(p => p.id === variant.productId);
      const itemBox = el('div', { style: { border: '1px solid var(--border)', borderRadius: '6px', padding: '10px', marginBottom: '8px', fontSize: '12px' } });
      itemBox.appendChild(el('div', { style: { fontWeight: 'bold', color: 'var(--navy)' } }, `${product.name} - ${variant.variantName}`));
      itemBox.appendChild(el('div', { class: 'text-muted' }, `سعر: ${fmt(oi.unitPrice)} | عمولة/قطعة: ${fmt(oi.commissionPerUnit)}`));
      itemBox.appendChild(el('div', null, `مطلوب: ${oi.quantity} | مسلَّم: ${oi.deliveredQuantity} | مُرتجَع: ${oi.returnedQuantity} | ملغي: ${oi.cancelledQuantity}`));
      const pct = oi.quantity ? Math.round(oi.deliveredQuantity / oi.quantity * 100) : 0;
      const bar = el('div', { class: 'progress' });
      bar.appendChild(el('div', { class: `progress-bar ${pct === 100 ? '' : 'warning'}`, style: { width: `${pct}%` } }));
      itemBox.appendChild(bar);

      // Marketer: Request return button if eligible
      if (viewerRole === 'marketer') {
        const canReturn = oi.deliveredQuantity - oi.returnedQuantity > 0;
        if (canReturn) {
          itemBox.appendChild(el('button', {
            class: 'btn btn-warning btn-sm', style: { marginTop: '6px' },
            onclick: () => { closeModal(); openReturnRequestModal(oi.id); }
          }, '↩️ طلب إرجاع'));
        }
        // Show pending return status
        const pendingRet = DB.returns.find(r => r.orderItemId === oi.id && r.status === 'requested');
        if (pendingRet) {
          itemBox.appendChild(el('div', { class: 'text-warning', style: { fontSize: '11px', marginTop: '4px' } },
            `⏳ طلب إرجاع ${pendingRet.quantity} قيد المراجعة`));
        }
      }
      body.appendChild(itemBox);
    });

    // Deliveries history
    const delivs = DB.deliveries.filter(d => items.some(i => i.id === d.orderItemId));
    if (delivs.length) {
      body.appendChild(el('h4', { style: { fontSize: '13px', marginTop: '12px', marginBottom: '8px', color: 'var(--navy)' } }, '🚚 سجل التسليمات'));
      delivs.forEach(d => {
        const oi = DB.orderItems.find(x => x.id === d.orderItemId);
        const v = DB.variants.find(x => x.id === oi.variantId);
        const p = DB.products.find(x => x.id === v.productId);
        body.appendChild(el('div', { style: { fontSize: '11px', padding: '6px', borderRight: '3px solid var(--green)', marginBottom: '4px', background: '#F8F9FB' } },
          `${new Date(d.deliveredAt).toLocaleString('ar-EG')} — ${p.name} × ${d.quantity} = ${fmt(d.totalAmount)} (شحن: ${fmt(d.shippingCost)})`));
      });
    }

    // Payments
    const pays = DB.payments.filter(p => p.orderId === orderId);
    if (pays.length) {
      body.appendChild(el('h4', { style: { fontSize: '13px', marginTop: '12px', marginBottom: '8px', color: 'var(--navy)' } }, '💳 المدفوعات'));
      pays.forEach(p => {
        body.appendChild(el('div', { style: { fontSize: '11px', padding: '6px', borderRight: `3px solid ${p.status === 'paid' ? 'var(--green)' : 'var(--amber)'}`, marginBottom: '4px', background: '#F8F9FB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
          el('span', null, `${fmt(p.amount)} ج.م — ${p.status === 'paid' ? '✅ مدفوع' : '⏳ غير مدفوع'}`),
          viewerRole === 'admin' && p.status === 'unpaid' ? el('button', {
            class: 'btn btn-success btn-sm',
            onclick: () => {
              try {
                confirmPayment({ paymentId: p.id });
                saveDB(); closeModal();
                toast('تم تأكيد الدفع', 'success');
                openOrderDetailsModal(orderId, viewerRole);
              } catch (e) { toast(e.message, 'error'); }
            }
          }, 'تأكيد الدفع') : null));
      });
    }
  }, footer => {
    footer.appendChild(el('button', { class: 'btn btn-secondary', onclick: closeModal }, 'إغلاق'));

    if (viewerRole === 'admin') {
      if (order.status === 'pending') {
        footer.appendChild(el('button', {
          class: 'btn btn-danger',
          onclick: () => {
            if (!confirm('إلغاء الطلب؟')) return;
            try { cancelOrder(orderId, 'إلغاء إداري'); saveDB(); closeModal(); renderApp(); toast('تم إلغاء الطلب', 'success'); }
            catch (e) { toast(e.message, 'error'); }
          }
        }, '❌ إلغاء'));
        footer.appendChild(el('button', {
          class: 'btn btn-gold',
          onclick: () => {
            try { confirmOrder(orderId); saveDB(); closeModal(); renderApp(); toast('تم تأكيد الطلب وحجز المخزون', 'success'); }
            catch (e) { toast(e.message, 'error'); }
          }
        }, '✅ تأكيد'));
      }
      if (['confirmed', 'partially_delivered'].includes(order.status)) {
        footer.appendChild(el('button', {
          class: 'btn btn-success',
          onclick: () => openDeliverModal(orderId)
        }, '🚚 تسليم'));
      }
    }
  });
}
