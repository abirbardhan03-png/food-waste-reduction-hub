/* ==========================================================================
   FOODWASTE HUB — CORE APPLICATION LOGIC
   Unified Supabase + UI logic across all 10 pages
   ========================================================================== */

(() => {
  const esc = (v) => (window.HubUI ? window.HubUI.escapeHtml(v) : String(v ?? ''));
  const cleanName = (v) =>
    window.HubUI?.cleanPersonName
      ? window.HubUI.cleanPersonName(v)
      : String(v ?? '').replace(/\s*<[^>]+>\s*/g, '').trim();
  const extractEmail = (v) =>
    window.HubUI?.extractEmail ? window.HubUI.extractEmail(v) : '';
  const extractDonorEmail = (d) =>
    window.HubUI?.extractDonorEmail ? window.HubUI.extractDonorEmail(d) : '';
  const getUserEmail = (u) => (u?.email || '').trim().toLowerCase();
  const toast = (msg, type, title) =>
    window.HubUI ? window.HubUI.toast(msg, type, title) : console.log(`[${type}] ${msg}`);
  const confirmModal = (opts) =>
    window.HubUI ? window.HubUI.confirmModal(opts) : Promise.resolve(window.confirm(opts.message));
  const icon = (name, cls = '') => (window.HubUI ? window.HubUI.icon(name, cls) : '');

  // Capture Supabase password recovery state synchronously before async SDK init clears URL hash
  const initialHash = window.__fwhInitialHash || window.location.hash || '';
  const initialSearch = window.__fwhInitialSearch || window.location.search || '';
  const initialHashParams = new URLSearchParams(initialHash.replace(/^#/, ''));
  const initialQueryParams = new URLSearchParams(initialSearch);
  let recoveryModeActive =
    initialHashParams.get('type') === 'recovery' ||
    initialQueryParams.get('type') === 'recovery' ||
    initialHash.includes('type=recovery');
  const recoveryLinkError =
    initialHashParams.get('error_description') || initialQueryParams.get('error_description') || '';

  function activateRecoveryUi() {
    recoveryModeActive = true;
    const resetForm = document.getElementById('resetPasswordForm');
    const loginForm = document.getElementById('loginForm');
    const msgEl = document.getElementById('loginMessage');
    if (resetForm) {
      resetForm.style.display = 'block';
      if (loginForm) loginForm.style.display = 'none';
      if (msgEl) {
        msgEl.textContent = 'Recovery link verified. Enter your new password below.';
        msgEl.className = 'inline-banner is-visible is-info';
      }
      document.getElementById('newRecoveryPassword')?.focus();
    }
  }

  if (typeof supabaseClient !== 'undefined') {
    supabaseClient.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        activateRecoveryUi();
      }
    });
  }

  /* ========================================================================
     SHARED DATA & FORMAT HELPERS
     ======================================================================== */
  function parseDonationMeta(food) {
    let raw = String(food.description || '');
    let dietary = '';
    let storage = '';
    let audience = 'Everyone';
    let donorEmail = extractEmail(food.donor_name);

    const dietMatch = raw.match(/\[Dietary:\s*([^\]]+)\]/i);
    if (dietMatch) {
      dietary = dietMatch[1].trim();
      raw = raw.replace(dietMatch[0], '').trim();
    }

    const storageMatch = raw.match(/\[Storage:\s*([^\]]+)\]/i);
    if (storageMatch) {
      storage = storageMatch[1].trim();
      raw = raw.replace(storageMatch[0], '').trim();
    }

    const audMatch = raw.match(/\[Audience:\s*([^\]]+)\]/i);
    if (audMatch) {
      audience = audMatch[1].trim().toLowerCase().includes('ngo') ? 'NGOs Only' : 'Everyone';
      raw = raw.replace(audMatch[0], '').trim();
    }

    const emailMatch = raw.match(/\[DonorEmail:\s*([^\]]+)\]/i);
    if (emailMatch) {
      if (!donorEmail) donorEmail = emailMatch[1].trim().toLowerCase();
      raw = raw.replace(emailMatch[0], '').trim();
    }

    if (!dietary) {
      if ((food.food_condition || '').toLowerCase().includes('packaged')) {
        dietary = 'Packaged';
      } else if (/vegan/i.test(`${food.food_name} ${raw}`)) {
        dietary = 'Vegan';
      } else if (/chicken|meat|fish|egg|mutton|beef|pork|prawn/i.test(`${food.food_name} ${raw}`)) {
        dietary = 'Non-Veg';
      } else {
        dietary = 'Vegetarian';
      }
    }

    return { cleanDesc: raw, dietary, storage, audience, donorEmail };
  }

  function getExpiryInfo(availableUntil) {
    if (!availableUntil) {
      return { label: 'Flexible pickup', badgeClass: 'badge-green', isExpired: false, isExpiringSoon: false, msLeft: Infinity };
    }
    const target = new Date(availableUntil).getTime();
    if (Number.isNaN(target)) {
      return { label: String(availableUntil), badgeClass: 'badge-neutral', isExpired: false, isExpiringSoon: false, msLeft: Infinity };
    }
    const msLeft = target - Date.now();
    if (msLeft <= 0) {
      return { label: 'Expired', badgeClass: 'badge-danger', isExpired: true, isExpiringSoon: false, msLeft };
    }
    const hours = Math.floor(msLeft / 3600000);
    const mins = Math.floor((msLeft % 3600000) / 60000);
    if (hours < 1) {
      return { label: `${Math.max(1, mins)}m left`, badgeClass: 'badge-amber', isExpired: false, isExpiringSoon: true, msLeft };
    }
    if (hours < 24) {
      return { label: `${hours}h left`, badgeClass: 'badge-amber', isExpired: false, isExpiringSoon: true, msLeft };
    }
    const days = Math.floor(hours / 24);
    return { label: `${days}d ${hours % 24}h left`, badgeClass: 'badge-green', isExpired: false, isExpiringSoon: false, msLeft };
  }

  function formatDateTime(val) {
    if (!val) return 'Not specified';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function parseMealsCount(quantityStr) {
    const str = String(quantityStr || '').toLowerCase();
    const num = parseFloat(str.replace(/[^\d.]/g, ''));
    if (Number.isNaN(num) || num <= 0) return 2;
    if (str.includes('kg')) return Math.max(1, Math.round(num * 2.2));
    return Math.max(1, Math.round(num));
  }

  function computePickupPin(req) {
    const seed = `${req.id || 1}-${req.donation_id || 1}-${req.donor_name || 'hub'}`;
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
    }
    return String(1000 + (Math.abs(hash) % 9000));
  }

  function setInlineBanner(el, msg, variant = 'info') {
    if (!el) return;
    el.textContent = msg;
    el.className = `inline-banner is-visible is-${variant}`;
  }

  async function compressImageIfNeeded(file) {
    if (!file || !file.type.startsWith('image/') || file.size <= 450 * 1024) {
      return file;
    }
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const cleanName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
            resolve(new File([blob], cleanName, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.82
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });
  }

  function attachFoodImageFallback(imgEl, rawUrl, category, { hideOnFail = false } = {}) {
    if (!imgEl || !rawUrl) return;
    imgEl.onerror = async () => {
      if (!imgEl.dataset.retriedSigned && typeof supabaseClient !== 'undefined') {
        imgEl.dataset.retriedSigned = '1';
        const marker = '/food-images/';
        const idx = rawUrl.indexOf(marker);
        if (idx !== -1) {
          const objectPath = decodeURIComponent(rawUrl.slice(idx + marker.length).split('?')[0]);
          try {
            const { data } = await supabaseClient.storage
              .from('food-images')
              .createSignedUrl(objectPath, 86400);
            if (data?.signedUrl) {
              imgEl.src = data.signedUrl;
              return;
            }
          } catch {
            // Fall through to placeholder
          }
        }
      }
      if (hideOnFail) {
        imgEl.style.display = 'none';
      } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'food-media-placeholder';
        placeholder.innerHTML = `${icon('utensils')}<span>${esc(category || 'Surplus Food')}</span>`;
        imgEl.replaceWith(placeholder);
      }
    };
  }

  function renderFoodCardElement(food, { onInspect, linkHref, isCollected = false, showAudienceBadge = false } = {}) {
    const meta = parseDonationMeta(food);
    const expiry = getExpiryInfo(food.available_until);
    const statusLabel = isCollected ? 'Collected' : expiry.label;
    const statusBadgeClass = isCollected ? 'badge-neutral' : expiry.badgeClass;
    const card = document.createElement('article');
    card.className = 'food-card';

    const mediaHtml = food.food_image_url
      ? `<img src="${esc(food.food_image_url)}" alt="${esc(food.food_name || 'Food donation')}" loading="lazy">`
      : `<div class="food-media-placeholder">${icon('utensils')}<span>${esc(food.category || 'Surplus Food')}</span></div>`;

    const actionHtml = onInspect
      ? `<button type="button" class="${isCollected ? 'ghost-btn' : 'primary-btn'} btn-sm inspect-food-btn">${isCollected ? 'View Details' : 'Inspect &amp; Request'}</button>`
      : `<a href="${esc(linkHref || 'find-food.html')}" class="primary-btn btn-sm">View Listing</a>`;

    card.innerHTML = `
      <div class="food-card-media">
        ${mediaHtml}
        <div class="food-card-badges">
          <span class="badge badge-neutral">${esc(food.category || 'Other')}</span>
          <span class="badge ${statusBadgeClass}">${esc(statusLabel)}</span>
        </div>
      </div>
      <div class="food-card-body">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <h3 class="food-card-title">${esc(food.food_name || 'Surplus Food')}</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${showAudienceBadge && meta.audience === 'NGOs Only' ? '<span class="badge badge-amber">NGOs Only</span>' : ''}
            <span class="badge badge-neutral">${esc(meta.dietary)}</span>
          </div>
        </div>
        <div class="food-meta-list">
          <div class="food-meta-item">${icon('package')}<span><strong>Qty:</strong> ${esc(food.quantity || 'N/A')} &middot; ${esc(food.food_condition || 'Fresh')}</span></div>
          <div class="food-meta-item">${icon('mapPin')}<span>${esc(food.location || 'Location not specified')}</span></div>
          <div class="food-meta-item">${icon('clock')}<span>Until ${esc(formatDateTime(food.available_until))}</span></div>
        </div>
        ${meta.cleanDesc ? `<p class="food-card-desc">${esc(meta.cleanDesc)}</p>` : ''}
        <div class="food-card-footer">
          <span style="font-size:12.5px;color:var(--text-muted);">By ${esc(cleanName(food.donor_name) || 'Member')}</span>
          ${actionHtml}
        </div>
      </div>
    `;

    const cardImg = card.querySelector('.food-card-media img');
    if (cardImg && food.food_image_url) {
      attachFoodImageFallback(cardImg, food.food_image_url, food.category);
    }

    if (onInspect) {
      card.querySelector('.inspect-food-btn').addEventListener('click', () => onInspect(food));
    }
    return card;
  }

  /* ========================================================================
     1. HOME PAGE LIVE FEED & METRICS
     ======================================================================== */
  async function initHomePage(user) {
    const liveFeed = document.getElementById('homeLiveFeed');
    const mealsEl = document.getElementById('homeMealsSaved');
    if (!liveFeed && !mealsEl) return;
    if (typeof supabaseClient === 'undefined') return;

    try {
      const [{ data: donations }, { data: requests }] = await Promise.all([
        supabaseClient.from('food_donations').select('*').order('id', { ascending: false }),
        supabaseClient.from('food_requests').select('id, donation_id, status')
      ]);

      const activeUser = user || window.HubUI?.currentUser || (await window.HubUI?.syncSessionUser());
      const myEmail = getUserEmail(activeUser);

      const allDon = donations || [];
      const allReq = requests || [];
      const collectedIds = new Set(
        allReq
          .filter((r) => r.status === 'Collected' && r.donation_id != null)
          .map((r) => String(r.donation_id))
      );
      const availableDonations = allDon.filter((d) => {
        const isOwn = Boolean(myEmail && extractDonorEmail(d) === myEmail);
        const isNgoOnly = parseDonationMeta(d).audience === 'NGOs Only';
        return !isOwn && !isNgoOnly && !collectedIds.has(String(d.id)) && !getExpiryInfo(d.available_until).isExpired;
      });
      let meals = 0;
      allDon.forEach((d) => {
        meals += parseMealsCount(d.quantity);
      });
      const collectedCount = allReq.filter((r) => ['Collected', 'Accepted'].includes(r.status)).length;
      const kgSaved = Math.round(meals * 0.45);
      const co2Saved = Math.round(kgSaved * 2.5);

      if (mealsEl) mealsEl.textContent = meals.toLocaleString();
      const totalEl = document.getElementById('homeTotalDonations');
      const fulfilledEl = document.getElementById('homeFulfilled');
      const kgEl = document.getElementById('homeKgSaved');
      const co2El = document.getElementById('homeCo2Saved');

      if (totalEl) totalEl.textContent = allDon.length.toLocaleString();
      if (fulfilledEl) fulfilledEl.textContent = collectedCount.toLocaleString();
      if (kgEl) kgEl.textContent = `${kgSaved.toLocaleString()} kg`;
      if (co2El) co2El.textContent = `${co2Saved.toLocaleString()} kg`;

      const showcaseEl = document.getElementById('homeShowcaseFeatured');
      const latestActive = availableDonations[0];
      if (showcaseEl && latestActive) {
        const exp = getExpiryInfo(latestActive.available_until);
        showcaseEl.innerHTML = `
          <div class="showcase-row">
            <div class="showcase-item">
              <div class="showcase-icon">${icon('utensils')}</div>
              <div>
                <strong style="display:block;font-size:15px;">${esc(latestActive.food_name || 'Fresh Surplus')}</strong>
                <span style="font-size:13px;color:var(--text-muted);">${esc(latestActive.quantity || 'Available')} &middot; ${esc(latestActive.location || 'Community')}</span>
              </div>
            </div>
            <span class="badge ${exp.badgeClass}">${esc(exp.label)}</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <span style="font-size:13px;color:var(--text-secondary);">Shared by ${esc(cleanName(latestActive.donor_name) || 'Member')}</span>
            <a href="find-food.html?id=${encodeURIComponent(latestActive.id)}" class="primary-btn btn-sm">Inspect &amp; Request</a>
          </div>
        `;
      }

      if (liveFeed) {
        const list = availableDonations.slice(0, 3);
        liveFeed.innerHTML = '';
        if (list.length === 0) {
          liveFeed.innerHTML = `
            <div class="empty-state" style="grid-column:1/-1;">
              <h3>No Surplus Listings Yet</h3>
              <p>Be the first in your neighborhood to share extra food today.</p>
              <a href="donate.html" class="primary-btn btn-sm">List Food Now</a>
            </div>
          `;
        } else {
          list.forEach((item) =>
            liveFeed.appendChild(
              renderFoodCardElement(item, { linkHref: `find-food.html?id=${encodeURIComponent(item.id)}` })
            )
          );
        }
      }
    } catch (err) {
      console.error('Home feed error:', err);
      if (liveFeed) {
        liveFeed.innerHTML = '<p style="color:var(--text-muted);">Unable to load live listings right now.</p>';
      }
    }
  }

  /* ========================================================================
     2. DONATE FOOD PAGE
     ======================================================================== */
  function initDonatePage(user) {
    const form = document.getElementById('donationForm');
    if (!form) return;

    const preparedInput = document.getElementById('preparedDate');
    const availableInput = document.getElementById('availableUntil');
    const donorNameInput = document.getElementById('donorName');
    const phoneInput = document.getElementById('phone');
    const locationInput = document.getElementById('location');

    if (preparedInput && !preparedInput.value) {
      preparedInput.value = new Date().toISOString().split('T')[0];
    }
    if (availableInput && !availableInput.value) {
      const def = new Date(Date.now() + 8 * 3600 * 1000);
      const localIso = new Date(def.getTime() - def.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      availableInput.value = localIso;
    }

    if (user) {
      if (donorNameInput && !donorNameInput.value) donorNameInput.value = user.name || '';
      if (phoneInput && !phoneInput.value) phoneInput.value = user.phone || '';
      if (locationInput && !locationInput.value) locationInput.value = user.neighborhood || '';
    }

    // Smart 10+ meals bulk NGO suggestion
    const qtyInput = document.getElementById('quantity');
    const audienceSelect = document.getElementById('targetAudience');
    const audienceHint = document.getElementById('audienceHint');
    let audienceManuallyChanged = false;
    audienceSelect?.addEventListener('change', () => {
      audienceManuallyChanged = true;
    });
    qtyInput?.addEventListener('input', () => {
      if (!audienceSelect) return;
      const estMeals = parseMealsCount(qtyInput.value);
      if (estMeals >= 10) {
        if (!audienceManuallyChanged) audienceSelect.value = 'NGOs Only';
        if (audienceHint) {
          audienceHint.textContent = '10+ meals detected — recommended for NGOs Only (you can still switch to Everyone).';
        }
      } else {
        if (!audienceManuallyChanged) audienceSelect.value = 'Everyone';
        if (audienceHint) {
          audienceHint.textContent = 'Select "NGOs Only" for large batches (10+ meals) so shelters & food banks handle bulk pickup.';
        }
      }
    });

    // Drag & Drop Image Preview
    const fileInput = document.getElementById('foodImage');
    const dropzone = document.getElementById('imageDropzone');
    const previewBox = document.getElementById('imagePreviewBox');
    const previewImg = document.getElementById('imagePreviewImg');
    const fileNameEl = document.getElementById('imageFileName');
    const fileSizeEl = document.getElementById('imageFileSize');
    const clearBtn = document.getElementById('clearImageBtn');

    const updatePreview = (file) => {
      if (!file || !previewBox) return;
      if (file.size > 8 * 1024 * 1024) {
        toast('Please choose an image smaller than 8 MB.', 'warning', 'File Too Large');
        fileInput.value = '';
        return;
      }
      previewImg.src = URL.createObjectURL(file);
      fileNameEl.textContent = file.name;
      fileSizeEl.textContent = `${(file.size / 1024).toFixed(0)} KB`;
      previewBox.classList.add('is-visible');
    };

    if (fileInput) {
      fileInput.addEventListener('change', () => {
        if (fileInput.files[0]) updatePreview(fileInput.files[0]);
      });
    }
    if (dropzone) {
      ['dragenter', 'dragover'].forEach((evt) =>
        dropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          dropzone.classList.add('is-dragover');
        })
      );
      ['dragleave', 'drop'].forEach((evt) =>
        dropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          dropzone.classList.remove('is-dragover');
        })
      );
      dropzone.addEventListener('drop', (e) => {
        const dropped = e.dataTransfer?.files?.[0];
        if (dropped && fileInput) {
          const dt = new DataTransfer();
          dt.items.add(dropped);
          fileInput.files = dt.files;
          updatePreview(dropped);
        }
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (fileInput) fileInput.value = '';
        if (previewBox) previewBox.classList.remove('is-visible');
      });
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (typeof supabaseClient === 'undefined') return;

      const availableUntil = availableInput.value;
      if (availableUntil && new Date(availableUntil).getTime() <= Date.now()) {
        toast('Please choose a future "Available Until" pickup deadline.', 'warning', 'Invalid Window');
        return;
      }

      const submitBtn = document.getElementById('donateSubmitBtn');
      const originalText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Publishing...';

      try {
        let foodImageUrl = null;
        const rawImage = fileInput?.files?.[0];
        if (rawImage) {
          const readyImage = await compressImageIfNeeded(rawImage);
          const safeFileName = `${Date.now()}_${readyImage.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
          const { error: uploadError } = await supabaseClient.storage
            .from('food-images')
            .upload(safeFileName, readyImage);

          if (uploadError) {
            toast(`Image upload failed: ${uploadError.message}`, 'error');
            return;
          }
          const { data: pubData } = supabaseClient.storage.from('food-images').getPublicUrl(safeFileName);
          foodImageUrl = pubData.publicUrl;
        }

        const activeUser = user || window.HubUI?.currentUser || (await window.HubUI?.syncSessionUser());
        const dietary = document.getElementById('dietaryTag')?.value || '';
        const targetAudience = document.getElementById('targetAudience')?.value || 'Everyone';
        const storage = document.getElementById('storageNotes')?.value.trim() || '';
        const rawDesc = document.getElementById('description')?.value.trim() || '';
        const metaParts = [];
        if (dietary) metaParts.push(`[Dietary: ${dietary}]`);
        if (targetAudience) metaParts.push(`[Audience: ${targetAudience}]`);
        if (storage) metaParts.push(`[Storage: ${storage}]`);
        if (activeUser?.email) metaParts.push(`[DonorEmail: ${activeUser.email.trim().toLowerCase()}]`);
        const fullDesc = [metaParts.join(' '), rawDesc].filter(Boolean).join('\n');

        const { error } = await supabaseClient.from('food_donations').insert([
          {
            food_name: document.getElementById('foodName').value.trim(),
            category: document.getElementById('category').value,
            quantity: document.getElementById('quantity').value.trim(),
            food_condition: document.getElementById('foodCondition').value,
            prepared_date: preparedInput.value,
            available_until: availableUntil,
            location: locationInput.value.trim(),
            description: fullDesc,
            donor_name: cleanName(donorNameInput.value),
            phone: phoneInput.value.trim(),
            food_image_url: foodImageUrl
          }
        ]);

        if (error) {
          toast(`Could not save donation: ${error.message}`, 'error');
          return;
        }

        toast('Your food donation is now live for neighbors to find.', 'success', 'Donation Published');
        const banner = document.getElementById('donateSuccessBanner');
        if (banner) {
          banner.innerHTML = 'Donation published! You can track or edit it anytime on <a href="dashboard.html" style="text-decoration:underline;font-weight:700;">My Dashboard</a>.';
          banner.className = 'inline-banner is-visible is-success';
        }
        form.reset();
        if (previewBox) previewBox.classList.remove('is-visible');
        if (preparedInput) preparedInput.value = new Date().toISOString().split('T')[0];
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  }

  /* ========================================================================
     3. FIND FOOD PAGE (MULTI-FILTER + DETAIL MODAL)
     ======================================================================== */
  function initFindFoodPage() {
    const foodGrid = document.getElementById('foodGrid');
    if (!foodGrid) return;

    const emptyState = document.getElementById('emptyState');
    const searchInput = document.getElementById('searchFood');
    const categorySelect = document.getElementById('categoryFilter');
    const dietaryFilter = document.getElementById('dietaryFilter');
    const urgencyFilter = document.getElementById('urgencyFilter');
    const sortFilter = document.getElementById('sortFilter');
    const foodCount = document.getElementById('foodCount');
    const categoryPills = document.getElementById('categoryPills');
    const resetBtn = document.getElementById('resetFiltersBtn');

    const modal = document.getElementById('foodDetailModal');
    const closeBtn = document.getElementById('closeFoodModalBtn');
    const cancelBtn = document.getElementById('cancelFoodModalBtn');
    const reqForm = document.getElementById('modalRequestForm');

    let allDonations = [];
    let selectedDonation = null;
    let activeRequestedIds = new Set();
    let collectedDonationIds = new Set();
    let currentUserEmail = '';

    const closeFoodModal = () => {
      if (modal) modal.classList.remove('is-open');
      selectedDonation = null;
    };

    const openFoodModal = async (food) => {
      selectedDonation = food;
      const meta = parseDonationMeta(food);
      const expiry = getExpiryInfo(food.available_until);

      document.getElementById('modalFoodTitle').textContent = food.food_name || 'Food Listing';
      document.getElementById('modalFoodBadges').innerHTML = `
        <span class="badge badge-neutral">${esc(food.category || 'Other')}</span>
        <span class="badge badge-neutral">${esc(meta.dietary)}</span>
        <span class="badge ${expiry.badgeClass}">${esc(expiry.label)}</span>
      `;

      const img = document.getElementById('modalFoodMedia');
      if (food.food_image_url) {
        delete img.dataset.retriedSigned;
        img.src = food.food_image_url;
        img.style.display = 'block';
        attachFoodImageFallback(img, food.food_image_url, food.category, { hideOnFail: true });
      } else {
        img.style.display = 'none';
      }

      document.getElementById('modalFoodMeta').innerHTML = `
        <div class="food-meta-item">${icon('package')}<span><strong>Quantity:</strong> ${esc(food.quantity || 'N/A')} (${esc(food.food_condition || 'Fresh')})</span></div>
        <div class="food-meta-item">${icon('mapPin')}<span><strong>Pickup Location:</strong> ${esc(food.location || 'Not specified')}</span></div>
        <div class="food-meta-item">${icon('clock')}<span><strong>Prepared:</strong> ${esc(food.prepared_date || 'N/A')} &middot; <strong>Until:</strong> ${esc(formatDateTime(food.available_until))}</span></div>
        <div class="food-meta-item">${icon('user')}<span><strong>Donor:</strong> ${esc(cleanName(food.donor_name) || 'Community Member')}</span></div>
        ${meta.storage ? `<div class="food-meta-item">${icon('shield')}<span><strong>Storage / Allergens:</strong> ${esc(meta.storage)}</span></div>` : ''}
      `;
      const locTools = document.getElementById('modalLocationTools');
      if (locTools) {
        if (food.location) {
          const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(food.location)}`;
          locTools.innerHTML = `
            <a href="${esc(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="secondary-btn btn-sm">${icon('mapPin')} Open in Maps</a>
            <button type="button" id="copyLocBtn" class="ghost-btn btn-sm">Copy Pickup Address</button>
          `;
          document.getElementById('copyLocBtn')?.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(food.location);
              toast('Pickup location copied to clipboard.', 'success');
            } catch {
              toast('Could not copy automatically.', 'warning');
            }
          });
        } else {
          locTools.innerHTML = '';
        }
      }
      document.getElementById('modalFoodDesc').textContent = meta.cleanDesc || 'No extra description provided.';

      const user = window.HubUI?.currentUser || (await window.HubUI?.syncSessionUser());
      const reqPhoneEl = document.getElementById('reqPhone');
      if (reqPhoneEl && user?.phone && !reqPhoneEl.value) {
        reqPhoneEl.value = user.phone;
      }

      const submitBtn = document.getElementById('modalSubmitReqBtn');
      const alreadyRequested = activeRequestedIds.has(String(food.id));
      const isCollected = collectedDonationIds.has(String(food.id));
      const isOwnDonation = Boolean(
        currentUserEmail && extractDonorEmail(food) === currentUserEmail
      );
      if (submitBtn) {
        if (meta.audience === 'NGOs Only' && user?.account_type !== 'ngo') {
          submitBtn.disabled = true;
          submitBtn.textContent = 'NGOs Only Listing';
        } else if (isOwnDonation) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Your Own Donation';
        } else if (isCollected) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Already Collected';
        } else if (expiry.isExpired) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Listing Expired';
        } else {
          submitBtn.disabled = alreadyRequested;
          submitBtn.textContent = alreadyRequested ? 'Already Requested' : 'Submit Pickup Request';
        }
      }

      const shareBtn = document.getElementById('shareFoodModalBtn');
      if (shareBtn) {
        shareBtn.onclick = async () => {
          const shareUrl = `${window.location.href.split('?')[0]}?id=${encodeURIComponent(food.id)}`;
          try {
            await navigator.clipboard.writeText(shareUrl);
            toast('Shareable listing link copied.', 'success');
          } catch {
            toast('Copy link from your address bar to share.', 'info');
          }
        };
      }

      modal.classList.add('is-open');
    };

    if (closeBtn) closeBtn.addEventListener('click', closeFoodModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeFoodModal);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeFoodModal();
      });
    }

    if (reqForm) {
      reqForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!selectedDonation || typeof supabaseClient === 'undefined') return;

        const user = window.HubUI?.currentUser || (await window.HubUI?.syncSessionUser());
        if (!user) {
          toast('Please sign in to submit a pickup request.', 'warning', 'Sign In Required');
          setTimeout(() => {
            window.location.href = 'login.html';
          }, 900);
          return;
        }

        const phone = document.getElementById('reqPhone').value.trim();
        const portions = document.getElementById('reqPortions').value.trim();
        const note = document.getElementById('reqNote').value.trim();
        const submitBtn = document.getElementById('modalSubmitReqBtn');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';

        try {
          const donorMeta = parseDonationMeta(selectedDonation);
          const reqEmail = getUserEmail(user);
          const displayReqName =
            user.account_type === 'ngo'
              ? `${cleanName(user.org_name || user.name)} (NGO)`
              : cleanName(user.name);
          const requesterIdentity = reqEmail
            ? `${displayReqName} <${reqEmail}>`
            : displayReqName;
          const donorIdentity = donorMeta.donorEmail
            ? `${cleanName(selectedDonation.donor_name)} <${donorMeta.donorEmail}>`
            : cleanName(selectedDonation.donor_name);

          const { data: inserted, error } = await supabaseClient
            .from('food_requests')
            .insert([
              {
                donation_id: selectedDonation.id,
                food_name: selectedDonation.food_name,
                requester_name: requesterIdentity,
                requester_phone: phone,
                donor_name: donorIdentity,
                status: 'Pending'
              }
            ])
            .select()
            .single();

          if (error) {
            toast(`Request failed: ${error.message}`, 'error');
            return;
          }

          if (inserted?.id && (note || portions)) {
            const msgParts = [];
            if (portions) msgParts.push(`Requested: ${portions}`);
            if (note) msgParts.push(note);
            addChatMessage(inserted.id, cleanName(user.name), msgParts.join(' — '));
          }

          activeRequestedIds.add(String(selectedDonation.id));
          toast(`Request sent to ${cleanName(selectedDonation.donor_name) || 'donor'}. Track it on Requests.`, 'success', 'Request Sent');
          reqForm.reset();
          closeFoodModal();
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit Pickup Request';
        }
      });
    }

    const render = () => {
      const q = (searchInput?.value || '').trim().toLowerCase();
      const cat = categorySelect?.value || 'All';
      const diet = dietaryFilter?.value || 'All';
      const urgency = urgencyFilter?.value || 'Active';
      const sort = sortFilter?.value || 'newest';

      let list = allDonations.filter((food) => {
        const meta = parseDonationMeta(food);
        const exp = getExpiryInfo(food.available_until);
        const isCollected = collectedDonationIds.has(String(food.id));
        const isOwn = Boolean(
          currentUserEmail && extractDonorEmail(food) === currentUserEmail
        );

        if (isOwn || meta.audience === 'NGOs Only') return false;

        const matchSearch =
          !q ||
          (food.food_name || '').toLowerCase().includes(q) ||
          (food.location || '').toLowerCase().includes(q) ||
          cleanName(food.donor_name).toLowerCase().includes(q);

        const matchCat = cat === 'All' || food.category === cat;
        const matchDiet = diet === 'All' || meta.dietary.toLowerCase() === diet.toLowerCase();
        const matchUrgency =
          urgency === 'All' ||
          (urgency === 'Active' && !exp.isExpired && !isCollected) ||
          (urgency === 'Expiring' && exp.isExpiringSoon && !isCollected);

        return matchSearch && matchCat && matchDiet && matchUrgency;
      });

      if (sort === 'expiring') {
        list.sort((a, b) => getExpiryInfo(a.available_until).msLeft - getExpiryInfo(b.available_until).msLeft);
      } else if (sort === 'title') {
        list.sort((a, b) => (a.food_name || '').localeCompare(b.food_name || ''));
      } else {
        list.sort((a, b) => (b.id || 0) - (a.id || 0));
      }

      foodGrid.innerHTML = '';
      if (foodCount) foodCount.textContent = `${list.length} listing${list.length === 1 ? '' : 's'} shown`;

      if (list.length === 0) {
        if (emptyState) emptyState.style.display = 'block';
        return;
      }
      if (emptyState) emptyState.style.display = 'none';

      list.forEach((food) =>
        foodGrid.appendChild(
          renderFoodCardElement(food, {
            onInspect: openFoodModal,
            isCollected: collectedDonationIds.has(String(food.id))
          })
        )
      );
    };

    if (categoryPills) {
      categoryPills.querySelectorAll('[data-category]').forEach((btn) => {
        btn.addEventListener('click', () => {
          categoryPills.querySelectorAll('.pill-btn').forEach((p) => p.classList.remove('is-active'));
          btn.classList.add('is-active');
          if (categorySelect) categorySelect.value = btn.dataset.category;
          render();
        });
      });
    }

    [searchInput, dietaryFilter, urgencyFilter, sortFilter].forEach((el) => {
      if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', render);
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        if (categorySelect) categorySelect.value = 'All';
        if (dietaryFilter) dietaryFilter.value = 'All';
        if (urgencyFilter) urgencyFilter.value = 'Active';
        if (categoryPills) {
          categoryPills.querySelectorAll('.pill-btn').forEach((p) =>
            p.classList.toggle('is-active', p.dataset.category === 'All')
          );
        }
        render();
      });
    }

    (async () => {
      if (typeof supabaseClient === 'undefined') return;
      const { data, error } = await supabaseClient.from('food_donations').select('*').order('id', { ascending: false });
      if (error) {
        toast(`Could not load donations: ${error.message}`, 'error');
        foodGrid.innerHTML = '';
        if (emptyState) emptyState.style.display = 'block';
        return;
      }
      allDonations = data || [];

      const [{ data: reqs }, user] = await Promise.all([
        supabaseClient.from('food_requests').select('donation_id, requester_name, status'),
        window.HubUI?.currentUser ? Promise.resolve(window.HubUI.currentUser) : window.HubUI?.syncSessionUser()
      ]);

      const myEmail = getUserEmail(user);
      currentUserEmail = myEmail;
      collectedDonationIds.clear();
      activeRequestedIds.clear();

      (reqs || []).forEach((r) => {
        if (r.donation_id == null) return;
        if (r.status === 'Collected') {
          collectedDonationIds.add(String(r.donation_id));
        }
        if (
          myEmail &&
          extractEmail(r.requester_name) === myEmail &&
          ['Pending', 'Accepted', 'Ready for Pickup'].includes(r.status || 'Pending')
        ) {
          activeRequestedIds.add(String(r.donation_id));
        }
      });

      render();

      const sharedId = new URLSearchParams(window.location.search).get('id');
      if (sharedId) {
        const target = allDonations.find((d) => String(d.id) === String(sharedId));
        if (target) openFoodModal(target);
      }
    })();
  }

  /* ========================================================================
     4. REQUESTS, STATUS TIMELINE, PIN HANDOVER & PICKUP NOTES
     ======================================================================== */
  function getChatMessages(requestId) {
    try {
      return JSON.parse(localStorage.getItem(`fwh_chat_${requestId}`) || '[]');
    } catch {
      return [];
    }
  }

  function addChatMessage(requestId, sender, text) {
    const msgs = getChatMessages(requestId);
    msgs.push({
      sender,
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    localStorage.setItem(`fwh_chat_${requestId}`, JSON.stringify(msgs));
  }

  function initRequestsPage() {
    const grid = document.getElementById('requestsGrid');
    const noRequests = document.getElementById('noRequests');
    if (!grid || !noRequests) return;

    const roleTabs = document.getElementById('requestRoleTabs');
    const statusFilter = document.getElementById('requestStatusFilter');
    let activeRole = 'all';
    let allUserRequests = [];
    let currentUser = null;

    // Chat Modal
    const chatModal = document.getElementById('pickupChatModal');
    const chatThread = document.getElementById('chatThread');
    const chatForm = document.getElementById('chatForm');
    const chatInput = document.getElementById('chatInput');
    let activeChatReqId = null;

    const renderChat = () => {
      if (!chatThread || !activeChatReqId) return;
      const msgs = getChatMessages(activeChatReqId);
      if (msgs.length === 0) {
        chatThread.innerHTML = '<p style="font-size:13px;color:var(--text-muted);text-align:center;padding:24px 0;">No pickup notes yet. Share your estimated arrival or landmark below.</p>';
        return;
      }
      const myName = (currentUser?.name || '').toLowerCase();
      chatThread.innerHTML = msgs
        .map(
          (m) => `
          <div class="chat-bubble ${(m.sender || '').toLowerCase() === myName ? 'is-mine' : ''}">
            <div style="font-weight:700;font-size:11.5px;margin-bottom:2px;">${esc(m.sender)}</div>
            <div>${esc(m.text)}</div>
            <div class="chat-meta">${esc(m.time)}</div>
          </div>
        `
        )
        .join('');
      chatThread.scrollTop = chatThread.scrollHeight;
    };

    if (chatForm) {
      chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = chatInput.value.trim();
        if (!text || !activeChatReqId || !currentUser) return;
        addChatMessage(activeChatReqId, currentUser.name, text);
        chatInput.value = '';
        renderChat();
      });
    }
    document.getElementById('closeChatModalBtn')?.addEventListener('click', () => chatModal?.classList.remove('is-open'));
    chatModal?.addEventListener('click', (e) => {
      if (e.target === chatModal) chatModal.classList.remove('is-open');
    });

    // PIN Verification Modal
    const pinModal = document.getElementById('pinVerifyModal');
    const pinForm = document.getElementById('pinVerifyForm');
    const pinInput = document.getElementById('pinVerifyInput');
    let activePinRequest = null;

    const closePinModal = () => {
      pinModal?.classList.remove('is-open');
      if (pinInput) pinInput.value = '';
      activePinRequest = null;
    };
    document.getElementById('closePinModalBtn')?.addEventListener('click', closePinModal);
    document.getElementById('cancelPinModalBtn')?.addEventListener('click', closePinModal);

    if (pinForm) {
      pinForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!activePinRequest) return;
        const entered = pinInput.value.trim();
        const expected = computePickupPin(activePinRequest);
        if (entered !== expected) {
          toast('That 4-digit PIN does not match the recipient’s pickup code.', 'error', 'Incorrect PIN');
          return;
        }
        const ok = await updateStatus(activePinRequest.id, 'Collected');
        if (ok) {
          toast('Handover verified! Marked as Collected.', 'success', 'Pickup Complete');
          closePinModal();
        }
      });
    }

    async function updateStatus(requestId, newStatus) {
      const { error } = await supabaseClient
        .from('food_requests')
        .update({ status: newStatus })
        .eq('id', requestId);
      if (error) {
        toast(`Could not update request: ${error.message}`, 'error');
        return false;
      }
      toast(`Request updated to ${newStatus}.`, 'success');
      await loadRequests();
      return true;
    }

    function buildTimelineHtml(status) {
      const steps = ['Pending', 'Accepted', 'Ready for Pickup', 'Collected'];
      if (status === 'Rejected' || status === 'Cancelled') {
        return `<div class="inline-banner is-visible is-error" style="margin-top:0;">This request was ${esc(status.toLowerCase())}.</div>`;
      }
      const idx = Math.max(0, steps.indexOf(status));
      return `
        <div class="status-timeline" aria-label="Collection progress">
          ${steps
            .map((step, i) => {
              const cls = i < idx || status === 'Collected' ? 'is-done' : i === idx ? 'is-current' : '';
              return `<div class="timeline-step ${cls}"><span class="timeline-dot">${i < idx || status === 'Collected' ? '✓' : i + 1}</span><span>${esc(step)}</span></div>`;
            })
            .join('')}
        </div>
      `;
    }

    function renderRequests() {
      const statusVal = statusFilter?.value || 'All';
      const myEmail = getUserEmail(currentUser);

      const filtered = allUserRequests.filter((req) => {
        const isDonor = Boolean(myEmail && extractEmail(req.donor_name) === myEmail);
        const isRequester = Boolean(myEmail && extractEmail(req.requester_name) === myEmail);
        const matchRole =
          activeRole === 'all' ||
          (activeRole === 'incoming' && isDonor) ||
          (activeRole === 'outgoing' && isRequester);

        const st = req.status || 'Pending';
        const matchStatus =
          statusVal === 'All' ||
          (statusVal === 'Rejected' ? st === 'Rejected' || st === 'Cancelled' : st === statusVal);

        return matchRole && matchStatus;
      });

      grid.innerHTML = '';
      if (filtered.length === 0) {
        noRequests.style.display = 'block';
        return;
      }
      noRequests.style.display = 'none';

      filtered.forEach((req) => {
        const status = req.status || 'Pending';
        const isDonor = Boolean(myEmail && extractEmail(req.donor_name) === myEmail);
        const isRequester = Boolean(myEmail && extractEmail(req.requester_name) === myEmail);
        const showPinDigits = !isDonor || isRequester;
        const badgeCls =
          status === 'Collected' || status === 'Accepted'
            ? 'badge-green'
            : status === 'Ready for Pickup' || status === 'Pending'
              ? 'badge-amber'
              : 'badge-danger';

        const pinCode = computePickupPin(req);
        const showPin = status === 'Accepted' || status === 'Ready for Pickup';

        const card = document.createElement('article');
        card.className = 'request-card';

        let actionsHtml = '';
        if (isDonor && status === 'Pending') {
          actionsHtml += `<button type="button" class="primary-btn btn-sm" data-action="accept">Accept Request</button>`;
          actionsHtml += `<button type="button" class="danger-btn btn-sm" data-action="reject">Decline</button>`;
        } else if (isDonor && status === 'Accepted') {
          actionsHtml += `<button type="button" class="secondary-btn btn-sm" data-action="ready">Mark Ready for Pickup</button>`;
          actionsHtml += `<button type="button" class="primary-btn btn-sm" data-action="verify-pin">Verify PIN &amp; Complete</button>`;
        } else if (isDonor && status === 'Ready for Pickup') {
          actionsHtml += `<button type="button" class="primary-btn btn-sm" data-action="verify-pin">Verify PIN &amp; Complete</button>`;
        } else if (!isDonor && status === 'Pending') {
          actionsHtml += `<button type="button" class="danger-btn btn-sm" data-action="cancel">Cancel Request</button>`;
        }

        if (status !== 'Rejected' && status !== 'Cancelled') {
          actionsHtml += `<button type="button" class="ghost-btn btn-sm" data-action="chat">${icon('messageSquare')} Pickup Notes</button>`;
        }

        card.innerHTML = `
          <div class="request-card-top">
            <div>
              <span class="badge badge-neutral" style="margin-bottom:6px;">${isDonor ? 'Incoming Donation Request' : 'Your Pickup Request'}</span>
              <h3>${esc(req.food_name || 'Surplus Food')}</h3>
            </div>
            <span class="badge ${badgeCls}">${esc(status)}</span>
          </div>

          ${buildTimelineHtml(status)}

          <div class="food-meta-list">
            <div class="food-meta-item">${icon('user')}<span><strong>Requester:</strong> ${esc(cleanName(req.requester_name) || 'Unknown')} &middot; <strong>Donor:</strong> ${esc(cleanName(req.donor_name) || 'Unknown')}</span></div>
            <div class="food-meta-item">${icon('phone')}<span><strong>Contact:</strong> ${esc(req.requester_phone || 'Not provided')}</span></div>
          </div>

          ${
            showPin
              ? `<div class="pin-box">
                   <div>
                     <strong style="display:block;font-size:12.5px;">Handover PIN</strong>
                     <span style="font-size:12px;color:var(--text-secondary);">${
                       showPinDigits
                         ? (isDonor ? 'Your test request PIN (recipient shares this at pickup)' : 'Show this code to the donor at pickup')
                         : 'Ask the recipient for the 4-digit code shown on their Requests page'
                     }</span>
                   </div>
                   ${showPinDigits ? `<span class="pin-digits">${esc(pinCode)}</span>` : `<span class="badge badge-neutral">4-digit PIN required</span>`}
                 </div>`
              : ''
          }

          <div class="request-actions">${actionsHtml}</div>
        `;

        card.querySelector('[data-action="accept"]')?.addEventListener('click', () => updateStatus(req.id, 'Accepted'));
        card.querySelector('[data-action="ready"]')?.addEventListener('click', () => updateStatus(req.id, 'Ready for Pickup'));
        card.querySelector('[data-action="reject"]')?.addEventListener('click', async () => {
          const ok = await confirmModal({
            title: 'Decline Request',
            message: `Decline ${cleanName(req.requester_name)}'s request for ${req.food_name}?`,
            confirmText: 'Decline',
            variant: 'danger'
          });
          if (ok) updateStatus(req.id, 'Rejected');
        });
        card.querySelector('[data-action="cancel"]')?.addEventListener('click', async () => {
          const ok = await confirmModal({
            title: 'Cancel Pickup Request',
            message: `Cancel your request for ${req.food_name}?`,
            confirmText: 'Cancel Request',
            variant: 'danger'
          });
          if (ok) updateStatus(req.id, 'Cancelled');
        });
        card.querySelector('[data-action="verify-pin"]')?.addEventListener('click', () => {
          activePinRequest = req;
          pinModal?.classList.add('is-open');
          pinInput?.focus();
        });
        card.querySelector('[data-action="chat"]')?.addEventListener('click', async () => {
          activeChatReqId = req.id;
          document.getElementById('chatModalTitle').textContent = `Notes: ${req.food_name || 'Pickup'}`;
          const contactBar = document.getElementById('chatContactActions');
          if (contactBar) {
            contactBar.innerHTML = '';
            let contactPhone = isDonor ? req.requester_phone : '';
            if (!isDonor && ['Accepted', 'Ready for Pickup', 'Collected'].includes(status) && req.donation_id != null) {
              try {
                const { data: donRow } = await supabaseClient
                  .from('food_donations')
                  .select('phone')
                  .eq('id', req.donation_id)
                  .single();
                if (donRow?.phone) contactPhone = donRow.phone;
              } catch {
                // Ignore if unavailable
              }
            }
            const cleanDigits = String(contactPhone || '').replace(/[^\d]/g, '');
            if (contactPhone && cleanDigits.length >= 7) {
              const waText = encodeURIComponent(`Hi! Coordinating pickup for "${req.food_name || 'food donation'}" on FoodWaste Hub.`);
              contactBar.innerHTML = `
                <a href="tel:${esc(String(contactPhone).replace(/[^\d+]/g, ''))}" class="secondary-btn btn-sm">${icon('phone')} Call ${isDonor ? 'Requester' : 'Donor'}</a>
                <a href="https://wa.me/${esc(cleanDigits)}?text=${waText}" target="_blank" rel="noopener noreferrer" class="primary-btn btn-sm">${icon('messageSquare')} WhatsApp</a>
              `;
            } else {
              contactBar.innerHTML = `<span style="font-size:12.5px;color:var(--text-muted);">${isDonor ? 'No phone provided by requester.' : 'Donor phone unlocks once your request is Accepted.'}</span>`;
            }
          }
          renderChat();
          chatModal?.classList.add('is-open');
        });

        grid.appendChild(card);
      });
    }

    async function loadRequests() {
      currentUser = window.HubUI?.currentUser || (await window.HubUI?.syncSessionUser());
      if (!currentUser) {
        allUserRequests = [];
        noRequests.style.display = 'block';
        document.getElementById('noRequestsDesc').textContent = 'Sign in to view incoming and outgoing food pickup requests.';
        return;
      }

      const { data, error } = await supabaseClient.from('food_requests').select('*').order('id', { ascending: false });
      if (error) {
        toast(`Unable to load requests: ${error.message}`, 'error');
        return;
      }

      const myEmail = getUserEmail(currentUser);
      allUserRequests = (data || []).filter(
        (r) =>
          Boolean(
            myEmail &&
              (extractEmail(r.donor_name) === myEmail ||
                extractEmail(r.requester_name) === myEmail)
          )
      );
      renderRequests();
    }

    if (roleTabs) {
      roleTabs.querySelectorAll('[data-role]').forEach((btn) => {
        btn.addEventListener('click', () => {
          roleTabs.querySelectorAll('.pill-btn').forEach((p) => p.classList.remove('is-active'));
          btn.classList.add('is-active');
          activeRole = btn.dataset.role;
          renderRequests();
        });
      });
    }
    statusFilter?.addEventListener('change', renderRequests);
    document.getElementById('refreshRequestsBtn')?.addEventListener('click', async () => {
      await loadRequests();
      toast('Requests refreshed.', 'info');
    });

    try {
      supabaseClient
        .channel('fwh-requests-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'food_requests' }, () => {
          loadRequests();
        })
        .subscribe();
    } catch {
      // Realtime optional
    }

    loadRequests();
  }

  /* ========================================================================
     5. DASHBOARD PAGE
     ======================================================================== */
  async function initDashboardPage() {
    const dashName = document.getElementById('dashboardName');
    const donationCountEl = document.getElementById('donationCount');
    if (!dashName || !donationCountEl) return;

    const user = window.HubUI?.currentUser || (await window.HubUI?.syncSessionUser());
    if (!user) {
      dashName.textContent = 'Guest';
      document.getElementById('myDonationsList').innerHTML = '<p style="color:var(--text-muted);font-size:14px;">Please <a href="login.html" style="color:var(--accent);font-weight:700;">sign in</a> to view your personal activity.</p>';
      document.getElementById('recentRequestsList').innerHTML = '';
      return;
    }

    dashName.textContent = user.name;
    const myEmail = getUserEmail(user);

    const [{ data: allDon }, { data: allReq }] = await Promise.all([
      supabaseClient.from('food_donations').select('*').order('id', { ascending: false }),
      supabaseClient.from('food_requests').select('*').order('id', { ascending: false })
    ]);

    const myDon = (allDon || []).filter((d) => Boolean(myEmail && extractDonorEmail(d) === myEmail));
    const myReq = (allReq || []).filter(
      (r) =>
        Boolean(
          myEmail &&
            (extractEmail(r.requester_name) === myEmail ||
              extractEmail(r.donor_name) === myEmail)
        )
    );

    let meals = 0;
    myDon.forEach((d) => {
      meals += parseMealsCount(d.quantity);
    });
    const co2 = Math.round(meals * 0.45 * 2.5);

    donationCountEl.textContent = myDon.length;
    document.getElementById('requestCount').textContent = myReq.length;
    document.getElementById('impactCount').textContent = meals;
    const co2El = document.getElementById('co2Count');
    if (co2El) co2El.textContent = `${co2} kg`;

    const collected = myReq.filter((r) => r.status === 'Collected').length;
    const badgesEl = document.getElementById('dashboardBadges');
    if (badgesEl) {
      const badges = [
        { label: 'First Share', earned: myDon.length >= 1 },
        { label: '5+ Meals Rescued', earned: meals >= 5 },
        { label: 'Verified Handover', earned: collected >= 1 },
        { label: 'Zero-Waste Champion', earned: myDon.length >= 3 || meals >= 25 }
      ];
      badgesEl.innerHTML = badges
        .map((b) => `<span class="milestone-chip ${b.earned ? 'is-earned' : ''}">${icon('award')} ${esc(b.label)}</span>`)
        .join('');
    }

    const collectedIds = new Set(
      (allReq || [])
        .filter((r) => r.status === 'Collected' && r.donation_id != null)
        .map((r) => String(r.donation_id))
    );

    const donListEl = document.getElementById('myDonationsList');
    if (myDon.length === 0) {
      donListEl.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">You have not listed any food donations yet.</p>';
    } else {
      donListEl.innerHTML = '';
      myDon.slice(0, 6).forEach((d) => {
        const exp = getExpiryInfo(d.available_until);
        const isCollected = collectedIds.has(String(d.id));
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:12px;background:var(--surface-raised);border:1px solid var(--border);';
        row.innerHTML = `
          <div style="min-width:0;flex:1 1 160px;">
            <strong style="display:block;font-size:14px;">${esc(d.food_name)}</strong>
            <span class="don-expiry-label" style="font-size:12.5px;color:var(--text-muted);">${esc(d.quantity)} &middot; ${isCollected ? 'Collected' : esc(exp.label)}</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${isCollected ? '<span class="badge badge-green">Collected</span>' : '<button type="button" class="ghost-btn btn-sm" data-edit-qty>Edit Qty</button><button type="button" class="secondary-btn btn-sm" data-extend-don>Extend +6h</button>'}
            <button type="button" class="danger-btn btn-sm" data-remove-don>Remove</button>
          </div>
          <div class="qty-inline-editor" style="display:none;width:100%;gap:8px;align-items:center;padding-top:6px;">
            <input type="text" class="qty-inline-input" value="${esc(d.quantity || '')}" placeholder="Updated quantity" style="flex:1;min-width:140px;padding:8px 10px;">
            <button type="button" class="primary-btn btn-sm" data-save-qty>Save</button>
            <button type="button" class="ghost-btn btn-sm" data-cancel-qty>Cancel</button>
          </div>
        `;
        const editorEl = row.querySelector('.qty-inline-editor');
        row.querySelector('[data-edit-qty]')?.addEventListener('click', () => {
          editorEl.style.display = 'flex';
          row.querySelector('.qty-inline-input').focus();
        });
        row.querySelector('[data-cancel-qty]')?.addEventListener('click', () => {
          editorEl.style.display = 'none';
        });
        row.querySelector('[data-save-qty]')?.addEventListener('click', async () => {
          const nextQty = row.querySelector('.qty-inline-input').value.trim();
          if (!nextQty) return;
          const { error } = await supabaseClient
            .from('food_donations')
            .update({ quantity: nextQty })
            .eq('id', d.id);
          if (error) {
            toast(`Could not update quantity: ${error.message}`, 'error');
            return;
          }
          d.quantity = nextQty;
          const nextExp = getExpiryInfo(d.available_until);
          row.querySelector('.don-expiry-label').textContent = `${d.quantity} · ${nextExp.label}`;
          editorEl.style.display = 'none';
          toast('Donation quantity updated.', 'success');
        });
        row.querySelector('[data-extend-don]')?.addEventListener('click', async () => {
          const baseTime = d.available_until && new Date(d.available_until).getTime() > Date.now()
            ? new Date(d.available_until).getTime()
            : Date.now();
          const nextDt = new Date(baseTime + 6 * 3600 * 1000);
          const nextIso = new Date(nextDt.getTime() - nextDt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
          const { error } = await supabaseClient
            .from('food_donations')
            .update({ available_until: nextIso })
            .eq('id', d.id);
          if (error) {
            toast(`Could not extend deadline: ${error.message}`, 'error');
            return;
          }
          d.available_until = nextIso;
          const nextExp = getExpiryInfo(nextIso);
          row.querySelector('.don-expiry-label').textContent = `${d.quantity} · ${nextExp.label}`;
          toast('Pickup deadline extended by 6 hours.', 'success');
        });
        row.querySelector('[data-remove-don]').addEventListener('click', async () => {
          const ok = await confirmModal({
            title: 'Remove Donation',
            message: `Remove "${d.food_name}" from public listings?`,
            confirmText: 'Remove',
            variant: 'danger'
          });
          if (!ok) return;
          const { error } = await supabaseClient.from('food_donations').delete().eq('id', d.id);
          if (error) {
            toast(`Delete failed: ${error.message}`, 'error');
          } else {
            toast('Donation removed.', 'success');
            row.remove();
          }
        });
        donListEl.appendChild(row);
      });
    }

    const reqListEl = document.getElementById('recentRequestsList');
    if (myReq.length === 0) {
      reqListEl.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">No pickup requests yet.</p>';
    } else {
      reqListEl.innerHTML = myReq
        .slice(0, 6)
        .map(
          (r) => `
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 12px;padding:12px 14px;border-radius:12px;background:var(--surface-raised);border:1px solid var(--border);">
            <div style="min-width:0;flex:1 1 160px;">
              <strong style="display:block;font-size:14px;">${esc(r.food_name)}</strong>
              <span style="font-size:12.5px;color:var(--text-muted);">${esc(cleanName(r.requester_name))} &rarr; ${esc(cleanName(r.donor_name))}</span>
            </div>
            <span class="badge badge-neutral">${esc(r.status || 'Pending')}</span>
          </div>
        `
        )
        .join('');
    }
  }

  /* ========================================================================
     6. IMPACT & ANALYTICS PAGE (REAL SUPABASE + SVG CHARTS)
     ======================================================================== */
  async function initImpactPage() {
    const donEl = document.getElementById('impactDonations');
    if (!donEl || typeof supabaseClient === 'undefined') return;

    try {
      const [{ data: donations }, { data: requests }] = await Promise.all([
        supabaseClient.from('food_donations').select('*'),
        supabaseClient.from('food_requests').select('*')
      ]);

      const allDon = donations || [];
      const allReq = requests || [];
      let meals = 0;
      const contributors = new Set();
      const catCounts = {};

      allDon.forEach((d) => {
        meals += parseMealsCount(d.quantity);
        const donKey = extractDonorEmail(d) || cleanName(d.donor_name).toLowerCase();
        if (donKey) contributors.add(donKey);
        const cat = d.category || 'Other';
        catCounts[cat] = (catCounts[cat] || 0) + 1;
      });
      allReq.forEach((r) => {
        const reqKey = extractEmail(r.requester_name) || cleanName(r.requester_name).toLowerCase();
        if (reqKey) contributors.add(reqKey);
      });

      const collected = allReq.filter((r) => r.status === 'Collected').length;
      const kg = Math.round(meals * 0.45);
      const co2 = Math.round(kg * 2.5);

      donEl.textContent = allDon.length.toLocaleString();
      document.getElementById('impactRequests').textContent = allReq.length.toLocaleString();
      document.getElementById('impactMeals').textContent = meals.toLocaleString();
      document.getElementById('impactKg').textContent = `${kg.toLocaleString()} kg`;
      document.getElementById('impactCo2').textContent = `${co2.toLocaleString()} kg`;
      document.getElementById('impactCollected').textContent = collected.toLocaleString();
      document.getElementById('impactPeople').textContent = contributors.size.toLocaleString();

      // Category breakdown horizontal chart
      const catChart = document.getElementById('categoryBreakdownChart');
      if (catChart) {
        const entries = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
        const maxVal = Math.max(1, ...entries.map((e) => e[1]));
        if (entries.length === 0) {
          catChart.innerHTML = '<p style="color:var(--text-muted);font-size:14px;">No donation category data available yet.</p>';
        } else {
          catChart.innerHTML = entries
            .map(
              ([cat, count]) => `
              <div class="bar-row">
                <span style="font-weight:600;">${esc(cat)}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${Math.round((count / maxVal) * 100)}%"></div></div>
                <span style="text-align:right;font-weight:700;">${count}</span>
              </div>
            `
            )
            .join('');
        }
      }

      // Monthly SVG bar chart
      const trendEl = document.getElementById('monthlyTrendChart');
      if (trendEl) {
        const months = [];
        const now = new Date();
        for (let i = 5; i >= 0; i -= 1) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          months.push({
            key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
            label: d.toLocaleString(undefined, { month: 'short' }),
            count: 0
          });
        }
        allDon.forEach((d) => {
          const rawDate = d.created_at || d.prepared_date;
          if (!rawDate) return;
          const dt = new Date(rawDate);
          if (Number.isNaN(dt.getTime())) return;
          const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
          const m = months.find((x) => x.key === k);
          if (m) m.count += 1;
        });

        const maxM = Math.max(1, ...months.map((m) => m.count));
        const w = 460;
        const h = 190;
        const barW = 42;
        const gap = (w - 40 - months.length * barW) / (months.length - 1);

        const barsSvg = months
          .map((m, idx) => {
            const x = 20 + idx * (barW + gap);
            const barH = Math.max(8, Math.round((m.count / maxM) * 120));
            const y = 148 - barH;
            return `
              <g>
                <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="8" fill="var(--accent)" opacity="0.88" />
                <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" fill="var(--text-primary)" font-size="11" font-weight="700">${m.count}</text>
                <text x="${x + barW / 2}" y="172" text-anchor="middle" fill="var(--text-muted)" font-size="11.5">${esc(m.label)}</text>
              </g>
            `;
          })
          .join('');

        trendEl.innerHTML = `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;" role="img" aria-label="Monthly donations chart">${barsSvg}</svg>`;
      }

      const copyImpactBtn = document.getElementById('copyImpactBtn');
      if (copyImpactBtn) {
        copyImpactBtn.addEventListener('click', async () => {
          const summary = [
            'FoodWaste Hub — Community Impact Summary',
            `Total Donations: ${allDon.length}`,
            `Total Requests: ${allReq.length}`,
            `Completed Collections: ${collected}`,
            `Estimated Meals Shared: ${meals}`,
            `Estimated Food Diverted: ${kg} kg`,
            `Estimated CO2e Avoided: ${co2} kg`
          ].join('\n');
          try {
            await navigator.clipboard.writeText(summary);
            toast('Impact summary copied to clipboard.', 'success');
          } catch {
            toast('Unable to copy summary automatically.', 'warning');
          }
        });
      }
    } catch (err) {
      console.error('Impact load error:', err);
    }
  }

  /* ========================================================================
     7. AUTH (LOGIN, REGISTER, PROFILE, LOGOUT)
     ======================================================================== */
  function initAuthPages(user) {
    // Password show/hide toggles
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.togglePassword);
        if (!input) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.innerHTML = icon(showing ? 'eye' : 'eyeOff');
      });
    });

    // Login Form & Password Recovery Completion
    const loginForm = document.getElementById('loginForm');
    const resetForm = document.getElementById('resetPasswordForm');
    const forgotBtn = document.getElementById('forgotPasswordBtn');

    if (resetForm && typeof supabaseClient !== 'undefined') {
      if (recoveryLinkError) {
        setInlineBanner(document.getElementById('loginMessage'), recoveryLinkError, 'error');
      } else if (recoveryModeActive) {
        activateRecoveryUi();
      }

      if (initialQueryParams.get('code')) {
        supabaseClient.auth.exchangeCodeForSession(initialQueryParams.get('code')).then(({ error }) => {
          if (!error) activateRecoveryUi();
        });
      } else if (initialQueryParams.get('token_hash') && initialQueryParams.get('type') === 'recovery') {
        supabaseClient.auth
          .verifyOtp({ token_hash: initialQueryParams.get('token_hash'), type: 'recovery' })
          .then(({ error }) => {
            if (!error) activateRecoveryUi();
          });
      }

      resetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newPassword = document.getElementById('newRecoveryPassword')?.value || '';
        const msgEl = document.getElementById('loginMessage');
        const saveBtn = document.getElementById('saveRecoveryBtn');
        if (newPassword.length < 6) {
          setInlineBanner(msgEl, 'New password must be at least 6 characters.', 'error');
          return;
        }
        saveBtn.disabled = true;
        try {
          const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
          if (error) {
            setInlineBanner(msgEl, error.message, 'error');
            return;
          }
          setInlineBanner(msgEl, 'Password updated! You can now sign in with your new password.', 'success');
          toast('Password updated successfully.', 'success');
          resetForm.reset();
          resetForm.style.display = 'none';
          if (loginForm) loginForm.style.display = 'block';
        } finally {
          saveBtn.disabled = false;
        }
      });
    }
    if (forgotBtn) {
      forgotBtn.addEventListener('click', async () => {
        const email = document.getElementById('loginEmail')?.value.trim();
        const msgEl = document.getElementById('loginMessage');
        if (!email) {
          setInlineBanner(msgEl, 'Enter your email address above first, then click Forgot password.', 'info');
          document.getElementById('loginEmail')?.focus();
          return;
        }
        try {
          const currentPageUrl = window.location.href.split('#')[0].split('?')[0];
          const redirectTo = currentPageUrl.startsWith('http') ? currentPageUrl : undefined;
          const { error } = await supabaseClient.auth.resetPasswordForEmail(
            email,
            redirectTo ? { redirectTo } : undefined
          );
          if (error) {
            setInlineBanner(msgEl, error.message, 'error');
            return;
          }
          setInlineBanner(msgEl, `Password reset instructions sent to ${email}.`, 'success');
          toast('Password reset email sent.', 'success');
        } catch (err) {
          setInlineBanner(msgEl, err.message || 'Could not send reset email.', 'error');
        }
      });
    }
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        const msgEl = document.getElementById('loginMessage');
        const btn = document.getElementById('loginSubmitBtn');

        btn.disabled = true;
        setInlineBanner(msgEl, 'Signing you in...', 'info');

        try {
          const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
          if (error) {
            setInlineBanner(msgEl, error.message, 'error');
            return;
          }

          let role = 'user';
          try {
            const { data: profile } = await supabaseClient
              .from('profiles')
              .select('role')
              .eq('id', data.user.id)
              .single();
            if (profile?.role) role = profile.role;
          } catch {
            // Continue with default user role
          }

          const meta = data.user.user_metadata || {};
          const accountType = meta.account_type || (meta.role_preference === 'NGO' ? 'ngo' : 'individual');
          const userObj = {
            id: data.user.id,
            email: data.user.email,
            name: meta.org_name || meta.full_name || email.split('@')[0],
            phone: meta.phone || '',
            neighborhood: meta.neighborhood || '',
            role_preference: meta.role_preference || (accountType === 'ngo' ? 'NGO' : 'Donor & Recipient'),
            dietary_pref: meta.dietary_pref || 'No preference',
            account_type: accountType,
            org_name: meta.org_name || '',
            ngo_reg_no: meta.ngo_reg_no || '',
            ngo_contact_person: meta.ngo_contact_person || '',
            ngo_capacity: meta.ngo_capacity || '',
            role
          };
          localStorage.setItem('foodWasteUser', JSON.stringify(userObj));
          localStorage.setItem('loggedIn', 'true');

          setInlineBanner(msgEl, 'Signed in successfully! Redirecting...', 'success');
          setTimeout(() => {
            window.location.href =
              role === 'admin' ? 'admin.html' : accountType === 'ngo' ? 'ngo-portal.html' : 'index.html';
          }, 650);
        } catch (err) {
          setInlineBanner(msgEl, err.message || 'Sign in failed.', 'error');
        } finally {
          btn.disabled = false;
        }
      });
    }

    // NGO Partner Register Form
    const ngoRegisterForm = document.getElementById('ngoRegisterForm');
    if (ngoRegisterForm) {
      ngoRegisterForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const orgName = document.getElementById('ngoOrgName').value.trim();
        const regNo = document.getElementById('ngoRegNo').value.trim();
        const contactPerson = document.getElementById('ngoContactPerson').value.trim();
        const phone = document.getElementById('ngoPhone').value.trim();
        const email = document.getElementById('ngoEmail').value.trim();
        const zone = document.getElementById('ngoZone').value.trim();
        const capacity = document.getElementById('ngoCapacity').value.trim();
        const password = document.getElementById('ngoPassword').value;
        const confirm = document.getElementById('ngoConfirmPassword').value;
        const msgEl = document.getElementById('ngoRegisterMessage');
        const btn = document.getElementById('ngoRegisterBtn');

        if (!orgName || !regNo || !contactPerson || !phone || !email || !zone) {
          setInlineBanner(msgEl, 'Please complete all required organization fields.', 'error');
          return;
        }
        if (password.length < 6) {
          setInlineBanner(msgEl, 'Password must be at least 6 characters.', 'error');
          return;
        }
        if (password !== confirm) {
          setInlineBanner(msgEl, 'Passwords do not match.', 'error');
          return;
        }

        btn.disabled = true;
        setInlineBanner(msgEl, 'Registering NGO organization account...', 'info');

        try {
          const redirectUrl = window.location.protocol.startsWith('http')
            ? new URL('login.html', window.location.href).href
            : undefined;

          const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
              data: {
                account_type: 'ngo',
                full_name: orgName,
                org_name: orgName,
                ngo_reg_no: regNo,
                ngo_contact_person: contactPerson,
                phone,
                neighborhood: zone,
                ngo_capacity: capacity || 'Community Dispatch',
                role_preference: 'NGO'
              },
              ...(redirectUrl ? { emailRedirectTo: redirectUrl } : {})
            }
          });

          if (error) {
            setInlineBanner(msgEl, error.message, 'error');
            return;
          }

          if (data.user) {
            setInlineBanner(
              msgEl,
              data.session
                ? 'NGO account created! Sign in to open your NGO Operations Hub.'
                : 'NGO registration submitted! Check your organization email to confirm your address.',
              'success'
            );
            ngoRegisterForm.reset();
          }
        } catch (err) {
          setInlineBanner(msgEl, err.message || 'NGO registration failed.', 'error');
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Register Form
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('registerName').value.trim();
        const email = document.getElementById('registerEmail').value.trim();
        const rolePref = document.getElementById('registerRolePref')?.value || 'Donor & Recipient';
        const password = document.getElementById('registerPassword').value;
        const confirm = document.getElementById('confirmPassword').value;
        const msgEl = document.getElementById('registerMessage');
        const btn = document.getElementById('registerSubmitBtn');

        if (password.length < 6) {
          setInlineBanner(msgEl, 'Password must be at least 6 characters.', 'error');
          return;
        }
        if (password !== confirm) {
          setInlineBanner(msgEl, 'Passwords do not match.', 'error');
          return;
        }

        btn.disabled = true;
        setInlineBanner(msgEl, 'Creating your account...', 'info');

        try {
          const redirectUrl = window.location.protocol.startsWith('http')
            ? new URL('login.html', window.location.href).href
            : undefined;

          const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
              data: { full_name: name, role_preference: rolePref },
              ...(redirectUrl ? { emailRedirectTo: redirectUrl } : {})
            }
          });

          if (error) {
            setInlineBanner(msgEl, error.message, 'error');
            return;
          }

          if (data.user) {
            setInlineBanner(
              msgEl,
              data.session
                ? 'Account created! You are ready to sign in.'
                : 'Account created! Check your email inbox to confirm your address.',
              'success'
            );
            registerForm.reset();
          }
        } catch (err) {
          setInlineBanner(msgEl, err.message || 'Registration failed.', 'error');
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Profile Page
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
      const nameEl = document.getElementById('profileName');
      const emailEl = document.getElementById('profileEmail');
      const phoneEl = document.getElementById('profilePhone');
      const hoodEl = document.getElementById('profileNeighborhood');
      const rolePrefEl = document.getElementById('profileRolePref');
      const dietEl = document.getElementById('profileDietaryPref');
      const roleBadgeEl = document.getElementById('profileRoleBadge');
      const msgEl = document.getElementById('profileMessage');

      if (user) {
        nameEl.value = user.name || '';
        emailEl.value = user.email || '';
        phoneEl.value = user.phone || '';
        hoodEl.value = user.neighborhood || '';
        if (rolePrefEl) rolePrefEl.value = user.role_preference || 'Donor & Recipient';
        if (dietEl) dietEl.value = user.dietary_pref || 'No preference';
        if (roleBadgeEl) roleBadgeEl.textContent = user.role === 'admin' ? 'Administrator' : user.role_preference || 'Member';

        const profileBadgesEl = document.getElementById('profileBadges');
        if (profileBadgesEl && typeof supabaseClient !== 'undefined') {
          (async () => {
            try {
              const myEmail = getUserEmail(user);
              const [{ data: dons }, { data: reqs }] = await Promise.all([
                supabaseClient.from('food_donations').select('donor_name, quantity, description'),
                supabaseClient.from('food_requests').select('donor_name, requester_name, status')
              ]);
              const myDon = (dons || []).filter((d) => Boolean(myEmail && extractDonorEmail(d) === myEmail));
              const myReq = (reqs || []).filter(
                (r) =>
                  Boolean(
                    myEmail &&
                      (extractEmail(r.donor_name) === myEmail ||
                        extractEmail(r.requester_name) === myEmail)
                  )
              );
              let meals = 0;
              myDon.forEach((d) => { meals += parseMealsCount(d.quantity); });
              const collected = myReq.filter((r) => r.status === 'Collected').length;
              const badges = [
                { label: 'First Share', earned: myDon.length >= 1 },
                { label: '5+ Meals Rescued', earned: meals >= 5 },
                { label: 'Verified Handover', earned: collected >= 1 },
                { label: 'Zero-Waste Champion', earned: myDon.length >= 3 || meals >= 25 }
              ];
              profileBadgesEl.innerHTML = badges
                .map((b) => `<span class="milestone-chip ${b.earned ? 'is-earned' : ''}">${icon('award')} ${esc(b.label)}</span>`)
                .join('');
            } catch {
              // Keep static chips on network error
            }
          })();
        }
      } else {
        setInlineBanner(msgEl, 'Sign in to edit and save your profile preferences.', 'info');
      }

      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const updated = {
          ...(user || {}),
          name: nameEl.value.trim(),
          email: emailEl.value.trim(),
          phone: phoneEl.value.trim(),
          neighborhood: hoodEl.value.trim(),
          role_preference: rolePrefEl.value,
          dietary_pref: dietEl.value
        };

        const btn = document.getElementById('profileSaveBtn');
        btn.disabled = true;
        try {
          if (typeof supabaseClient !== 'undefined') {
            await supabaseClient.auth.updateUser({
              data: {
                full_name: updated.name,
                phone: updated.phone,
                neighborhood: updated.neighborhood,
                role_preference: updated.role_preference,
                dietary_pref: updated.dietary_pref
              }
            });
          }
          localStorage.setItem('foodWasteUser', JSON.stringify(updated));
          toast('Profile preferences saved.', 'success');
          setInlineBanner(msgEl, 'Profile updated successfully.', 'success');
        } catch (err) {
          setInlineBanner(msgEl, err.message || 'Could not update profile.', 'error');
        } finally {
          btn.disabled = false;
        }
      });

      const passwordForm = document.getElementById('profilePasswordForm');
      if (passwordForm) {
        passwordForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const newPass = document.getElementById('profileNewPassword')?.value || '';
          const confirmPass = document.getElementById('profileConfirmPassword')?.value || '';
          const pwMsgEl = document.getElementById('profilePasswordMessage');
          const pwBtn = document.getElementById('profilePasswordBtn');

          if (!user) {
            setInlineBanner(pwMsgEl, 'Please sign in first to change your password.', 'error');
            return;
          }
          if (newPass.length < 6) {
            setInlineBanner(pwMsgEl, 'New password must be at least 6 characters.', 'error');
            return;
          }
          if (newPass !== confirmPass) {
            setInlineBanner(pwMsgEl, 'Passwords do not match.', 'error');
            return;
          }

          pwBtn.disabled = true;
          setInlineBanner(pwMsgEl, 'Updating password...', 'info');
          try {
            const { error } = await supabaseClient.auth.updateUser({ password: newPass });
            if (error) {
              setInlineBanner(pwMsgEl, error.message, 'error');
              return;
            }
            passwordForm.reset();
            setInlineBanner(pwMsgEl, 'Password updated successfully.', 'success');
            toast('Your password has been updated.', 'success');
          } catch (err) {
            setInlineBanner(pwMsgEl, err.message || 'Could not update password.', 'error');
          } finally {
            pwBtn.disabled = false;
          }
        });
      }
    }

    // Logout buttons (Profile & Admin)
    const handleLogout = async () => {
      try {
        if (typeof supabaseClient !== 'undefined') {
          await supabaseClient.auth.signOut();
        }
      } catch {
        // Proceed with local cleanup
      }
      localStorage.removeItem('loggedIn');
      localStorage.removeItem('foodWasteUser');
      toast('Signed out successfully.', 'success');
      setTimeout(() => {
        window.location.replace('login.html');
      }, 450);
    };

    document.getElementById('profileLogout')?.addEventListener('click', handleLogout);
    document.getElementById('logoutBtn')?.addEventListener('click', handleLogout);
    document.getElementById('ngoLogoutBtn')?.addEventListener('click', handleLogout);
  }

  /* ========================================================================
     8. ADMIN CONSOLE
     ======================================================================== */
  async function initAdminPage() {
    const donBody = document.getElementById('adminDonationsBody');
    const reqBody = document.getElementById('adminRequestsBody');
    if (!donBody || !reqBody || typeof supabaseClient === 'undefined') return;

    const msgEl = document.getElementById('adminMessage');
    const exportBtn = document.getElementById('exportCsvBtn');
    const searchInput = document.getElementById('adminDonationSearch');
    const reqFilter = document.getElementById('adminRequestFilter');

    let donations = [];
    let requests = [];

    try {
      const { data: authData, error: authError } = await supabaseClient.auth.getUser();
      if (authError || !authData?.user) {
        window.location.replace('login.html');
        return;
      }
      const { data: profile, error: profErr } = await supabaseClient
        .from('profiles')
        .select('role')
        .eq('id', authData.user.id)
        .single();

      if (profErr || !profile || profile.role !== 'admin') {
        msgEl.textContent = 'Access denied. Administrator privileges required.';
        await supabaseClient.auth.signOut();
        setTimeout(() => window.location.replace('login.html'), 1300);
        return;
      }
      msgEl.textContent = 'Administrator session verified.';
    } catch (err) {
      msgEl.textContent = 'Unable to verify admin privileges.';
      return;
    }

    const renderTables = () => {
      const q = (searchInput?.value || '').trim().toLowerCase();
      const filteredDon = donations.filter(
        (d) =>
          !q ||
          (d.food_name || '').toLowerCase().includes(q) ||
          (d.donor_name || '').toLowerCase().includes(q) ||
          (d.location || '').toLowerCase().includes(q)
      );

      donBody.innerHTML =
        filteredDon.length === 0
          ? '<tr><td colspan="7" style="color:var(--text-muted);">No matching donations.</td></tr>'
          : filteredDon
              .map(
                (d) => `
                <tr>
                  <td><strong>${esc(d.food_name)}</strong></td>
                  <td>${esc(d.category)}</td>
                  <td>${esc(d.quantity)}</td>
                  <td>${esc(cleanName(d.donor_name))}</td>
                  <td>${esc(d.location)}</td>
                  <td>${esc(formatDateTime(d.available_until))}</td>
                  <td><button type="button" class="danger-btn btn-sm" data-del-don="${esc(d.id)}">Remove</button></td>
                </tr>
              `
              )
              .join('');

      donBody.querySelectorAll('[data-del-don]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.delDon;
          const ok = await confirmModal({
            title: 'Remove Donation',
            message: 'Permanently remove this donation listing?',
            confirmText: 'Remove',
            variant: 'danger'
          });
          if (!ok) return;
          const { error } = await supabaseClient.from('food_donations').delete().eq('id', id);
          if (error) {
            toast(`Remove failed: ${error.message}`, 'error');
            return;
          }
          donations = donations.filter((x) => String(x.id) !== String(id));
          toast('Donation removed.', 'success');
          renderTables();
          updateKpis();
        });
      });

      const statusVal = reqFilter?.value || 'All';
      const filteredReq = requests.filter((r) => statusVal === 'All' || (r.status || 'Pending') === statusVal);
      reqBody.innerHTML =
        filteredReq.length === 0
          ? '<tr><td colspan="6" style="color:var(--text-muted);">No matching requests.</td></tr>'
          : filteredReq
              .map(
                (r) => `
                <tr>
                  <td>#${esc(r.id)}</td>
                  <td><strong>${esc(r.food_name)}</strong></td>
                  <td>${esc(cleanName(r.requester_name))}</td>
                  <td>${esc(cleanName(r.donor_name))}</td>
                  <td><span class="badge badge-neutral">${esc(r.status || 'Pending')}</span></td>
                  <td>
                    <select class="admin-status-select" data-req-id="${esc(r.id)}" style="width:auto;padding:6px 10px;">
                      ${['Pending', 'Accepted', 'Ready for Pickup', 'Collected', 'Rejected']
                        .map((st) => `<option value="${st}" ${(r.status || 'Pending') === st ? 'selected' : ''}>${st}</option>`)
                        .join('')}
                    </select>
                  </td>
                </tr>
              `
              )
              .join('');

      reqBody.querySelectorAll('.admin-status-select').forEach((sel) => {
        sel.addEventListener('change', async () => {
          const id = sel.dataset.reqId;
          const newStatus = sel.value;
          const { error } = await supabaseClient.from('food_requests').update({ status: newStatus }).eq('id', id);
          if (error) {
            toast(`Status update failed: ${error.message}`, 'error');
            return;
          }
          const target = requests.find((x) => String(x.id) === String(id));
          if (target) target.status = newStatus;
          toast(`Request #${id} updated to ${newStatus}.`, 'success');
          updateKpis();
          renderTables();
        });
      });

      const contribBody = document.getElementById('adminContributorsBody');
      if (contribBody) {
        const statsMap = new Map();
        const touch = (rawName, emailOverride = '') => {
          const display = cleanName(rawName);
          const emailKey = emailOverride || extractEmail(rawName);
          if (!display && !emailKey) return null;
          const key = emailKey || display.toLowerCase();
          if (!statsMap.has(key)) {
            statsMap.set(key, {
              name: emailKey ? `${display || 'Member'} (${emailKey})` : display,
              donations: 0,
              requests: 0,
              collected: 0
            });
          }
          return statsMap.get(key);
        };
        donations.forEach((d) => {
          const rec = touch(d.donor_name, extractDonorEmail(d));
          if (rec) rec.donations += 1;
        });
        requests.forEach((r) => {
          const reqUser = touch(r.requester_name);
          if (reqUser) reqUser.requests += 1;
          if (r.status === 'Collected') {
            const donUser = touch(r.donor_name);
            if (donUser) donUser.collected += 1;
          }
        });
        const rows = [...statsMap.values()].sort(
          (a, b) => b.donations + b.collected - (a.donations + a.collected)
        );
        contribBody.innerHTML =
          rows.length === 0
            ? '<tr><td colspan="4" style="color:var(--text-muted);">No contributor activity yet.</td></tr>'
            : rows
                .slice(0, 20)
                .map(
                  (m) => `
                  <tr>
                    <td><strong>${esc(m.name)}</strong></td>
                    <td>${m.donations}</td>
                    <td>${m.requests}</td>
                    <td>${m.collected}</td>
                  </tr>
                `
                )
                .join('');
      }
    };

    const updateKpis = () => {
      document.getElementById('totalDonations').textContent = donations.length;
      document.getElementById('totalRequests').textContent = requests.length;
      document.getElementById('pendingRequests').textContent = requests.filter((r) => (r.status || 'Pending') === 'Pending').length;
      document.getElementById('collectedRequests').textContent = requests.filter((r) => r.status === 'Collected').length;
    };

    const [{ data: donData }, { data: reqData }] = await Promise.all([
      supabaseClient.from('food_donations').select('*').order('id', { ascending: false }),
      supabaseClient.from('food_requests').select('*').order('id', { ascending: false })
    ]);

    donations = donData || [];
    requests = reqData || [];
    updateKpis();
    renderTables();

    if (exportBtn) {
      exportBtn.disabled = false;
      exportBtn.addEventListener('click', () => {
        const headers = ['id', 'food_name', 'category', 'quantity', 'food_condition', 'donor_name', 'location', 'available_until'];
        const csvRows = [
          headers.join(','),
          ...donations.map((d) =>
            headers
              .map((h) => `"${String(d[h] ?? '').replace(/"/g, '""')}"`)
              .join(',')
          )
        ];
        const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `foodwaste-hub-donations-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast('CSV export downloaded.', 'success');
      });
    }

    searchInput?.addEventListener('input', renderTables);
    reqFilter?.addEventListener('change', renderTables);
  }

  /* ========================================================================
     9. NGO OPERATIONS PORTAL
     ======================================================================== */
  async function initNgoPortalPage(user) {
    const workspace = document.getElementById('ngoWorkspace');
    const authGate = document.getElementById('ngoAuthGate');
    if (!workspace || !authGate || typeof supabaseClient === 'undefined') return;

    const activeUser = user || window.HubUI?.currentUser || (await window.HubUI?.syncSessionUser());
    if (!activeUser) {
      authGate.style.display = 'block';
      return;
    }
    if (activeUser.account_type !== 'ngo') {
      document.getElementById('ngoGateTitle').textContent = 'Registered NGO Account Required';
      document.getElementById('ngoGateDesc').textContent =
        'You are signed in as an individual member. Register an NGO organization account to access bulk rescue filters and dispatch tools.';
      authGate.style.display = 'block';
      return;
    }

    workspace.style.display = 'block';
    const logoutBtn = document.getElementById('ngoLogoutBtn');
    if (logoutBtn) logoutBtn.style.display = 'inline-flex';

    const myEmail = getUserEmail(activeUser);
    const orgName = activeUser.org_name || activeUser.name || 'Partner NGO';

    const syncBanner = (u) => {
      document.getElementById('ngoOrgTitle').innerHTML = `${esc(u.org_name || u.name)} <em>Operations Hub</em>`;
      document.getElementById('ngoRegBadge').textContent = u.ngo_reg_no ? `Reg: ${u.ngo_reg_no}` : 'Verified NGO Partner';
      document.getElementById('ngoZoneBadge').textContent = u.neighborhood ? `Zone: ${u.neighborhood}` : 'Citywide';
      document.getElementById('ngoCapacityBadge').textContent = u.ngo_capacity || 'Dispatch Ready';
    };
    syncBanner(activeUser);

    const tabPanels = {
      feed: document.getElementById('ngoTabFeed'),
      dispatch: document.getElementById('ngoTabDispatch'),
      settings: document.getElementById('ngoTabSettings')
    };
    const switchNgoTab = (target) => {
      if (!tabPanels[target]) return;
      document.querySelectorAll('[data-ngo-tab]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.ngoTab === target);
      });
      Object.entries(tabPanels).forEach(([k, el]) => {
        if (el) el.style.display = k === target ? 'block' : 'none';
      });
      const portalLink = document.querySelector('#siteNavigation a[href="ngo-portal.html"]');
      const reqLink = document.querySelector('#siteNavigation a[href="ngo-portal.html?tab=dispatch"]');
      if (target === 'dispatch') {
        portalLink?.removeAttribute('aria-current');
        reqLink?.setAttribute('aria-current', 'page');
      } else {
        reqLink?.removeAttribute('aria-current');
        portalLink?.setAttribute('aria-current', 'page');
      }
    };
    document.querySelectorAll('[data-ngo-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchNgoTab(btn.dataset.ngoTab));
    });
    document.querySelector('#siteNavigation a[href="ngo-portal.html?tab=dispatch"]')?.addEventListener('click', (e) => {
      e.preventDefault();
      switchNgoTab('dispatch');
    });
    document.querySelector('#siteNavigation a[href="ngo-portal.html"]')?.addEventListener('click', (e) => {
      e.preventDefault();
      switchNgoTab('feed');
    });
    const initialTab = new URLSearchParams(window.location.search).get('tab');
    if (initialTab && tabPanels[initialTab]) {
      switchNgoTab(initialTab);
    }

    let allDonations = [];
    let allRequests = [];
    let selectedBatch = null;

    const claimModal = document.getElementById('ngoClaimModal');
    const closeClaimModal = () => {
      claimModal?.classList.remove('is-open');
      selectedBatch = null;
    };
    document.getElementById('closeNgoClaimBtn')?.addEventListener('click', closeClaimModal);
    document.getElementById('cancelNgoClaimBtn')?.addEventListener('click', closeClaimModal);
    claimModal?.addEventListener('click', (e) => {
      if (e.target === claimModal) closeClaimModal();
    });

    const openClaimModal = (food) => {
      selectedBatch = food;
      const meta = parseDonationMeta(food);
      const exp = getExpiryInfo(food.available_until);
      document.getElementById('ngoClaimTitle').textContent = `Claim: ${food.food_name || 'Surplus Batch'}`;

      const img = document.getElementById('ngoClaimImg');
      if (food.food_image_url) {
        delete img.dataset.retriedSigned;
        img.src = food.food_image_url;
        img.style.display = 'block';
        attachFoodImageFallback(img, food.food_image_url, food.category, { hideOnFail: true });
      } else {
        img.style.display = 'none';
      }

      document.getElementById('ngoClaimMeta').innerHTML = `
        <div class="food-meta-item">${icon('package')}<span><strong>Quantity:</strong> ${esc(food.quantity)} (${esc(meta.dietary)})</span></div>
        <div class="food-meta-item">${icon('mapPin')}<span><strong>Pickup:</strong> ${esc(food.location)}</span></div>
        <div class="food-meta-item">${icon('clock')}<span><strong>Deadline:</strong> ${esc(formatDateTime(food.available_until))} (${esc(exp.label)})</span></div>
        <div class="food-meta-item">${icon('user')}<span><strong>Donor:</strong> ${esc(cleanName(food.donor_name))}</span></div>
      `;
      const mapTools = document.getElementById('ngoClaimMapTools');
      if (mapTools && food.location) {
        const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(food.location)}`;
        mapTools.innerHTML = `<a href="${esc(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="secondary-btn btn-sm">${icon('mapPin')} Open in Maps</a>`;
      }
      const phoneInput = document.getElementById('ngoClaimPhone');
      if (phoneInput && !phoneInput.value) phoneInput.value = activeUser.phone || '';
      claimModal?.classList.add('is-open');
    };

    document.getElementById('ngoClaimForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selectedBatch) return;
      const btn = document.getElementById('confirmNgoClaimBtn');
      const phone = document.getElementById('ngoClaimPhone').value.trim();
      const eta = document.getElementById('ngoClaimEta').value.trim();
      btn.disabled = true;
      btn.textContent = 'Submitting...';
      try {
        const donorMeta = parseDonationMeta(selectedBatch);
        const requesterIdentity = `${cleanName(orgName)} (NGO) <${myEmail}>`;
        const donorIdentity = donorMeta.donorEmail
          ? `${cleanName(selectedBatch.donor_name)} <${donorMeta.donorEmail}>`
          : cleanName(selectedBatch.donor_name);

        const { data: inserted, error } = await supabaseClient
          .from('food_requests')
          .insert([
            {
              donation_id: selectedBatch.id,
              food_name: selectedBatch.food_name,
              requester_name: requesterIdentity,
              requester_phone: phone,
              donor_name: donorIdentity,
              status: 'Pending'
            }
          ])
          .select()
          .single();

        if (error) {
          toast(`Claim failed: ${error.message}`, 'error');
          return;
        }
        if (inserted?.id) {
          addChatMessage(
            inserted.id,
            `${orgName} (NGO)`,
            `NGO Rescue Dispatch${activeUser.ngo_reg_no ? ` (${activeUser.ngo_reg_no})` : ''}: ${eta || 'Ready for pickup'}`
          );
        }
        toast('NGO dispatch claim sent to donor!', 'success', 'Claim Submitted');
        closeClaimModal();
        await loadNgoData();
      } finally {
        btn.disabled = false;
        btn.textContent = 'Confirm NGO Claim';
      }
    });

    const chatModal = document.getElementById('pickupChatModal');
    const chatThread = document.getElementById('chatThread');
    const chatForm = document.getElementById('chatForm');
    const chatInput = document.getElementById('chatInput');
    let activeChatReqId = null;

    const renderNgoChat = () => {
      if (!chatThread || !activeChatReqId) return;
      const msgs = getChatMessages(activeChatReqId);
      chatThread.innerHTML =
        msgs.length === 0
          ? '<p style="font-size:13px;color:var(--text-muted);text-align:center;padding:24px 0;">No dispatch notes yet.</p>'
          : msgs
              .map(
                (m) => `
              <div class="chat-bubble ${(m.sender || '').toLowerCase().includes(orgName.toLowerCase()) ? 'is-mine' : ''}">
                <div style="font-weight:700;font-size:11.5px;margin-bottom:2px;">${esc(m.sender)}</div>
                <div>${esc(m.text)}</div>
                <div class="chat-meta">${esc(m.time)}</div>
              </div>
            `
              )
              .join('');
      chatThread.scrollTop = chatThread.scrollHeight;
    };

    chatForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text || !activeChatReqId) return;
      addChatMessage(activeChatReqId, `${orgName} (NGO)`, text);
      chatInput.value = '';
      renderNgoChat();
    });
    document.getElementById('closeChatModalBtn')?.addEventListener('click', () => chatModal?.classList.remove('is-open'));
    chatModal?.addEventListener('click', (e) => {
      if (e.target === chatModal) chatModal.classList.remove('is-open');
    });

    const renderNgoPortal = () => {
      const collectedIds = new Set(
        allRequests.filter((r) => r.status === 'Collected' && r.donation_id != null).map((r) => String(r.donation_id))
      );
      const myDispatches = allRequests.filter((r) => extractEmail(r.requester_name) === myEmail);
      const activeClaimByDonation = new Map();
      myDispatches.forEach((r) => {
        const st = r.status || 'Pending';
        if (r.donation_id != null && ['Pending', 'Accepted', 'Ready for Pickup'].includes(st)) {
          activeClaimByDonation.set(String(r.donation_id), r);
        }
      });

      const availableAll = allDonations.filter((d) => {
        const isOwn = extractDonorEmail(d) === myEmail;
        return !isOwn && !collectedIds.has(String(d.id)) && !getExpiryInfo(d.available_until).isExpired;
      });

      const activeClaims = myDispatches.filter((r) =>
        ['Pending', 'Accepted', 'Ready for Pickup'].includes(r.status || 'Pending')
      );
      const completedRescues = myDispatches.filter((r) => r.status === 'Collected');
      let mealsRescued = 0;
      completedRescues.forEach((r) => {
        const don = allDonations.find((d) => String(d.id) === String(r.donation_id));
        mealsRescued += don ? parseMealsCount(don.quantity) : 4;
      });

      document.getElementById('ngoAvailableCount').textContent = availableAll.length;
      document.getElementById('ngoActiveClaimsCount').textContent = activeClaims.length;
      document.getElementById('ngoCollectedCount').textContent = completedRescues.length;
      document.getElementById('ngoMealsDistributed').textContent = mealsRescued.toLocaleString();

      const tabBadgeEl = document.getElementById('ngoDispatchTabBadge');
      if (tabBadgeEl) {
        const pinReadyCount = activeClaims.filter((r) => ['Accepted', 'Ready for Pickup'].includes(r.status)).length;
        tabBadgeEl.textContent = pinReadyCount > 0
          ? `(${activeClaims.length} • PIN Ready)`
          : activeClaims.length > 0
            ? `(${activeClaims.length})`
            : '';
      }

      const q = (document.getElementById('ngoSearchInput')?.value || '').trim().toLowerCase();
      const cat = document.getElementById('ngoCategoryFilter')?.value || 'All';
      const prio = document.getElementById('ngoPriorityFilter')?.value || 'all';
      const zoneTokens = (activeUser.neighborhood || '')
        .toLowerCase()
        .split(/[\s,]+/)
        .filter((t) => t.length >= 3);

      const feedList = availableAll.filter((d) => {
        const exp = getExpiryInfo(d.available_until);
        const meta = parseDonationMeta(d);
        const matchQ =
          !q ||
          (d.food_name || '').toLowerCase().includes(q) ||
          (d.location || '').toLowerCase().includes(q) ||
          cleanName(d.donor_name).toLowerCase().includes(q);
        const matchCat = cat === 'All' || d.category === cat;
        const matchPrio =
          prio === 'all' ||
          (prio === 'ngo-only' && meta.audience === 'NGOs Only') ||
          (prio === 'bulk' && parseMealsCount(d.quantity) >= 10) ||
          (prio === 'urgent' && exp.msLeft <= 12 * 3600 * 1000) ||
          (prio === 'zone' &&
            (zoneTokens.length === 0 ||
              zoneTokens.some((tok) => (d.location || '').toLowerCase().includes(tok))));
        return matchQ && matchCat && matchPrio;
      });

      const feedGrid = document.getElementById('ngoFeedGrid');
      const feedEmpty = document.getElementById('ngoFeedEmpty');
      feedGrid.innerHTML = '';
      if (feedList.length === 0) {
        feedEmpty.style.display = 'block';
      } else {
        feedEmpty.style.display = 'none';
        feedList.forEach((food) => {
          const activeClaim = activeClaimByDonation.get(String(food.id));
          const card = renderFoodCardElement(food, {
            onInspect: activeClaim ? () => switchNgoTab('dispatch') : openClaimModal,
            showAudienceBadge: true
          });
          const btn = card.querySelector('.inspect-food-btn');
          if (btn) {
            if (activeClaim) {
              const st = activeClaim.status || 'Pending';
              if (st === 'Accepted' || st === 'Ready for Pickup') {
                btn.textContent = `PIN: ${computePickupPin(activeClaim)} • View Dispatch`;
                btn.className = 'secondary-btn btn-sm inspect-food-btn';
              } else {
                btn.textContent = 'Pending Approval • View';
                btn.className = 'ghost-btn btn-sm inspect-food-btn';
              }
            } else {
              btn.textContent = 'Claim for NGO';
            }
          }
          feedGrid.appendChild(card);
        });
      }

      const dispFilter = document.getElementById('ngoDispatchStatusFilter')?.value || 'All';
      const dispList = myDispatches.filter((r) => dispFilter === 'All' || (r.status || 'Pending') === dispFilter);
      const dispGrid = document.getElementById('ngoDispatchGrid');
      const dispEmpty = document.getElementById('ngoDispatchEmpty');
      dispGrid.innerHTML = '';
      if (dispList.length === 0) {
        dispEmpty.style.display = 'block';
      } else {
        dispEmpty.style.display = 'none';
        dispList.forEach((req) => {
          const st = req.status || 'Pending';
          const pin = computePickupPin(req);
          const showPin = st === 'Accepted' || st === 'Ready for Pickup';
          const badgeCls =
            st === 'Collected' || st === 'Accepted'
              ? 'badge-green'
              : st === 'Ready for Pickup' || st === 'Pending'
                ? 'badge-amber'
                : 'badge-danger';
          const steps = ['Pending', 'Accepted', 'Ready for Pickup', 'Collected'];
          const stepIdx = Math.max(0, steps.indexOf(st));
          const timelineHtml =
            st === 'Rejected' || st === 'Cancelled'
              ? `<div class="inline-banner is-visible is-error" style="margin-top:0;">This dispatch was ${esc(st.toLowerCase())}.</div>`
              : `<div class="status-timeline" aria-label="Dispatch progress">${steps
                  .map((step, i) => {
                    const cls = i < stepIdx || st === 'Collected' ? 'is-done' : i === stepIdx ? 'is-current' : '';
                    return `<div class="timeline-step ${cls}"><span class="timeline-dot">${i < stepIdx || st === 'Collected' ? '✓' : i + 1}</span><span>${esc(step)}</span></div>`;
                  })
                  .join('')}</div>`;

          const card = document.createElement('article');
          card.className = 'request-card';
          card.innerHTML = `
            <div class="request-card-top">
              <div>
                <span class="badge badge-amber" style="margin-bottom:6px;">NGO Dispatch #${esc(req.id)}</span>
                <h3>${esc(req.food_name || 'Surplus Batch')}</h3>
              </div>
              <span class="badge ${badgeCls}">${esc(st)}</span>
            </div>
            ${timelineHtml}
            <div class="food-meta-list">
              <div class="food-meta-item">${icon('user')}<span><strong>Donor:</strong> ${esc(cleanName(req.donor_name))}</span></div>
              <div class="food-meta-item">${icon('phone')}<span><strong>Dispatch Phone:</strong> ${esc(req.requester_phone)}</span></div>
            </div>
            ${
              showPin
                ? `<div class="pin-box">
                     <div>
                       <strong style="display:block;font-size:12.5px;">NGO Handover PIN</strong>
                       <span style="font-size:12px;color:var(--text-secondary);">Volunteer shares this code with donor at pickup</span>
                     </div>
                     <span class="pin-digits">${esc(pin)}</span>
                   </div>`
                : ''
            }
            <div class="request-actions">
              ${st === 'Pending' ? '<button type="button" class="danger-btn btn-sm" data-ngo-cancel>Cancel Claim</button>' : ''}
              ${st !== 'Rejected' && st !== 'Cancelled' ? `<button type="button" class="ghost-btn btn-sm" data-ngo-notes>${icon('messageSquare')} Dispatch Notes</button>` : ''}
            </div>
          `;
          card.querySelector('[data-ngo-cancel]')?.addEventListener('click', async () => {
            const ok = await confirmModal({
              title: 'Cancel NGO Claim',
              message: `Cancel dispatch claim for ${req.food_name}?`,
              confirmText: 'Cancel Claim',
              variant: 'danger'
            });
            if (!ok) return;
            const { error } = await supabaseClient.from('food_requests').update({ status: 'Cancelled' }).eq('id', req.id);
            if (error) {
              toast(error.message, 'error');
              return;
            }
            toast('Dispatch claim cancelled.', 'info');
            await loadNgoData();
          });
          card.querySelector('[data-ngo-notes]')?.addEventListener('click', async () => {
            activeChatReqId = req.id;
            document.getElementById('chatModalTitle').textContent = `Dispatch Notes: ${req.food_name}`;
            const bar = document.getElementById('chatContactActions');
            if (bar) {
              bar.innerHTML = '';
              if (['Accepted', 'Ready for Pickup', 'Collected'].includes(st) && req.donation_id != null) {
                try {
                  const { data: donRow } = await supabaseClient
                    .from('food_donations')
                    .select('phone')
                    .eq('id', req.donation_id)
                    .single();
                  const digits = String(donRow?.phone || '').replace(/[^\d]/g, '');
                  if (donRow?.phone && digits.length >= 7) {
                    const waText = encodeURIComponent(`Hi, ${orgName} (NGO) coordinating pickup for "${req.food_name}".`);
                    bar.innerHTML = `
                      <a href="tel:${esc(String(donRow.phone).replace(/[^\d+]/g, ''))}" class="secondary-btn btn-sm">${icon('phone')} Call Donor</a>
                      <a href="https://wa.me/${esc(digits)}?text=${waText}" target="_blank" rel="noopener noreferrer" class="primary-btn btn-sm">${icon('messageSquare')} WhatsApp Donor</a>
                    `;
                  }
                } catch {
                  // Ignore
                }
              } else {
                bar.innerHTML = '<span style="font-size:12.5px;color:var(--text-muted);">Donor phone unlocks once claim is Accepted.</span>';
              }
            }
            renderNgoChat();
            chatModal?.classList.add('is-open');
          });
          dispGrid.appendChild(card);
        });
      }
    };

    async function loadNgoData() {
      const [{ data: d }, { data: r }] = await Promise.all([
        supabaseClient.from('food_donations').select('*').order('id', { ascending: false }),
        supabaseClient.from('food_requests').select('*').order('id', { ascending: false })
      ]);
      allDonations = d || [];
      allRequests = r || [];
      renderNgoPortal();
    }

    ['ngoSearchInput', 'ngoCategoryFilter', 'ngoPriorityFilter', 'ngoDispatchStatusFilter'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', renderNgoPortal);
    });
    document.getElementById('ngoResetFeedBtn')?.addEventListener('click', () => {
      document.getElementById('ngoSearchInput').value = '';
      document.getElementById('ngoCategoryFilter').value = 'All';
      document.getElementById('ngoPriorityFilter').value = 'all';
      renderNgoPortal();
    });
    document.getElementById('ngoRefreshBtn')?.addEventListener('click', async () => {
      await loadNgoData();
      toast('NGO feed refreshed.', 'info');
    });

    document.getElementById('ngoEditOrgName').value = activeUser.org_name || activeUser.name || '';
    document.getElementById('ngoEditRegNo').value = activeUser.ngo_reg_no || '';
    document.getElementById('ngoEditCoordinator').value = activeUser.ngo_contact_person || '';
    document.getElementById('ngoEditPhone').value = activeUser.phone || '';
    document.getElementById('ngoEditZone').value = activeUser.neighborhood || '';
    document.getElementById('ngoEditCapacity').value = activeUser.ngo_capacity || '';

    document.getElementById('ngoProfileForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msgEl = document.getElementById('ngoProfileMsg');
      const btn = document.getElementById('ngoSaveProfileBtn');
      const nextOrg = document.getElementById('ngoEditOrgName').value.trim();
      const nextReg = document.getElementById('ngoEditRegNo').value.trim();
      const nextCoord = document.getElementById('ngoEditCoordinator').value.trim();
      const nextPhone = document.getElementById('ngoEditPhone').value.trim();
      const nextZone = document.getElementById('ngoEditZone').value.trim();
      const nextCap = document.getElementById('ngoEditCapacity').value.trim();

      btn.disabled = true;
      try {
        const { error } = await supabaseClient.auth.updateUser({
          data: {
            account_type: 'ngo',
            full_name: nextOrg,
            org_name: nextOrg,
            ngo_reg_no: nextReg,
            ngo_contact_person: nextCoord,
            phone: nextPhone,
            neighborhood: nextZone,
            ngo_capacity: nextCap,
            role_preference: 'NGO'
          }
        });
        if (error) {
          setInlineBanner(msgEl, error.message, 'error');
          return;
        }
        Object.assign(activeUser, {
          name: nextOrg,
          org_name: nextOrg,
          ngo_reg_no: nextReg,
          ngo_contact_person: nextCoord,
          phone: nextPhone,
          neighborhood: nextZone,
          ngo_capacity: nextCap
        });
        localStorage.setItem('foodWasteUser', JSON.stringify(activeUser));
        syncBanner(activeUser);
        setInlineBanner(msgEl, 'Organization profile updated.', 'success');
        toast('NGO profile saved.', 'success');
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('ngoPasswordForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const p1 = document.getElementById('ngoNewPassword').value;
      const p2 = document.getElementById('ngoConfirmNewPassword').value;
      const msgEl = document.getElementById('ngoPassMsg');
      const btn = document.getElementById('ngoUpdatePassBtn');
      if (p1.length < 6) {
        setInlineBanner(msgEl, 'Password must be at least 6 characters.', 'error');
        return;
      }
      if (p1 !== p2) {
        setInlineBanner(msgEl, 'Passwords do not match.', 'error');
        return;
      }
      btn.disabled = true;
      try {
        const { error } = await supabaseClient.auth.updateUser({ password: p1 });
        if (error) {
          setInlineBanner(msgEl, error.message, 'error');
          return;
        }
        e.target.reset();
        setInlineBanner(msgEl, 'Password updated successfully.', 'success');
        toast('Password updated.', 'success');
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('ngoExportCsvBtn')?.addEventListener('click', () => {
      const myDispatches = allRequests.filter((r) => extractEmail(r.requester_name) === myEmail);
      const headers = ['id', 'food_name', 'donor_name', 'status', 'requester_phone'];
      const rows = [
        headers.join(','),
        ...myDispatches.map((r) =>
          headers.map((h) => `"${String(cleanName(r[h]) ?? '').replace(/"/g, '""')}"`).join(',')
        )
      ];
      const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ngo-rescue-report-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast('NGO rescue report downloaded.', 'success');
    });

    await loadNgoData();

    try {
      supabaseClient
        .channel('fwh-ngo-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'food_requests' }, () => {
          loadNgoData();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'food_donations' }, () => {
          loadNgoData();
        })
        .subscribe();
    } catch {
      // Realtime optional
    }

    setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadNgoData();
      }
    }, 15000);
  }

  /* ========================================================================
     BOOTSTRAP ON USER SYNC
     ======================================================================== */
  function bootApp(user) {
    if (window.__hubBooted) return;
    window.__hubBooted = true;

    // Keep NGO accounts strictly inside the NGO interface (NGO Portal + Impact)
    if (user?.account_type === 'ngo' && user?.role !== 'admin') {
      const page = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
      const blockedForNgo = ['index.html', 'find-food.html', 'donate.html', 'requests.html', 'dashboard.html', 'profile.html'];
      if (blockedForNgo.includes(page)) {
        window.location.replace('ngo-portal.html');
        return;
      }
    }

    initHomePage(user);
    initDonatePage(user);
    initFindFoodPage();
    initRequestsPage();
    initDashboardPage();
    initImpactPage();
    initAuthPages(user);
    initAdminPage();
    initNgoPortalPage(user);
  }

  if (window.HubUI?.ready) {
    bootApp(window.HubUI.currentUser);
  } else {
    document.addEventListener('hub:user-ready', (e) => bootApp(e.detail));
  }
})();
