/* =========================================================
   MARKETHUB — app.js
   Core utilities shared by every page: Storage, image
   placeholders, toasts, and the navbar/mobile menu controller.
   ========================================================= */

'use strict';

/**
 * Storage
 * Thin wrapper around localStorage with JSON encode/decode
 * and safe fallbacks if storage is unavailable.
 */
class Storage {
  static get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      console.warn(`Storage.get failed for "${key}"`, err);
      return fallback;
    }
  }

  static set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn(`Storage.set failed for "${key}"`, err);
      return false;
    }
  }

  static remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (err) {
      console.warn(`Storage.remove failed for "${key}"`, err);
    }
  }
}

/**
 * Utils
 * Formatting helpers + a signature "no stock photo" placeholder
 * generator: every product renders as a soft gradient tile with
 * its own emoji glyph, so the whole catalogue shares one
 * consistent illustrated visual language instead of stock photos.
 */
const Utils = {
  formatCurrency(amount) {
    return `฿${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 0 })}`;
  },

  starString(rating) {
    const full = Math.round(rating);
    return '★★★★★'.slice(0, full) + '☆☆☆☆☆'.slice(0, 5 - full);
  },

  // Deterministic hue per category so every product in a
  // category shares a family of tile colors.
  categoryHue(category) {
    const hues = { electronics: 12, fashion: 330, home: 165, beauty: 300, sports: 200 };
    return hues[category] ?? 20;
  },

  /**
   * Builds an inline SVG data URI: a soft gradient card with the
   * product's emoji centered on it. `seed` varies the gradient
   * angle slightly so tiles in the same category aren't identical.
   */
  placeholderImage(category, icon, seed = 0) {
    const hue = this.categoryHue(category);
    const angle = 45 + ((seed * 37) % 90);
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <defs>
          <linearGradient id="g${seed}" x1="0%" y1="0%" x2="100%" y2="100%" gradientTransform="rotate(${angle} 0.5 0.5)">
            <stop offset="0%" stop-color="hsl(${hue},70%,94%)" />
            <stop offset="100%" stop-color="hsl(${hue},60%,85%)" />
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="url(#g${seed})" />
        <circle cx="200" cy="180" r="86" fill="hsl(${hue},55%,80%)" opacity="0.55" />
        <text x="200" y="215" font-size="120" text-anchor="middle" dominant-baseline="middle">${icon}</text>
      </svg>`.trim();
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  },

  qs(selector, ctx = document) { return ctx.querySelector(selector); },
  qsa(selector, ctx = document) { return Array.from(ctx.querySelectorAll(selector)); },

  debounce(fn, wait = 250) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }
};

/**
 * ToastUI
 * Fire-and-forget toast notifications, stacked bottom-right.
 */
class ToastUI {
  static ensureContainer() {
    let el = document.querySelector('.toast-container');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast-container';
      document.body.appendChild(el);
    }
    return el;
  }

  static show(message, type = 'default', duration = 2600) {
    const container = this.ensureContainer();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('fade-out');
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
    }, duration);
  }
}

/**
 * App
 * Boots on every page: sticky navbar cart badge, mobile hamburger
 * menu, search box wiring, and button ripple effect.
 */
class App {
  static init() {
    this.updateCartBadge();
    this.bindHamburger();
    this.bindSearch();
    this.bindRipple();
    this.markActiveNavLink();
  }

  static updateCartBadge() {
    const cart = Storage.get('markethub_cart', []);
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    Utils.qsa('.cart-badge').forEach(badge => {
      badge.textContent = count;
      badge.style.display = count > 0 ? 'flex' : 'none';
      badge.classList.add('bump');
      setTimeout(() => badge.classList.remove('bump'), 350);
    });
  }

  static bindHamburger() {
    const btn = Utils.qs('.hamburger');
    const menu = Utils.qs('.nav-links');
    const mobileSearch = Utils.qs('.mobile-search');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const open = btn.classList.toggle('open');
      if (menu) menu.style.display = open ? 'flex' : '';
      if (menu) menu.classList.toggle('mobile-open', open);
      if (mobileSearch) mobileSearch.classList.toggle('show', open);
    });
  }

  static bindSearch() {
    Utils.qsa('.navbar__search, .mobile-search').forEach(box => {
      const input = box.querySelector('input');
      const button = box.querySelector('button');
      if (!input) return;
      const go = () => {
        const q = input.value.trim();
        window.location.href = `products.html${q ? `?q=${encodeURIComponent(q)}` : ''}`;
      };
      if (button) button.addEventListener('click', go);
      input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
  }

  static bindRipple() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('.btn');
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const ripple = document.createElement('span');
      const size = Math.max(rect.width, rect.height);
      ripple.className = 'ripple';
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      btn.appendChild(ripple);
      setTimeout(() => ripple.remove(), 650);
    });
  }

  static markActiveNavLink() {
    const page = window.location.pathname.split('/').pop() || 'index.html';
    Utils.qsa('.nav-links a').forEach(a => {
      const href = a.getAttribute('href');
      if (href === page || (page === '' && href === 'index.html')) {
        a.classList.add('active');
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => App.init());
