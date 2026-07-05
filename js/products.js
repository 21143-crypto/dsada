/* =========================================================
   MARKETHUB — products.js
   ProductService : loads product data (fetch, with a local
                    fallback for file:// double-click usage).
   ProductUI      : renders category tiles, home "featured"
                    grid, and the full filterable /products.html
                    grid.
   ProductDetailUI: renders product-detail.html.
   ========================================================= */

'use strict';

class ProductService {
  static _cache = null;

  static async loadAll() {
    if (this._cache) return this._cache;
    try {
      const res = await fetch('data/products.json');
      if (!res.ok) throw new Error('fetch failed');
      this._cache = await res.json();
    } catch (err) {
      // file:// pages can't fetch local JSON in some browsers — fall back
      // to the identical dataset bundled as a plain script.
      console.warn('Falling back to embedded product data:', err.message);
      this._cache = window.PRODUCTS_FALLBACK || [];
    }
    return this._cache;
  }

  static async getById(id) {
    const all = await this.loadAll();
    return all.find(p => p.id === Number(id));
  }

  static async getRelated(product, limit = 5) {
    const all = await this.loadAll();
    return all.filter(p => p.category === product.category && p.id !== product.id).slice(0, limit);
  }

  static filterAndSort(list, { category, minPrice, maxPrice, minRating, query, sort }) {
    let out = [...list];
    if (category) out = out.filter(p => p.category === category);
    if (minPrice != null) out = out.filter(p => p.price >= minPrice);
    if (maxPrice != null) out = out.filter(p => p.price <= maxPrice);
    if (minRating) out = out.filter(p => p.rating >= minRating);
    if (query) {
      const q = query.toLowerCase();
      out = out.filter(p => p.name.toLowerCase().includes(q));
    }
    switch (sort) {
      case 'price-asc': out.sort((a, b) => a.price - b.price); break;
      case 'price-desc': out.sort((a, b) => b.price - a.price); break;
      case 'newest': out.sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded)); break;
      default: break; // 'relevance' — keep source order
    }
    return out;
  }
}

class ProductUI {
  /** Renders a product card element (shared by home + listing). */
  static cardHTML(p) {
    const discount = p.oldPrice ? Math.round(100 - (p.price / p.oldPrice) * 100) : 0;
    return `
      <article class="product-card fade-in">
        <a href="product-detail.html?id=${p.id}" class="product-card__media">
          ${discount > 0 ? `<span class="badge-discount">-${discount}%</span>` : ''}
          <img src="${Utils.placeholderImage(p.category, p.icon, p.id)}" alt="${p.name}" loading="lazy">
        </a>
        <div class="product-card__body">
          <a href="product-detail.html?id=${p.id}">
            <div class="product-card__name">${p.name}</div>
          </a>
          <div class="product-card__price-row">
            <span class="price">${Utils.formatCurrency(p.price)}</span>
            ${p.oldPrice ? `<span class="price--old">${Utils.formatCurrency(p.oldPrice)}</span>` : ''}
          </div>
          <div class="rating-row">
            <span class="stars">${Utils.starString(p.rating)}</span>
            <span>${p.rating} · ขายแล้ว ${p.sold.toLocaleString()}</span>
          </div>
          <div class="product-card__actions">
            <a class="btn btn-outline" href="product-detail.html?id=${p.id}">ดูรายละเอียด</a>
            <button class="btn btn-primary" data-add-id="${p.id}">ใส่ตะกร้า</button>
          </div>
        </div>
      </article>`;
  }

  static bindAddButtons(container) {
    Utils.qsa('[data-add-id]', container).forEach(btn => {
      btn.addEventListener('click', async e => {
        e.preventDefault();
        const id = Number(btn.dataset.addId);
        const product = await ProductService.getById(id);
        if (product) addToCart(product, 1);
      });
    });
  }

  static skeletons(count) {
    return Array.from({ length: count }).map(() => `<div class="skeleton skeleton-card"></div>`).join('');
  }

  /* ----- Home page ----- */
  static async initHome() {
    const grid = document.getElementById('featuredGrid');
    if (!grid) return;
    grid.innerHTML = this.skeletons(10);
    const all = await ProductService.loadAll();
    const featured = [...all].sort((a, b) => b.sold - a.sold).slice(0, 10);
    grid.innerHTML = featured.map(p => this.cardHTML(p)).join('');
    this.bindAddButtons(grid);
  }

  /* ----- Products listing page ----- */
  static async initListing() {
    const grid = document.getElementById('productGrid');
    if (!grid) return;
    grid.innerHTML = this.skeletons(9);

    const all = await ProductService.loadAll();
    const params = new URLSearchParams(window.location.search);

    const state = {
      category: params.get('category') || '',
      minPrice: null,
      maxPrice: null,
      minRating: 0,
      query: params.get('q') || '',
      sort: 'relevance'
    };

    const searchInput = document.getElementById('listingSearch');
    if (searchInput) searchInput.value = state.query;

    const sortSelect = document.getElementById('sortSelect');
    const countEl = document.getElementById('resultCount');
    const catCheckboxes = Utils.qsa('.filter-category');
    const ratingRadios = Utils.qsa('.filter-rating');
    const minPriceInput = document.getElementById('minPrice');
    const maxPriceInput = document.getElementById('maxPrice');

    catCheckboxes.forEach(cb => { cb.checked = cb.value === state.category; });

    const renderList = () => {
      const filtered = ProductService.filterAndSort(all, state);
      countEl.textContent = `พบ ${filtered.length} รายการ`;
      grid.innerHTML = filtered.length
        ? filtered.map(p => this.cardHTML(p)).join('')
        : `<div class="empty-state" style="grid-column:1/-1">
             <div class="empty-state__icon">🔍</div>
             <h3>ไม่พบสินค้าที่ค้นหา</h3>
             <p>ลองปรับตัวกรองหรือค้นหาด้วยคำอื่น</p>
           </div>`;
      this.bindAddButtons(grid);
    };

    catCheckboxes.forEach(cb => cb.addEventListener('change', () => {
      catCheckboxes.forEach(other => { if (other !== cb) other.checked = false; });
      state.category = cb.checked ? cb.value : '';
      renderList();
    }));

    ratingRadios.forEach(r => r.addEventListener('change', () => {
      state.minRating = Number(r.value);
      renderList();
    }));

    const applyPrice = () => {
      state.minPrice = minPriceInput.value ? Number(minPriceInput.value) : null;
      state.maxPrice = maxPriceInput.value ? Number(maxPriceInput.value) : null;
      renderList();
    };
    document.getElementById('applyPriceBtn')?.addEventListener('click', applyPrice);

    if (sortSelect) sortSelect.addEventListener('change', () => { state.sort = sortSelect.value; renderList(); });

    if (searchInput) searchInput.addEventListener('input', Utils.debounce(() => {
      state.query = searchInput.value.trim();
      renderList();
    }, 300));

    document.getElementById('clearFiltersBtn')?.addEventListener('click', () => {
      state.category = ''; state.minPrice = null; state.maxPrice = null; state.minRating = 0; state.query = '';
      catCheckboxes.forEach(cb => cb.checked = false);
      ratingRadios.forEach(r => r.checked = r.value === '0');
      minPriceInput.value = ''; maxPriceInput.value = '';
      if (searchInput) searchInput.value = '';
      renderList();
    });

    renderList();
  }
}

class ProductDetailUI {
  static async init() {
    const root = document.getElementById('pdRoot');
    if (!root) return;

    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get('id'));
    const product = await ProductService.getById(id);

    if (!product) {
      root.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon">📦</div>
          <h3>ไม่พบสินค้านี้</h3>
          <p>สินค้าที่คุณค้นหาอาจถูกลบหรือไม่มีอยู่จริง</p>
          <a class="btn btn-primary" href="products.html">กลับไปหน้าสินค้า</a>
        </div>`;
      return;
    }

    document.title = `${product.name} · MarketHub`;
    document.getElementById('breadcrumbName').textContent = product.name;

    const discount = product.oldPrice ? Math.round(100 - (product.price / product.oldPrice) * 100) : 0;
    const gallerySeeds = [0, 1, 2, 3];

    root.innerHTML = `
      <div class="pd-gallery">
        <div class="pd-gallery__main">
          <img id="pdMainImage" src="${Utils.placeholderImage(product.category, product.icon, product.id)}" alt="${product.name}">
        </div>
        <div class="pd-gallery__thumbs">
          ${gallerySeeds.map((s, i) => `
            <img class="thumb ${i === 0 ? 'active' : ''}" data-seed="${product.id + s}"
                 src="${Utils.placeholderImage(product.category, product.icon, product.id + s)}" alt="ตัวอย่างรูปที่ ${i + 1}">
          `).join('')}
        </div>
      </div>
      <div class="pd-info">
        <h1>${product.name}</h1>
        <div class="rating-row">
          <span class="stars">${Utils.starString(product.rating)}</span>
          <span>${product.rating} (${product.reviews} รีวิว) · ขายแล้ว ${product.sold.toLocaleString()} ชิ้น</span>
        </div>
        <div class="pd-price-box">
          <span class="price">${Utils.formatCurrency(product.price)}</span>
          ${discount > 0 ? `<span class="price--old">${Utils.formatCurrency(product.oldPrice)}</span> <span class="badge-discount" style="position:static">-${discount}%</span>` : ''}
        </div>
        <p class="pd-info__desc">${product.description}</p>
        <div class="qty-selector">
          <span>จำนวน</span>
          <div class="qty-control">
            <button id="pdQtyDec">−</button>
            <input id="pdQtyInput" type="text" value="1" inputmode="numeric">
            <button id="pdQtyInc">+</button>
          </div>
          <span style="color:var(--color-text-muted); font-size:0.85rem;">คงเหลือ ${product.stock} ชิ้น</span>
        </div>
        <div class="pd-actions">
          <button class="btn btn-outline btn-lg" id="pdAddCart">เพิ่มลงตะกร้า</button>
          <button class="btn btn-primary btn-lg" id="pdBuyNow">ซื้อเลย</button>
        </div>
        <div class="pd-meta">
          <div>หมวดหมู่: ${product.category}</div>
          <div>รหัสสินค้า: #${String(product.id).padStart(5, '0')}</div>
        </div>
      </div>
    `;

    Utils.qsa('.pd-gallery__thumbs .thumb').forEach(thumb => {
      thumb.addEventListener('click', () => {
        Utils.qsa('.pd-gallery__thumbs .thumb').forEach(t => t.classList.remove('active'));
        thumb.classList.add('active');
        document.getElementById('pdMainImage').src = thumb.src;
      });
    });

    const qtyInput = document.getElementById('pdQtyInput');
    document.getElementById('pdQtyInc').addEventListener('click', () => {
      qtyInput.value = Math.min(product.stock, Number(qtyInput.value) + 1);
    });
    document.getElementById('pdQtyDec').addEventListener('click', () => {
      qtyInput.value = Math.max(1, Number(qtyInput.value) - 1);
    });
    qtyInput.addEventListener('change', () => {
      qtyInput.value = Math.min(product.stock, Math.max(1, parseInt(qtyInput.value, 10) || 1));
    });

    document.getElementById('pdAddCart').addEventListener('click', () => {
      addToCart(product, Number(qtyInput.value));
    });
    document.getElementById('pdBuyNow').addEventListener('click', () => {
      addToCart(product, Number(qtyInput.value));
      window.location.href = 'cart.html';
    });

    this.renderRelated(product);
  }

  static async renderRelated(product) {
    const grid = document.getElementById('relatedGrid');
    if (!grid) return;
    const related = await ProductService.getRelated(product, 5);
    grid.innerHTML = related.map(p => ProductUI.cardHTML(p)).join('');
    ProductUI.bindAddButtons(grid);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  ProductUI.initHome();
  ProductUI.initListing();
  ProductDetailUI.init();
});
