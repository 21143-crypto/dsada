/* =========================================================
   MARKETHUB — checkout.js
   Checkout   : validation rules + order confirmation logic.
   CheckoutUI : renders the order summary and wires the form.
   ========================================================= */

'use strict';

class Checkout {
  static validate(formData) {
    const errors = {};
    if (!formData.firstName.trim()) errors.firstName = 'กรุณากรอกชื่อ';
    if (!formData.lastName.trim()) errors.lastName = 'กรุณากรอกนามสกุล';
    if (!/^0[0-9]{8,9}$/.test(formData.phone.trim())) errors.phone = 'กรุณากรอกเบอร์โทรให้ถูกต้อง';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) errors.email = 'กรุณากรอกอีเมลให้ถูกต้อง';
    if (!formData.address.trim()) errors.address = 'กรุณากรอกที่อยู่';
    if (!formData.province.trim()) errors.province = 'กรุณากรอกจังหวัด';
    if (!/^[0-9]{5}$/.test(formData.zip.trim())) errors.zip = 'รหัสไปรษณีย์ต้องมี 5 หลัก';
    if (!formData.payment) errors.payment = 'กรุณาเลือกวิธีชำระเงิน';
    return errors;
  }

  static placeOrder(formData) {
    const order = {
      id: `MH${Date.now().toString().slice(-8)}`,
      customer: formData,
      items: Cart.getItems(),
      totals: Cart.totals(),
      placedAt: new Date().toISOString()
    };
    Storage.set('markethub_last_order', order);
    return order;
  }
}

class CheckoutUI {
  static init() {
    const form = document.getElementById('checkoutForm');
    if (!form) return;

    if (Cart.getItems().length === 0) {
      document.getElementById('checkoutRoot').innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon">🛒</div>
          <h3>ยังไม่มีสินค้าในตะกร้า</h3>
          <p>เพิ่มสินค้าลงตะกร้าก่อนดำเนินการชำระเงิน</p>
          <a class="btn btn-primary" href="products.html">เลือกซื้อสินค้า</a>
        </div>`;
      return;
    }

    this.renderSummary();
    this.bindPaymentOptions();
    this.bindSubmit(form);
  }

  static renderSummary() {
    const items = Cart.getItems();
    const t = Cart.totals();
    document.getElementById('orderItems').innerHTML = items.map(i => `
      <div class="order-summary__item">
        <span>${i.name} × ${i.qty}</span>
        <b>${Utils.formatCurrency(i.price * i.qty)}</b>
      </div>
    `).join('');
    document.getElementById('coSubtotal').textContent = Utils.formatCurrency(t.subtotal);
    document.getElementById('coVat').textContent = Utils.formatCurrency(t.vat);
    document.getElementById('coShipping').textContent = t.shipping === 0 ? 'ฟรี' : Utils.formatCurrency(t.shipping);
    document.getElementById('coTotal').textContent = Utils.formatCurrency(t.grandTotal);
  }

  static bindPaymentOptions() {
    Utils.qsa('.payment-option').forEach(opt => {
      opt.addEventListener('click', () => {
        Utils.qsa('.payment-option').forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        opt.querySelector('input').checked = true;
      });
    });
  }

  static clearErrors(form) {
    Utils.qsa('.form-group', form).forEach(g => g.classList.remove('invalid'));
  }

  static showErrors(form, errors) {
    Object.entries(errors).forEach(([field, message]) => {
      const group = form.querySelector(`[data-field="${field}"]`);
      if (!group) return;
      group.classList.add('invalid');
      const msg = group.querySelector('.error-msg');
      if (msg) msg.textContent = message;
    });
  }

  static bindSubmit(form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      this.clearErrors(form);

      const selectedPayment = form.querySelector('input[name="payment"]:checked');
      const formData = {
        firstName: form.firstName.value,
        lastName: form.lastName.value,
        phone: form.phone.value,
        email: form.email.value,
        address: form.address.value,
        province: form.province.value,
        zip: form.zip.value,
        payment: selectedPayment ? selectedPayment.value : ''
      };

      const errors = Checkout.validate(formData);
      if (Object.keys(errors).length > 0) {
        this.showErrors(form, errors);
        ToastUI.show('กรุณาตรวจสอบข้อมูลในแบบฟอร์ม', 'error');
        return;
      }

      const order = Checkout.placeOrder(formData);
      this.showSuccessModal(order);
    });
  }

  static showSuccessModal(order) {
    const overlay = document.getElementById('successModal');
    document.getElementById('orderIdText').textContent = order.id;
    overlay.classList.add('show');

    document.getElementById('modalHomeBtn').addEventListener('click', () => {
      Cart.clear();
      window.location.href = 'index.html';
    }, { once: true });
  }
}

document.addEventListener('DOMContentLoaded', () => CheckoutUI.init());
