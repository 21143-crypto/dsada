/* =========================================================
   MARKETHUB — cart.js
   Cart: persisted data model (localStorage).
   CartUI: renders the cart page and wires its interactions.
   Loaded on every page so "Add to cart" works everywhere.
   ========================================================= */

'use strict';

const CART_KEY = 'markethub_cart';
const VAT_RATE = 0.07;
const SHIPPING_FLAT = 50;
const FREE_SHIPPING_THRESHOLD = 1000;

class Cart {
  static getItems() {
    return Storage.get(CART_KEY, []);
  }

  static saveItems(items) {
    Storage.set(CART_KEY, items);
    App.updateCartBadge();
  }

  static add(product, qty = 1) {
    const items = this.getItems();
    const existing = items.find(i => i.id === product.id);
    if (existing) {
      existing.qty += qty;
    } else {
      items.push({
        id: product.id,
        name: product.name,
        price: product.price,
        category: product.category,
        icon: product.icon,
        qty
      });
    }
    this.saveItems(items);
  }

  static updateQty(id, qty) {
    const items = this.getItems();
    const item = items.find(i => i.id === id);
    if (!item) return;
    item.qty = Math.max(1, qty);
    this.saveItems(items);
  }

  static remove(id) {
    const items = this.getItems().filter(i => i.id !== id);
    this.saveItems(items);
  }

  static clear() {
    this.saveItems([]);
  }

  static totals() {
    const items = this.getItems();
    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const vat = Math.round(subtotal * VAT_RATE);
    const shipping = items.length === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FLAT;
    const grandTotal = subtotal + vat + shipping;
    return { subtotal, vat, shipping, grandTotal, count: items.reduce((s, i) => s + i.qty, 0) };
  }
}

/**
 * Global helper used by product cards / detail page buttons.
 */
function addToCart(product, qty = 1) {
  Cart.add(product, qty);
  ToastUI.show(`เพิ่ม "${product.name}" ลงตะกร้าแล้ว`, 'success');
}

/**
 * CartUI — only active on cart.html (checks for #cartRoot).
 */
class CartUI {
  static init() {
    this.root = document.getElementById('cartRoot');
    if (!this.root) return;
    this.render();
  }

  static render() {
    const items = Cart.getItems();
    const listEl = document.getElementById('cartList');
    const emptyEl = document.getElementById('cartEmpty');
    const summaryEl = document.getElementById('cartSummaryBlock');

    if (items.length === 0) {
      listEl.innerHTML = '';
      emptyEl.style.display = 'block';
      summaryEl.style.display = 'none';
      return;
    }

    emptyEl.style.display = 'none';
    summaryEl.style.display = 'block';

    listEl.innerHTML = items.map(item => `
      <div class="cart-item fade-in" data-id="${item.id}">
        <div class="cart-item__media">
          <img src="${Utils.placeholderImage(item.category, item.icon, item.id)}" alt="${item.name}">
        </div>
        <div class="cart-item__info">
          <div class="cart-item__name">${item.name}</div>
          <div class="cart-item__price">${Utils.formatCurrency(item.price)}</div>
          <button class="cart-item__remove" data-action="remove">ลบสินค้า</button>
        </div>
        <div class="cart-item__qty">
          <div class="qty-control">
            <button data-action="dec" aria-label="ลดจำนวน">−</button>
            <input type="text" inputmode="numeric" value="${item.qty}" data-action="input" aria-label="จำนวนสินค้า">
            <button data-action="inc" aria-label="เพิ่มจำนวน">+</button>
          </div>
        </div>
        <div class="cart-item__line-total">${Utils.formatCurrency(item.price * item.qty)}</div>
      </div>
    `).join('');

    this.renderSummary();
    this.bindItemEvents();
  }

  static renderSummary() {
    const t = Cart.totals();
    document.getElementById('sumSubtotal').textContent = Utils.formatCurrency(t.subtotal);
    document.getElementById('sumVat').textContent = Utils.formatCurrency(t.vat);
    document.getElementById('sumShipping').textContent = t.shipping === 0 ? 'ฟรี' : Utils.formatCurrency(t.shipping);
    document.getElementById('sumTotal').textContent = Utils.formatCurrency(t.grandTotal);
  }

  static bindItemEvents() {
    Utils.qsa('.cart-item', document.getElementById('cartList')).forEach(row => {
      const id = Number(row.dataset.id);
      const input = row.querySelector('[data-action="input"]');

      row.querySelector('[data-action="inc"]').addEventListener('click', () => {
        Cart.updateQty(id, Number(input.value) + 1);
        this.render();
      });
      row.querySelector('[data-action="dec"]').addEventListener('click', () => {
        const next = Number(input.value) - 1;
        if (next < 1) return;
        Cart.updateQty(id, next);
        this.render();
      });
      input.addEventListener('change', () => {
        const val = Math.max(1, parseInt(input.value, 10) || 1);
        Cart.updateQty(id, val);
        this.render();
      });
      row.querySelector('[data-action="remove"]').addEventListener('click', () => {
        Cart.remove(id);
        ToastUI.show('ลบสินค้าออกจากตะกร้าแล้ว');
        this.render();
      });
    });
  }
}

document.addEventListener('DOMContentLoaded', () => CartUI.init());
