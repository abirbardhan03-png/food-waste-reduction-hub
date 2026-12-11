/* ==========================================================================
   FOODWASTE HUB — SHARED UI SYSTEM
   Icons, Theme Toggle, Toasts, Accessible Modals, Auth Navbar & Notifications
   ========================================================================== */

(() => {
  const ICONS = {
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
    utensils: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
    package: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 9.4 7.55 4.24"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" x2="12" y1="22" y2="12"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    mapPin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    logOut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    heartHandshake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M12 5 9.04 7.96a2.17 2.17 0 0 0 0 3.08c.82.82 2.13.85 3 .07l2.07-1.9a2.82 2.82 0 0 1 3.79 0l2.96 2.66"/><path d="m18 15-2-2"/><path d="m15 18-2-2"/></svg>',
    barChart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>',
    arrowUpRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>',
    messageSquare: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
    award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>'
  };

  function icon(name, extraClass = '') {
    const svg = ICONS[name] || ICONS.leaf;
    return `<span class="icon ${extraClass}" aria-hidden="true">${svg}</span>`;
  }

  function cleanPersonName(raw) {
    return String(raw || '').replace(/\s*<[^>]+>\s*/g, '').trim();
  }

  function extractEmail(raw) {
    const m = String(raw || '').match(/<([^>\s]+@[^>\s]+)>/);
    return m ? m[1].trim().toLowerCase() : '';
  }

  function extractDonorEmail(donation) {
    if (!donation) return '';
    const fromName = extractEmail(donation.donor_name);
    if (fromName) return fromName;
    const fromDesc = String(donation.description || '').match(/\[DonorEmail:\s*([^\]]+)\]/i);
    return fromDesc ? fromDesc[1].trim().toLowerCase() : '';
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ========================================================================
     TOAST NOTIFICATIONS
     ======================================================================== */
  function ensureToastContainer() {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function toast(message, type = 'info', title = '') {
    const container = ensureToastContainer();
    const el = document.createElement('div');
    el.className = `toast is-${type}`;
    const defaultTitle =
      type === 'success' ? 'Done' :
      type === 'error' ? 'Action Failed' :
      type === 'warning' ? 'Attention' : 'Notice';

    const iconName =
      type === 'success' ? 'check' :
      type === 'error' ? 'x' :
      type === 'warning' ? 'bell' : 'sparkles';

    el.innerHTML = `
      ${icon(iconName)}
      <div class="toast-body">
        <strong>${escapeHtml(title || defaultTitle)}</strong>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3800);
  }

  /* ========================================================================
     ACCESSIBLE CONFIRMATION MODAL
     ======================================================================== */
  function confirmModal({
    title = 'Confirm Action',
    message = 'Are you sure you want to proceed?',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    variant = 'primary'
  }) {
    return new Promise((resolve) => {
      let backdrop = document.getElementById('hubConfirmBackdrop');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'hubConfirmBackdrop';
        backdrop.className = 'modal-backdrop';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');
        document.body.appendChild(backdrop);
      }

      const btnClass = variant === 'danger' ? 'danger-btn' : 'primary-btn';
      backdrop.innerHTML = `
        <div class="modal-dialog" style="max-width:440px;">
          <div class="modal-header">
            <h2>${escapeHtml(title)}</h2>
            <button type="button" class="icon-btn" data-cancel aria-label="Close dialog">${icon('x')}</button>
          </div>
          <p style="color:var(--text-secondary);font-size:14px;margin-bottom:22px;">${escapeHtml(message)}</p>
          <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;">
            <button type="button" class="ghost-btn btn-sm" data-cancel>${escapeHtml(cancelText)}</button>
            <button type="button" class="${btnClass} btn-sm" data-confirm>${escapeHtml(confirmText)}</button>
          </div>
        </div>
      `;
      backdrop.classList.add('is-open');

      const cleanup = (result) => {
        backdrop.classList.remove('is-open');
        document.removeEventListener('keydown', onKey);
        resolve(result);
      };

      const onKey = (e) => {
        if (e.key === 'Escape') cleanup(false);
      };
      document.addEventListener('keydown', onKey);

      backdrop.querySelectorAll('[data-cancel]').forEach((b) =>
        b.addEventListener('click', () => cleanup(false))
      );
      backdrop.querySelector('[data-confirm]').addEventListener('click', () => cleanup(true));
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) cleanup(false);
      }, { once: true });
    });
  }

  /* ========================================================================
     THEME MANAGEMENT (DARK / LIGHT)
     ======================================================================== */
  function applyTheme(theme) {
    const resolved = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', resolved);
    localStorage.setItem('fwh_theme', resolved);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
      btn.setAttribute('aria-label', resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      btn.setAttribute('title', resolved === 'dark' ? 'Light theme' : 'Dark theme');
      btn.innerHTML = icon(resolved === 'dark' ? 'sun' : 'moon');
    }
  }

  function initTheme() {
    const saved = localStorage.getItem('fwh_theme') || 'dark';
    applyTheme(saved);
  }

  /* ========================================================================
     USER SESSION SYNC (SUPABASE AUTH + LOCALSTORAGE FALLBACK)
     ======================================================================== */
  async function syncSessionUser() {
    let localUser = null;
    try {
      localUser = JSON.parse(localStorage.getItem('foodWasteUser') || 'null');
    } catch {
      localUser = null;
    }

    if (typeof supabaseClient === 'undefined') {
      return localUser;
    }

    try {
      const { data: authData, error } = await supabaseClient.auth.getUser();
      if (error || !authData?.user) {
        return localStorage.getItem('loggedIn') === 'true' ? localUser : null;
      }

      const u = authData.user;
      let role = 'user';
      try {
        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('role')
          .eq('id', u.id)
          .single();
        if (profile?.role) role = profile.role;
      } catch {
        // Ignore if profile row does not exist yet
      }

      const meta = u.user_metadata || {};
      const accountType = meta.account_type || localUser?.account_type || (meta.role_preference === 'NGO' ? 'ngo' : 'individual');
      const merged = {
        id: u.id,
        email: u.email,
        name: meta.org_name || meta.full_name || localUser?.name || (u.email ? u.email.split('@')[0] : 'Member'),
        phone: meta.phone || localUser?.phone || '',
        neighborhood: meta.neighborhood || localUser?.neighborhood || '',
        role_preference: meta.role_preference || localUser?.role_preference || (accountType === 'ngo' ? 'NGO' : 'Donor & Recipient'),
        dietary_pref: meta.dietary_pref || localUser?.dietary_pref || 'No preference',
        account_type: accountType,
        org_name: meta.org_name || localUser?.org_name || '',
        ngo_reg_no: meta.ngo_reg_no || localUser?.ngo_reg_no || '',
        ngo_contact_person: meta.ngo_contact_person || localUser?.ngo_contact_person || '',
        ngo_capacity: meta.ngo_capacity || localUser?.ngo_capacity || '',
        role
      };
      localStorage.setItem('foodWasteUser', JSON.stringify(merged));
      localStorage.setItem('loggedIn', 'true');
      return merged;
    } catch {
      return localUser;
    }
  }

  /* ========================================================================
     SHARED NAVBAR, ACTIVE LINKS, THEME BUTTON & NOTIFICATIONS
     ======================================================================== */
  function setupMobileMenu() {
    const menuButton = document.querySelector('.site-menu-toggle');
    const navigation = document.querySelector('#siteNavigation');
    const actions = document.querySelector('.site-nav-actions');
    if (!menuButton || !navigation) return;

    const setMenu = (open) => {
      navigation.classList.toggle('is-open', open);
      if (actions) actions.classList.toggle('is-open', open);
      document.body.classList.toggle('site-menu-open', open);
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    };

    menuButton.addEventListener('click', () => {
      setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
    });

    navigation.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenu(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') setMenu(false);
    });

    document.addEventListener('click', (event) => {
      if (!event.target.closest('.site-navbar')) setMenu(false);
    });

    const currentFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    navigation.querySelectorAll('a').forEach((link) => {
      const target = (link.getAttribute('href') || '').split('#')[0].toLowerCase();
      if (target && target === currentFile) {
        link.setAttribute('aria-current', 'page');
      }
    });
  }

  function applyNgoChrome(user) {
    if (!user || user.account_type !== 'ngo' || user.role === 'admin') return;
    document.documentElement.setAttribute('data-account-type', 'ngo');
    const currentFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();

    const logo = document.querySelector('.site-navbar .logo');
    if (logo) {
      logo.setAttribute('href', 'ngo-portal.html');
      logo.innerHTML = `
        <span class="logo-mark" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>
        </span>
        <span>FoodWaste</span> NGO
      `;
    }

    const navEl = document.getElementById('siteNavigation');
    if (navEl) {
      const isDispatchTab = currentFile === 'ngo-portal.html' && new URLSearchParams(window.location.search).get('tab') === 'dispatch';
      navEl.querySelectorAll('a').forEach((link) => {
        const rawHref = (link.getAttribute('href') || '').toLowerCase();
        if (rawHref !== 'ngo-portal.html' && rawHref !== 'ngo-portal.html?tab=dispatch' && rawHref !== 'impact.html') {
          link.style.display = 'none';
        }
      });
      if (!navEl.querySelector('a[href="ngo-portal.html?tab=dispatch"]')) {
        const reqLink = document.createElement('a');
        reqLink.href = 'ngo-portal.html?tab=dispatch';
        reqLink.textContent = 'Requests';
        if (isDispatchTab) reqLink.setAttribute('aria-current', 'page');
        const impactLink = navEl.querySelector('a[href="impact.html"]');
        navEl.insertBefore(reqLink, impactLink || null);
      }
      if (!navEl.querySelector('a[href="ngo-portal.html"]')) {
        const ngoLink = document.createElement('a');
        ngoLink.href = 'ngo-portal.html';
        ngoLink.textContent = 'NGO Portal';
        if (currentFile === 'ngo-portal.html' && !isDispatchTab) ngoLink.setAttribute('aria-current', 'page');
        navEl.prepend(ngoLink);
      } else if (isDispatchTab) {
        navEl.querySelector('a[href="ngo-portal.html"]')?.removeAttribute('aria-current');
      }
    }

    document.querySelectorAll('.site-nav-actions .donate-btn').forEach((btn) => {
      btn.style.display = 'none';
    });

    document.querySelectorAll('.page-header a[href="donate.html"]').forEach((btn) => {
      btn.setAttribute('href', 'ngo-portal.html');
      btn.textContent = 'Open NGO Portal';
    });

    const footerLinks = document.querySelector('footer .footer-links');
    if (footerLinks) {
      footerLinks.innerHTML = '<a href="ngo-portal.html">NGO Portal</a><a href="impact.html">Impact</a>';
    }
  }

  async function hydrateNavbar(user) {
    const actions = document.querySelector('.site-nav-actions');
    if (!actions) return;

    applyNgoChrome(user);

    // Inject Theme Toggle + Notification Bell cleanly if not present
    if (!document.getElementById('themeToggleBtn')) {
      const themeBtn = document.createElement('button');
      themeBtn.id = 'themeToggleBtn';
      themeBtn.type = 'button';
      themeBtn.className = 'icon-btn';
      themeBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });
      actions.prepend(themeBtn);
      applyTheme(localStorage.getItem('fwh_theme') || 'dark');
    }

    if (user && !document.getElementById('notifWrapper')) {
      const notifWrap = document.createElement('div');
      notifWrap.id = 'notifWrapper';
      notifWrap.className = 'notif-wrapper';
      notifWrap.innerHTML = `
        <button type="button" id="notifToggleBtn" class="icon-btn" aria-label="Open notifications" aria-expanded="false">
          ${icon('bell')}
          <span id="notifBadge" class="notif-badge" hidden>0</span>
        </button>
        <div id="notifPopover" class="notif-popover" role="region" aria-label="Notifications">
          <div class="notif-header">
            <h3>Notifications</h3>
            <button type="button" id="notifMarkAllBtn" class="notif-mark-read">Mark all read</button>
          </div>
          <div id="notifList" class="notif-list">
            <div class="notif-empty">Checking updates...</div>
          </div>
        </div>
      `;
      actions.prepend(notifWrap);

      const toggleBtn = document.getElementById('notifToggleBtn');
      const popover = document.getElementById('notifPopover');
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = popover.classList.toggle('is-open');
        toggleBtn.setAttribute('aria-expanded', String(isOpen));
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('#notifWrapper')) {
          popover.classList.remove('is-open');
          toggleBtn.setAttribute('aria-expanded', 'false');
        }
      });
      await loadNotifications(user);
    }

    const authLinks = actions.querySelector('.nav-auth-links');
    const loginLink = actions.querySelector('.login-btn');
    const registerLink = actions.querySelector('.register-btn');

    if (user) {
      if (loginLink) loginLink.style.display = 'none';
      if (registerLink) registerLink.style.display = 'none';
      if (!document.getElementById('navUserPill')) {
        const initials = (user.name || 'M')
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase();
        const pill = document.createElement('a');
        pill.id = 'navUserPill';
        pill.href = user.role === 'admin' ? 'admin.html' : user.account_type === 'ngo' ? 'ngo-portal.html' : 'profile.html';
        pill.className = 'nav-user-pill';
        const ngoTag = user.account_type === 'ngo' ? '<span class="badge badge-amber" style="padding:2px 7px;font-size:10px;">NGO</span>' : '';
        pill.innerHTML = `<span class="nav-avatar">${escapeHtml(initials)}</span><span>${escapeHtml(user.name.split(' ')[0])}</span>${ngoTag}`;
        if (authLinks) {
          authLinks.appendChild(pill);
        } else {
          actions.insertBefore(pill, actions.querySelector('.donate-btn') || null);
        }
      }
    }
  }

  async function loadNotifications(user) {
    if (typeof supabaseClient === 'undefined' || !user) return;
    const listEl = document.getElementById('notifList');
    const badgeEl = document.getElementById('notifBadge');
    const markAllBtn = document.getElementById('notifMarkAllBtn');
    if (!listEl || !badgeEl) return;

    const readKey = `fwh_read_notifs_${user.id || user.name}`;
    const getReadIds = () => {
      try {
        return new Set(JSON.parse(localStorage.getItem(readKey) || '[]'));
      } catch {
        return new Set();
      }
    };

    try {
      const [{ data: requests }, { data: donations }] = await Promise.all([
        supabaseClient.from('food_requests').select('*').order('id', { ascending: false }).limit(25),
        supabaseClient.from('food_donations').select('*').order('id', { ascending: false }).limit(20)
      ]);

      const items = [];
      const readIds = getReadIds();
      const myEmail = (user.email || '').trim().toLowerCase();

      (requests || []).forEach((req) => {
        const isDonor = Boolean(myEmail && extractEmail(req.donor_name) === myEmail);
        const isRequester = Boolean(myEmail && extractEmail(req.requester_name) === myEmail);
        if (isDonor && (req.status || 'Pending') === 'Pending') {
          items.push({
            id: `req-in-${req.id}-${req.status}`,
            title: `New request for ${req.food_name || 'your donation'}`,
            meta: `From ${cleanPersonName(req.requester_name) || 'a community member'} • Tap to review`,
            href: 'requests.html'
          });
        } else if (isRequester && req.status && req.status !== 'Pending') {
          items.push({
            id: `req-out-${req.id}-${req.status}`,
            title: `Request ${req.status}: ${req.food_name || 'Food'}`,
            meta: `Donor: ${cleanPersonName(req.donor_name) || 'Member'}`,
            href: user.account_type === 'ngo' ? 'ngo-portal.html?tab=dispatch' : 'requests.html'
          });
        }
      });

      const now = Date.now();
      (donations || []).forEach((don) => {
        if (!myEmail || extractDonorEmail(don) !== myEmail) return;
        const exp = don.available_until ? new Date(don.available_until).getTime() : NaN;
        if (!Number.isNaN(exp) && exp > now && exp - now <= 6 * 3600 * 1000) {
          items.push({
            id: `exp-${don.id}`,
            title: `${don.food_name || 'Donation'} expires soon`,
            meta: `Less than 6 hours left in pickup window`,
            href: 'dashboard.html'
          });
        }
      });

      const render = () => {
        const currentRead = getReadIds();
        const unreadCount = items.filter((it) => !currentRead.has(it.id)).length;
        badgeEl.textContent = String(unreadCount);
        badgeEl.hidden = unreadCount === 0;

        if (items.length === 0) {
          listEl.innerHTML = '<div class="notif-empty">You are all caught up. No new alerts right now.</div>';
          return;
        }

        listEl.innerHTML = items.map((it) => `
          <a href="${it.href}" class="notif-item ${currentRead.has(it.id) ? '' : 'is-unread'}" data-notif-id="${escapeHtml(it.id)}">
            <span class="notif-item-dot"></span>
            <div class="notif-item-body">
              <div class="notif-item-title">${escapeHtml(it.title)}</div>
              <div class="notif-item-meta">${escapeHtml(it.meta)}</div>
            </div>
          </a>
        `).join('');

        listEl.querySelectorAll('.notif-item').forEach((el) => {
          el.addEventListener('click', () => {
            const set = getReadIds();
            set.add(el.dataset.notifId);
            localStorage.setItem(readKey, JSON.stringify([...set]));
          });
        });
      };

      if (markAllBtn) {
        markAllBtn.onclick = () => {
          const set = getReadIds();
          items.forEach((it) => set.add(it.id));
          localStorage.setItem(readKey, JSON.stringify([...set]));
          render();
        };
      }

      render();
    } catch {
      listEl.innerHTML = '<div class="notif-empty">Notifications unavailable offline.</div>';
    }
  }

  /* ========================================================================
     PUBLIC API
     ======================================================================== */
  window.HubUI = {
    icon,
    escapeHtml,
    cleanPersonName,
    extractEmail,
    extractDonorEmail,
    toast,
    confirmModal,
    applyTheme,
    syncSessionUser
  };

  initTheme();
  document.addEventListener('DOMContentLoaded', async () => {
    setupMobileMenu();
    try {
      const cached = JSON.parse(localStorage.getItem('foodWasteUser') || 'null');
      if (cached?.account_type === 'ngo') applyNgoChrome(cached);
    } catch {
      // Ignore invalid cache
    }
    const user = await syncSessionUser();
    window.HubUI.currentUser = user;
    window.HubUI.ready = true;
    await hydrateNavbar(user);
    document.dispatchEvent(new CustomEvent('hub:user-ready', { detail: user }));
  });
})();
