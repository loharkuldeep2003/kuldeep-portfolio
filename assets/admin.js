/* ==========================================================================
   Private admin dashboard
   - first-run setup (password + authenticator TOTP verification)
   - sign in with password + TOTP
   - projects, services, reviews, media, content, navigation, SEO, account
   All content actions are validated and authorised on the server.
   ========================================================================== */
(() => {
  'use strict';
  const isLoginPage = document.body.dataset.adminPage === 'login';
  const LOGIN_URL = '/admin/login';
  const DASHBOARD_URL = '/admin/dashboard';

  const authView = document.getElementById('authView');
  const authContent = document.getElementById('authContent');
  const booting = document.getElementById('booting');
  const dashView = document.getElementById('dashView');
  const dashNav = document.getElementById('dashNav');
  const dashTitle = document.getElementById('dashTitle');
  const dashKicker = document.getElementById('dashKicker');
  const dashContent = document.getElementById('dashContent');
  const dashEmail = document.getElementById('dashEmail');
  const dashSidebar = document.getElementById('dashSidebar');
  const sidebarToggle = document.getElementById('sidebarToggle');
  const mobileNavToggle = document.getElementById('mobileNavToggle');
  const toastEl = document.getElementById('toast');
  const logoutBtn = document.getElementById('logoutBtn');
  const notifToggleBtn = document.getElementById('notifToggleBtn');
  const notifBadge = document.getElementById('notifBadge');
  const notifPanel = document.getElementById('notifPanel');

  const state = {
    data: null,
    tab: 'overview',
    projectId: null,
    projectDetailId: null,
    projectDetailSection: 'comments',
    serviceId: null,
    toolId: null,
    reviewFilter: 'pending',
    reviewEditId: null,
    mfaChallenge: null,
    expandedRevisionId: null,
    mediaQuery: '',
    mediaFilter: 'all',
    mediaCollection: 'all',
    mediaSelectedIds: [],
    projectSearch: '',
    projectStatus: 'all',
    projectCategory: 'all',
    projectSort: 'site-order',
    projectPage: 1,
    projectPageSize: 10,
    projectLayout: 'list',
    projectDirty: false,
    enquiryFilter: 'all',
    enquirySearch: '',
    enquiryCreateOpen: false,
    analyticsRange: '30d',
    analyticsFrom: '',
    analyticsTo: '',
    analyticsReport: null,
    analyticsLoading: false,
    analyticsError: '',
    analyticsShowAllPages: false,
    analyticsDetailTab: 'buttons'
  };
  let notificationPollStarted = false;

  const TABS = [
    { id: 'overview', label: 'Analytics', kicker: 'Website Analytics' },
    { id: 'projects', label: 'Projects', kicker: 'Case studies' },
    { id: 'services', label: 'Services', kicker: 'Offer' },
    { id: 'tools', label: 'Toolkit', kicker: 'Creative stack' },
    { id: 'enquiries', label: 'Enquiries', kicker: 'Client inbox' },
    { id: 'reviews', label: 'Client reviews', kicker: 'Moderation' },
    { id: 'comments', label: 'Image comments', kicker: 'Moderation' },
    { id: 'media', label: 'Media', kicker: 'Library' },
    { id: 'content', label: 'Website content', kicker: 'Copy' },
    { id: 'navigation', label: 'Navigation & footer', kicker: 'Structure' },
    { id: 'seo', label: 'SEO & settings', kicker: 'Search' },
    { id: 'revisions', label: 'Revisions', kicker: 'Restore' },
    { id: 'backups', label: 'Backups', kicker: 'Export' },
    { id: 'account', label: 'Account & security', kicker: 'Access' },
    { id: 'activity', label: 'Activity', kicker: 'History' }
  ];

  const NAV_GROUPS = [
    { label: 'Workspace', ids: ['overview', 'projects', 'services', 'tools'] },
    { label: 'Engagement', ids: ['enquiries', 'reviews', 'comments', 'media'] },
    { label: 'Website', ids: ['content', 'navigation', 'seo'] },
    { label: 'System', ids: ['revisions', 'backups', 'account', 'activity'] }
  ];

  try {
    const lastTab = localStorage.getItem('km-admin-tab');
    if (TABS.some(tab => tab.id === lastTab)) state.tab = lastTab;
  } catch {}

  /* ------------------------------- helpers -------------------------------- */

  function h(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === 'class') node.className = value;
      else if (key === 'text') appendUiText(node, value);
      else if (key === 'html') node.innerHTML = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
      else if (key === 'checked' || key === 'disabled' || key === 'selected' || key === 'hidden') node[key] = Boolean(value);
      else node.setAttribute(key, value);
    });
    children.filter((child) => child !== null && child !== undefined && child !== false).forEach((child) => {
      if (child.nodeType) node.append(child);
      else appendUiText(node, child);
    });
    return node;
  }

  function icon(name) {
    const paths = {
      overview: ['M3 10 12 3l9 7', 'M5 9v12h14V9', 'M9 21v-8h6v8'],
      projects: ['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
      services: ['M9 6V4h6v2', 'M3 7h18v14H3z', 'M3 12a20 20 0 0 0 18 0', 'M12 11v3'],
      tools: ['M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z'],
      enquiries: ['M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z', 'm22 6-10 7L2 6'],
      reviews: ['m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9L7.5 14 3 9.6l6.2-.9z'],
      comments: ['M21 11a8 8 0 0 1-8 8H7l-4 3V11a9 9 0 0 1 18 0Z', 'M7 10h10M7 14h6'],
      media: ['M3 3h18v18H3z', 'm3 17 6-6 4 4 3-3 5 5', 'M16 7h.01'],
      content: ['M5 3h14v18H5z', 'M8 7h8M8 11h8M8 15h5'],
      navigation: ['M9 6h12M9 12h12M9 18h12', 'M3 6h.01M3 12h.01M3 18h.01'],
      seo: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16', 'm17 17 4 4'],
      revisions: ['M3 10a9 9 0 1 1 2 8', 'M3 4v6h6', 'M12 7v5l3 2'],
      backups: ['M4 16v5h16v-5', 'M12 16V3m-5 5 5-5 5 5'],
      account: ['m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z', 'm8 12 3 3 5-6'],
      activity: ['M3 12h4l3-8 4 16 3-8h4'],
      'chevron-left': ['m14 6-6 6 6 6'],
      'chevron-right': ['m10 6 6 6-6 6'],
      'arrow-left': ['M19 12H5m6-6-6 6 6 6'],
      'arrow-right': ['M5 12h14m-6-6 6 6-6 6'],
      external: ['M14 3h7v7', 'm10 14 11-11', 'M10 3H3v18h18v-7'],
      menu: ['M3 6h18M3 12h18M3 18h18'],
      close: ['m6 6 12 12M6 18 18 6'],
      logout: ['M9 3H3v18h6', 'M9 12h12m-5-5 5 5-5 5']
    };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    Object.entries({ viewBox: '0 0 24 24', class: 'admin-icon', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' }).forEach(([key, value]) => svg.setAttribute(key, value));
    (paths[name] || paths.projects).forEach((d) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      svg.append(path);
    });
    return svg;
  }

  function appendUiText(node, value) {
    const text = String(value);
    if (!['A', 'BUTTON'].includes(node.tagName)) { node.append(document.createTextNode(text)); return; }
    const arrows = { '←': 'arrow-left', '→': 'arrow-right', '↗': 'external' };
    text.split(/([←→↗])/).filter(Boolean).forEach((part) => {
      node.append(arrows[part] ? icon(arrows[part]) : document.createTextNode(part));
    });
  }

  async function api(path, options = {}) {
    const res = await fetch(path, {
      credentials: 'same-origin',
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    let payload = {};
    try {
      payload = await res.json();
    } catch (err) {
      payload = {};
    }
    if (!res.ok) {
      if (res.status === 401 && !isLoginPage) location.replace(LOGIN_URL);
      const error = new Error(payload.error || 'Request failed.');
      error.status = res.status;
      error.payload = payload;
      throw error;
    }
    return payload;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The file could not be read.'));
      reader.readAsDataURL(file);
    });
  }

  async function prepareDataUrlForServer(file) {
    const isImage = (file.type || '').startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);
    if (!isImage || file.size <= 3.5 * 1024 * 1024 || file.type === 'image/svg+xml' || file.name.endsWith('.svg')) {
      return await readFileAsDataUrl(file);
    }
    // High-resolution client-side compression for large images (e.g. 10MB -> 2MB 4K image)
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        const maxDim = 3840; // 4K max dimension
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const format = (file.type === 'image/png' || file.name.endsWith('.png')) ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(format, 0.92));
      };
      img.onerror = async () => {
        URL.revokeObjectURL(url);
        resolve(await readFileAsDataUrl(file));
      };
      img.src = url;
    });
  }

  function adminMediaUrl(value) {
    const source = String(value || '').trim();
    if (!source) return '';
    try {
      // Admin pages live at /admin/dashboard, so resolve project-relative media
      // paths from the site root instead of accidentally requesting /admin/assets/…
      return new URL(source, `${location.origin}/`).href;
    } catch {
      return source;
    }
  }

  function inferUploadMime(file) {
    const raw = String((file && file.type) || '').trim().toLowerCase();
    if (raw && raw !== 'application/octet-stream') return raw;
    const name = String((file && file.name) || '').toLowerCase();
    if (name.endsWith('.mp4') || name.endsWith('.m4v')) return 'video/mp4';
    if (name.endsWith('.webm')) return 'video/webm';
    if (name.endsWith('.mov')) return 'video/quicktime';
    if (name.endsWith('.png')) return 'image/png';
    if (name.endsWith('.webp')) return 'image/webp';
    if (name.endsWith('.gif')) return 'image/gif';
    if (name.endsWith('.avif')) return 'image/avif';
    if (name.endsWith('.svg')) return 'image/svg+xml';
    return 'image/jpeg';
  }

  async function uploadMediaFile(file, alt, collection = '', signal) {
    const mime = inferUploadMime(file);
    try {
      const upload = await api('/api/admin/media/upload-url', {
        method: 'POST',
        body: JSON.stringify({ mimeType: mime, size: file.size }),
        signal
      });
      const response = await fetch(upload.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': upload.mime },
        body: file,
        signal
      });
      if (!response.ok) throw new Error('Cloud storage rejected upload: ' + response.statusText);
      return await api('/api/admin/media/complete', {
        method: 'POST',
        body: JSON.stringify({
          id: upload.id,
          path: upload.path,
          mime: upload.mime,
          size: upload.size,
          filename: file.name,
          alt,
          collection
        })
      });
    } catch (directErr) {
      if (signal && signal.aborted) throw directErr;
      if (mime.startsWith('video/') || file.size > 3.5 * 1024 * 1024) {
        throw new Error(directErr.message || 'Direct cloud upload failed for this file. Please try again.');
      }
      console.warn('[uploadMediaFile] Direct upload failed, falling back to server upload:', directErr.message);
      try {
        const dataUrl = await prepareDataUrlForServer(file);
        return await api('/api/admin/media/upload-direct', {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            dataUrl,
            alt,
            collection
          }),
          signal
        });
      } catch (fallbackErr) {
        throw new Error(fallbackErr.message || directErr.message || 'Upload failed. Please try again.');
      }
    }
  }

  let toastTimer = null;
  function toast(message, isError) {
    toastEl.replaceChildren(
      h('span', { class: 'toast-icon', 'aria-hidden': 'true', text: isError ? '!' : '✓' }),
      h('span', { text: message })
    );
    toastEl.dataset.state = isError ? 'error' : 'ok';
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4200);
  }

  function input(name, value, attrs = {}) {
    return h('input', { class: 'a-input', name, type: 'text', value: value == null ? '' : String(value), ...attrs });
  }

  function textarea(name, value, attrs = {}) {
    return h('textarea', { class: 'a-textarea', name, rows: attrs.rows || 4, ...attrs, ...(attrs.placeholder ? { placeholder: attrs.placeholder } : {}) }, value == null ? '' : String(value));
  }

  function select(name, value, options) {
    const node = h('select', { class: 'a-select', name });
    options.forEach((option) => {
      const opt = h('option', { value: option.value, selected: option.value === value }, option.label);
      node.append(opt);
    });
    return node;
  }

  function adminAssetPath(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (/^(?:https?:|data:|blob:|\/)/i.test(raw)) return raw;
    return `/${raw}`;
  }

  const nativeSelectValueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

  function closeAllCustomSelects(exceptMenu = null) {
    document.querySelectorAll('.km-cselect-menu').forEach((menu) => {
      if (menu !== exceptMenu) menu.hidden = true;
    });
    document.querySelectorAll('.km-cselect-trigger[aria-expanded="true"]').forEach((trigger) => {
      if (!exceptMenu || trigger.dataset.menuId !== exceptMenu.id) {
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  let customSelectGlobalBound = false;
  function bindCustomSelectGlobals() {
    if (customSelectGlobalBound) return;
    customSelectGlobalBound = true;
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.km-cselect') && !e.target.closest('.km-cselect-menu')) {
        closeAllCustomSelects();
      }
    });
    window.addEventListener('resize', () => closeAllCustomSelects(), { passive: true });
    window.addEventListener('scroll', (e) => {
      const target = e.target;
      if (target && target.classList && target.classList.contains('km-cselect-menu')) return;
      if (target && target.closest && target.closest('.km-cselect-menu')) return;
      closeAllCustomSelects();
    }, { capture: true, passive: true });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllCustomSelects();
    });
  }

  let customSelectUid = 0;
  function enhanceSelect(nativeSelect) {
    if (!nativeSelect || nativeSelect.dataset.kmEnhanced === '1') return;
    const parent = nativeSelect.parentNode;
    if (!parent) return;

    bindCustomSelectGlobals();
    nativeSelect.dataset.kmEnhanced = '1';

    const isCompact = nativeSelect.classList.contains('prj-page-size-select')
      || nativeSelect.getAttribute('aria-label') === 'Switch project'
      || /font-size:\s*12px/i.test(nativeSelect.getAttribute('style') || '');
    const isPageSize = nativeSelect.classList.contains('prj-page-size-select');

    const wrap = h('div', {
      class: `km-cselect${isCompact ? ' is-compact' : ''}${isPageSize ? ' is-page-size' : ''}`
    });
    if (nativeSelect.style.width) wrap.style.width = nativeSelect.style.width;
    if (nativeSelect.style.minWidth) wrap.style.minWidth = nativeSelect.style.minWidth;
    if (nativeSelect.style.marginBottom) wrap.style.marginBottom = nativeSelect.style.marginBottom;

    nativeSelect.classList.add('km-cselect-native');
    nativeSelect.tabIndex = -1;
    nativeSelect.setAttribute('aria-hidden', 'true');

    parent.insertBefore(wrap, nativeSelect);
    wrap.append(nativeSelect);

    const uid = `km-cs-${++customSelectUid}`;
    const labelSpan = h('span', { class: 'km-cselect-label' });
    const trigger = h('button', {
      type: 'button',
      class: 'km-cselect-trigger',
      'aria-haspopup': 'listbox',
      'aria-expanded': 'false',
      'aria-controls': uid,
      'aria-label': nativeSelect.getAttribute('aria-label') || nativeSelect.name || 'Select option'
    }, labelSpan, h('span', {
      class: 'km-cselect-caret',
      'aria-hidden': 'true',
      html: '<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    }));
    trigger.dataset.menuId = uid;

    const menu = h('div', { class: 'km-cselect-menu', id: uid, role: 'listbox', hidden: true });

    const syncTrigger = () => {
      const selected = nativeSelect.options[nativeSelect.selectedIndex] || nativeSelect.options[0];
      const text = selected ? selected.textContent : 'Select…';
      labelSpan.textContent = text;
      labelSpan.classList.toggle('is-placeholder', !selected || selected.value === '');
      trigger.disabled = Boolean(nativeSelect.disabled);
    };

    const rebuildMenu = () => {
      menu.textContent = '';
      Array.from(nativeSelect.options).forEach((opt, idx) => {
        const isSelected = idx === nativeSelect.selectedIndex;
        const item = h('button', {
          type: 'button',
          role: 'option',
          class: `km-cselect-option${isSelected ? ' is-selected' : ''}`,
          'aria-selected': String(isSelected),
          onclick: (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (opt.disabled) return;
            const changed = nativeSelect.selectedIndex !== idx;
            nativeSelect.selectedIndex = idx;
            syncTrigger();
            closeAllCustomSelects();
            trigger.focus();
            if (changed) {
              nativeSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
        },
        h('span', { text: opt.textContent }),
        isSelected ? h('span', { class: 'km-cselect-option-check', 'aria-hidden': 'true', text: '✓' }) : null);
        item.disabled = Boolean(opt.disabled);
        menu.append(item);
      });
    };

    const positionMenu = () => {
      if (menu.hidden) return;
      const rect = trigger.getBoundingClientRect();
      const margin = 10;
      const width = Math.max(rect.width, 170);
      menu.style.width = `${Math.round(Math.min(width, window.innerWidth - margin * 2))}px`;
      menu.style.maxWidth = `${Math.round(window.innerWidth - margin * 2)}px`;
      const menuHeight = Math.min(menu.scrollHeight || 220, 300);
      const spaceBelow = window.innerHeight - rect.bottom - margin;
      const spaceAbove = rect.top - margin;
      let top = rect.bottom + 6;
      if (spaceBelow < Math.min(menuHeight, 180) && spaceAbove > spaceBelow) {
        top = Math.max(margin, rect.top - Math.min(menuHeight, spaceAbove) - 6);
      }
      const left = Math.max(margin, Math.min(rect.left, window.innerWidth - Math.min(width, window.innerWidth - margin * 2) - margin));
      menu.style.top = `${Math.round(top)}px`;
      menu.style.left = `${Math.round(left)}px`;
    };

    const openMenu = () => {
      closeAllCustomSelects(menu);
      rebuildMenu();
      document.body.append(menu);
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      positionMenu();
      const activeOpt = menu.querySelector('.is-selected');
      if (activeOpt && activeOpt.scrollIntoView) activeOpt.scrollIntoView({ block: 'nearest' });
    };

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (trigger.disabled) return;
      if (menu.hidden) openMenu();
      else {
        closeAllCustomSelects();
      }
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (menu.hidden) {
          openMenu();
          const firstFocus = menu.querySelector('.is-selected, .km-cselect-option:not(:disabled)');
          if (firstFocus) firstFocus.focus();
        }
      }
    });

    menu.addEventListener('keydown', (e) => {
      const opts = Array.from(menu.querySelectorAll('.km-cselect-option:not(:disabled)'));
      const curIdx = opts.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = opts[(curIdx + 1) % opts.length];
        if (next) next.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = opts[(curIdx - 1 + opts.length) % opts.length];
        if (prev) prev.focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeAllCustomSelects();
        trigger.focus();
      }
    });

    if (nativeSelectValueDesc) {
      Object.defineProperty(nativeSelect, 'value', {
        configurable: true,
        get() { return nativeSelectValueDesc.get.call(this); },
        set(val) {
          nativeSelectValueDesc.set.call(this, val);
          syncTrigger();
          if (!menu.hidden) rebuildMenu();
        }
      });
    }

    nativeSelect.addEventListener('change', syncTrigger);
    const optObserver = new MutationObserver(() => {
      syncTrigger();
      if (!menu.hidden) {
        rebuildMenu();
        positionMenu();
      }
    });
    optObserver.observe(nativeSelect, { childList: true, attributes: true, subtree: true });

    wrap.append(trigger);
    syncTrigger();
  }

  function enhanceSelectsIn(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('select.a-select:not([data-km-enhanced="1"])').forEach(enhanceSelect);
  }

  function field(labelText, control, hint, required) {
    return h('div', { class: 'a-field' },
      h('label', {}, document.createTextNode(required ? `${labelText} *` : labelText), control),
      hint ? h('small', { text: hint }) : null
    );
  }

  function lines(value) {
    return String(value || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  }

  function pairs(value) {
    return lines(value)
      .map((line) => {
        const idx = line.indexOf('|');
        return idx === -1
          ? { value: line, label: '' }
          : { value: line.slice(0, idx).trim(), label: line.slice(idx + 1).trim() };
      })
      .filter((pair) => pair.value || pair.label);
  }

  function galleryLines(value) {
    return lines(value).map((line) => {
      const idx = line.indexOf('|');
      return idx === -1 ? { url: line, alt: '' } : { url: line.slice(0, idx).trim(), alt: line.slice(idx + 1).trim() };
    }).filter((item) => item.url);
  }

  function chip(text, variant) {
    return h('span', { class: `chip ${variant || ''}`, text });
  }

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }

  function isVideoAsset(url, mediaItem = null) {
    if (mediaItem && (mediaItem.kind === 'video' || String(mediaItem.mime || '').startsWith('video/'))) return true;
    return /\.(mp4|webm|mov|ogg|m4v)($|\?)/i.test(String(url || ''));
  }

  function mediaOptions(includeVideos = false) {
    return (state.data.media || [])
      .filter((item) => includeVideos || !isVideoAsset(item.url, item))
      .map((item) => ({
        value: item.url,
        label: includeVideos ? `${isVideoAsset(item.url, item) ? 'video' : 'image'} · ${item.alt || item.filename}` : (item.alt || item.filename)
      }));
  }

  function refreshMediaPickerOptions(picker, includeVideos = false) {
    if (!picker) return;
    const prev = picker.value;
    const items = (state.data.media || []).filter((item) => {
      if (includeVideos) return true;
      return !isVideoAsset(item.url, item);
    });
    picker.replaceChildren(
      h('option', { value: '', text: includeVideos ? 'Choose image or video…' : 'Choose from media library…' }),
      ...items.map((item) => h('option', {
        value: item.url,
        text: includeVideos ? `${isVideoAsset(item.url, item) ? 'video' : 'image'} · ${item.alt || item.filename}` : (item.alt || item.filename)
      }))
    );
    if (prev && items.some((i) => i.url === prev)) picker.value = prev;
  }

  function mediaPicker(targetInput, includeVideos = false) {
    const picker = select('mediaPick', '', [
      { value: '', label: includeVideos ? 'Choose image or video…' : 'Choose from media library…' },
      ...mediaOptions(includeVideos)
    ]);
    picker.addEventListener('change', () => {
      if (picker.value) {
        targetInput.value = picker.value;
        targetInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    return picker;
  }

  function galleryMediaPicker(galleryInput) {
    const items = state.data.media || [];
    const picker = select('galleryMediaPick', '', [{ value: '', label: 'Choose image or video…' }, ...items.map((item) => ({ value: item.url, label: `${item.kind || 'image'} · ${item.alt || item.filename}` }))]);
    const add = h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Add to gallery' });
    add.addEventListener('click', () => {
      const latestItems = state.data.media || [];
      const item = latestItems.find((entry) => entry.url === picker.value);
      if (!item) { toast('Choose media from the library first.', true); return; }
      const line = `${item.url} | ${item.alt || item.filename}`;
      const current = lines(galleryInput.value);
      if (current.some((value) => value.startsWith(`${item.url} |`) || value === item.url)) { toast('This media is already in the gallery.', true); return; }
      galleryInput.value = [...current, line].join('\n');
      galleryInput.dispatchEvent(new Event('input', { bubbles: true }));
      picker.value = '';
    });
    return h('div', { class: 'media-gallery-picker' }, picker, add);
  }

  function confirmAction(message) {
    return window.confirm(message);
  }

  /* -------------------------------- auth ---------------------------------- */

  function showAuth(node) {
    if (!isLoginPage) {
      location.replace(LOGIN_URL);
      return;
    }
    booting.hidden = true;
    authView.hidden = false;
    authContent.textContent = '';
    authContent.append(node);
  }

  function authHead(title, subtitle, step) {
    return h('div', {},
      step ? h('div', { class: 'auth-steps' },
        h('span', { class: `auth-step${step >= 1 ? ' is-on' : ''}`, text: '01 Account' }),
        h('span', { class: `auth-step${step >= 2 ? ' is-on' : ''}`, text: '02 Authenticator' })
      ) : null,
      h('h1', { text: title }),
      h('p', { class: 'auth-sub', text: subtitle })
    );
  }

  function showLogin(errorMessage) {
    const email = input('email', '', { type: 'email', autocomplete: 'username', placeholder: 'you@studio.com', required: 'required' });
    const password = input('password', '', { type: 'password', autocomplete: 'current-password', placeholder: 'Password', required: 'required' });
    const remember = input('rememberDevice', '', { type: 'checkbox', checked: true });
    const message = h('p', { class: 'auth-note', 'aria-live': 'polite', text: errorMessage || '' });
    const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Continue', icon('arrow-right'));

    const form = h('form', { class: 'a-form', novalidate: 'novalidate' },
      authHead('Sign in', 'Administrator access only. Credentials are verified on the server.' , 1),
      field('Email', email, null, true),
      field('Password', password, null, true),
      h('label', { class: 'remember-device' }, remember, h('span', { text: 'Keep me signed in on this browser for 30 days' })),
      h('p', { class: 'auth-note', text: 'After verification, reopening the browser takes you straight to your dashboard. Uncheck on a shared computer.' }),
      message,
      submit
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      message.textContent = '';
      submit.disabled = true;
      try {
        const result = await api('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({ email: email.value.trim(), password: password.value, rememberDevice: remember.checked })
        });
        if (result.mfaRequired) {
          state.mfaChallenge = result.challenge;
          showMfa();
        } else {
          await enterDashboard();
        }
      } catch (err) {
        message.textContent = err.message;
      } finally {
        submit.disabled = false;
      }
    });

    showAuth(form);
    email.focus();
  }

  function showMfa() {
    const code = input('code', '', {
      inputmode: 'numeric',
      autocomplete: 'one-time-code',
      maxlength: '6',
      placeholder: '6-digit code',
      required: 'required'
    });
    const message = h('p', { class: 'auth-note', 'aria-live': 'polite', text: '' });
    const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Verify & sign in');
    const back = h('button', { class: 'a-btn', type: 'button', text: 'Back' }, );
    back.addEventListener('click', () => {
      state.mfaChallenge = null;
      showLogin();
    });

    const form = h('form', { class: 'a-form' },
      authHead('Authenticator code', 'Verify this sign-in once using the current 6-digit code from your authenticator app.', 2),
      field('Code', code, 'Codes are verified server-side and expire after 30 seconds.', true),
      message,
      h('div', { class: 'a-actions' }, submit, back)
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      message.textContent = '';
      submit.disabled = true;
      try {
        await api('/api/admin/login/mfa', {
          method: 'POST',
          body: JSON.stringify({ challenge: state.mfaChallenge, code: code.value.trim() })
        });
        state.mfaChallenge = null;
        await enterDashboard();
      } catch (err) {
        message.textContent = err.message;
      } finally {
        submit.disabled = false;
      }
    });

    showAuth(form);
    code.focus();
  }

  async function showSetup() {
    const email = input('email', '', { type: 'email', autocomplete: 'email', placeholder: 'you@studio.com', required: 'required' });
    const bootstrapToken = input('bootstrap-token', '', { type: 'password', autocomplete: 'off', placeholder: 'One-time token from server .env', required: 'required' });
    const message = h('p', { class: 'auth-note', 'aria-live': 'polite', text: '' });
    const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Start secure setup');

    const form = h('form', { class: 'a-form' },
      authHead('First-time setup', 'Create the single administrator account for this site. You will need an authenticator app (Google Authenticator, 1Password, Authy…).', 1),
      field('Admin email', email, null, true),
      field('One-time setup token', bootstrapToken, 'Use ADMIN_BOOTSTRAP_TOKEN from the private server .env file.', true),
      message,
      submit
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      message.textContent = '';
      submit.disabled = true;
      try {
        const result = await api('/api/admin/bootstrap/start', {
          method: 'POST',
          headers: { 'x-admin-bootstrap-token': bootstrapToken.value.trim() },
          body: JSON.stringify({ email: email.value.trim() })
        });
        showSetupVerify(result, bootstrapToken);
      } catch (err) {
        message.textContent = err.message;
      } finally {
        submit.disabled = false;
      }
    });

    showAuth(form);
    email.focus();
  }

  function showSetupVerify(result, bootstrapToken) {
    const secretBox = h('div', { class: 'secret-box', text: result.secret });
    const copyBtn = h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Copy secret' });
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(result.secret);
        toast('Secret copied.');
      } catch (err) {
        toast('Copy failed — select the text manually.', true);
      }
    });

    const code = input('code', '', { inputmode: 'numeric', maxlength: '6', placeholder: '6-digit code', required: 'required' });
    const password = input('password', '', { type: 'password', autocomplete: 'new-password', placeholder: 'At least 12 characters', required: 'required' });
    const confirm = input('confirm', '', { type: 'password', autocomplete: 'new-password', placeholder: 'Repeat password', required: 'required' });
    const message = h('p', { class: 'auth-note', 'aria-live': 'polite', text: '' });
    const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Create account');

    const form = h('form', { class: 'a-form' },
      authHead('Connect your authenticator', 'Scan the QR code with your authenticator app, then enter its current 6-digit code below.', 2),
      window.createAuthenticatorQr(result.otpauthUri),
      h('p', { class: 'auth-note', text: 'Or set up manually: choose “Enter a setup key” in your authenticator app and paste this key:' }),
      secretBox,
      h('div', { class: 'a-actions' }, copyBtn, h('a', { class: 'a-btn a-btn-sm', href: result.otpauthUri }, 'Open in authenticator app')),
      field('Authenticator code', code, 'Required before the account is created.', true),
      field('Password', password, 'At least 12 characters with upper case, lower case and a number.', true),
      field('Confirm password', confirm, null, true),
      message,
      submit
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      message.textContent = '';
      if (password.value !== confirm.value) {
        message.textContent = 'Passwords do not match.';
        return;
      }
      submit.disabled = true;
      try {
        await api('/api/admin/bootstrap/complete', {
          method: 'POST',
          headers: { 'x-admin-bootstrap-token': bootstrapToken.value.trim() },
          body: JSON.stringify({ email: result.email, password: password.value, code: code.value.trim() })
        });
        bootstrapToken.value = '';
        toast('Administrator created.');
        await enterDashboard();
      } catch (err) {
        message.textContent = err.message;
      } finally {
        submit.disabled = false;
      }
    });

    showAuth(form);
    code.focus();
  }

  /* ------------------------------ dashboard ------------------------------- */

  async function enterDashboard() {
    if (isLoginPage) {
      location.replace(DASHBOARD_URL);
      return;
    }
    try {
      await loadData();
      booting.hidden = true;
      dashView.hidden = false;
      startNotificationPolling();
    } catch (err) {
      if (err.status === 401) {
        location.replace(LOGIN_URL);
      } else {
        booting.hidden = true;
        dashView.hidden = false;
        dashContent.replaceChildren(h('section', { class: 'a-card', role: 'alert' },
          h('h2', { text: 'Dashboard could not load' }),
          h('p', { text: err.message || 'Please try again.' }),
          h('button', { class: 'a-btn', type: 'button', text: 'Try again', onclick: () => location.reload() })
        ));
      }
    }
  }

  async function loadData() {
    const data = await api('/api/admin/session');
    state.data = data;
    if (dashEmail) dashEmail.textContent = data.admin.email;
    renderNav();
    updateNotificationUI();
    renderTab();
  }

  function playNotificationChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const now = ctx.currentTime;
      [660, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
        gain.gain.setValueAtTime(0.06, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.24);
      });
    } catch {}
  }

  function fireDesktopNotification(title, body) {
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const note = new Notification(title, { body });
        note.onclick = () => {
          window.focus();
          state.tab = 'enquiries';
          renderNav();
          renderTab();
        };
      }
    } catch {}
  }

  function updateNotificationUI() {
    if (!notifBadge || !notifPanel || !state.data) return;
    const counts = state.data.counts || {};
    const unreadEnquiries = (state.data.enquiries || []).filter((e) => (e.status || 'unread') === 'unread');
    const pendingReviews = (state.data.reviews || []).filter((r) => r.status === 'pending');
    const pendingComments = (state.data.comments || []).filter((c) => c.status === 'pending');
    const total = (counts.unreadEnquiries ?? unreadEnquiries.length) + (counts.pendingReviews ?? pendingReviews.length) + (counts.pendingComments ?? pendingComments.length);

    notifBadge.hidden = total <= 0;
    notifBadge.textContent = total > 99 ? '99+' : String(total);

    const desktopSupported = 'Notification' in window;
    const desktopGranted = desktopSupported && Notification.permission === 'granted';
    const desktopBtn = desktopSupported
      ? h('button', {
          class: 'a-btn a-btn-sm',
          type: 'button',
          text: desktopGranted ? 'Alerts on' : 'Enable alerts',
          onclick: async () => {
            try {
              const perm = await Notification.requestPermission();
              updateNotificationUI();
              toast(perm === 'granted' ? 'Desktop alerts enabled for new enquiries.' : 'Desktop notification permission was not granted.', perm !== 'granted');
            } catch {}
          }
        })
      : null;

    const markAllBtn = unreadEnquiries.length
      ? h('button', {
          class: 'a-btn a-btn-sm primary',
          type: 'button',
          text: 'Mark all read',
          onclick: async () => {
            try {
              await api('/api/admin/enquiries/mark-all-read', { method: 'POST' });
              await loadData();
              toast('All enquiries marked as read.');
            } catch (err) {
              toast(err.message || 'Could not update enquiries.', true);
            }
          }
        })
      : null;

    const items = [
      ...unreadEnquiries.slice(0, 6).map((enq) => h('button', {
        class: 'dash-notif-item',
        type: 'button',
        onclick: () => {
          notifPanel.hidden = true;
          notifToggleBtn.setAttribute('aria-expanded', 'false');
          state.tab = 'enquiries';
          state.enquiryFilter = 'unread';
          renderNav();
          renderTab();
        }
      },
        h('div', { class: 'dash-notif-item-top' },
          h('span', { class: 'dash-notif-tag', text: 'NEW ENQUIRY' }),
          h('span', { class: 'a-row-meta', text: formatDate(enq.createdAt) })
        ),
        h('strong', { text: `${enq.name} · ${enq.service || 'General Enquiry'}` }),
        h('p', { text: enq.message || enq.email })
      )),
      ...pendingReviews.slice(0, 3).map((rev) => h('button', {
        class: 'dash-notif-item',
        type: 'button',
        onclick: () => {
          notifPanel.hidden = true;
          notifToggleBtn.setAttribute('aria-expanded', 'false');
          state.tab = 'reviews';
          renderNav();
          renderTab();
        }
      },
        h('div', { class: 'dash-notif-item-top' },
          h('span', { class: 'dash-notif-tag', text: 'PENDING REVIEW' }),
          h('span', { class: 'a-row-meta', text: `${rev.rating || 5}★` })
        ),
        h('strong', { text: `${rev.displayName} · ${rev.projectTitle || rev.projectSlug}` }),
        h('p', { text: rev.text || '' })
      )),
      ...pendingComments.slice(0, 3).map((com) => h('button', {
        class: 'dash-notif-item',
        type: 'button',
        onclick: () => {
          notifPanel.hidden = true;
          notifToggleBtn.setAttribute('aria-expanded', 'false');
          state.tab = 'comments';
          renderNav();
          renderTab();
        }
      },
        h('div', { class: 'dash-notif-item-top' },
          h('span', { class: 'dash-notif-tag', text: 'IMAGE COMMENT' }),
          h('span', { class: 'a-row-meta', text: formatDate(com.createdAt) })
        ),
        h('strong', { text: `${com.author || com.displayName || 'Visitor'}` }),
        h('p', { text: com.text || com.message || '' })
      ))
    ];

    notifPanel.replaceChildren(
      h('div', { class: 'dash-notif-head' },
        h('strong', { text: total ? `Notifications (${total})` : 'Notifications' }),
        h('div', { class: 'dash-notif-head-actions' }, desktopBtn, markAllBtn)
      ),
      items.length
        ? h('div', { class: 'dash-notif-list' }, ...items)
        : h('p', { class: 'a-empty', text: 'You are all caught up — no unread enquiries or pending items.' })
    );
  }

  function startNotificationPolling() {
    if (notificationPollStarted) return;
    notificationPollStarted = true;
    if (notifToggleBtn && notifPanel) {
      notifToggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextOpen = notifPanel.hidden;
        if (nextOpen) updateNotificationUI();
        notifPanel.hidden = !nextOpen;
        notifToggleBtn.setAttribute('aria-expanded', String(nextOpen));
      });
      document.addEventListener('click', (e) => {
        if (!notifPanel.hidden && !e.target.closest('.dash-notif-wrap')) {
          notifPanel.hidden = true;
          notifToggleBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    const pollNotifications = async () => {
      if (document.hidden || !state.data) return;
      try {
        const latest = await api('/api/admin/session');
        const prev = state.data.counts || {};
        const next = latest.counts || {};
        const newReviews = Math.max(0, (next.pendingReviews || 0) - (prev.pendingReviews || 0));
        const newComments = Math.max(0, (next.pendingComments || 0) - (prev.pendingComments || 0));
        const newEnquiries = Math.max(0, (next.unreadEnquiries || 0) - (prev.unreadEnquiries || 0));
        state.data = latest;
        renderNav();
        updateNotificationUI();
        if (newReviews || newComments || newEnquiries) {
          const notices = [];
          if (newEnquiries) notices.push(`${newEnquiries} new client enquiry`);
          if (newReviews) notices.push(`${newReviews} new review${newReviews === 1 ? '' : 's'}`);
          if (newComments) notices.push(`${newComments} new image comment${newComments === 1 ? '' : 's'}`);
          const msg = `${notices.join(' and ')}.`;
          toast(msg);
          if (newEnquiries) {
            playNotificationChime();
            const newest = (latest.enquiries || [])[0];
            fireDesktopNotification('New Client Enquiry', newest ? `${newest.name} · ${newest.service || 'Portfolio Enquiry'}` : msg);
          }
          if (state.tab === 'overview' || state.tab === 'enquiries') renderTab();
        }
      } catch {}
    };

    window.setInterval(pollNotifications, 15000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) pollNotifications();
    });
  }

  function renderNav() {
    dashNav.textContent = '';
    NAV_GROUPS.forEach((group) => {
      const section = h('div', { class: 'dash-nav-group' }, h('p', { class: 'dash-nav-label', text: group.label }));
      group.ids.forEach((id) => {
        const tab = TABS.find((item) => item.id === id);
        if (!tab) return;
        const btn = h('button', { type: 'button', 'aria-current': state.tab === tab.id ? 'page' : 'false', title: tab.label },
          h('span', { class: 'dash-nav-icon', 'aria-hidden': 'true' }, icon(tab.id)),
          h('span', { class: 'dash-nav-text', text: tab.label })
        );
        const badge = tab.id === 'enquiries' ? state.data?.counts?.unreadEnquiries : tab.id === 'reviews' ? state.data?.counts?.pendingReviews : tab.id === 'comments' ? state.data?.counts?.pendingComments : 0;
        if (badge) btn.append(h('span', { class: 'nav-count', text: String(badge) }));
        btn.addEventListener('click', () => {
        if (!confirmProjectExit()) return;
        state.projectDirty = false;
          state.tab = tab.id;
          state.projectId = null;
          state.serviceId = null;
          state.reviewEditId = null;
          setMobileNavigation(false);
          renderNav();
          renderTab();
        });
        section.append(btn);
      });
      dashNav.append(section);
    });
  }

  function confirmProjectExit() {
    return !state.projectDirty || confirmAction('You have unsaved project changes. Discard them and leave this editor?');
  }

  let selectAutoObserver = null;
  function ensureSelectAutoObserver() {
    if (selectAutoObserver || !dashContent) return;
    selectAutoObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches && node.matches('select.a-select')) enhanceSelect(node);
          else enhanceSelectsIn(node);
        }
      }
    });
    selectAutoObserver.observe(dashContent, { childList: true, subtree: true });
  }

  function renderTab() {
    document.querySelectorAll('.prj-menu-pop.is-floating, .media-modal-backdrop, .km-cselect-menu').forEach((node) => node.remove());
    ensureSelectAutoObserver();
    const tab = TABS.find((item) => item.id === state.tab) || TABS[0];
    try { localStorage.setItem('km-admin-tab', tab.id); } catch {}
    dashView.dataset.activeTab = tab.id;
    dashView.classList.toggle('is-project-detail', tab.id === 'projects' && Boolean(state.projectDetailId || state.projectId));
    dashTitle.textContent = tab.label;
    dashKicker.textContent = tab.kicker;
    dashContent.textContent = '';
    const map = {
      overview: renderOverview,
      projects: renderProjects,
      services: renderServices,
      tools: renderToolsTab,
      enquiries: renderEnquiriesTab,
      reviews: renderReviews,
      comments: renderComments,
      media: renderMedia,
      content: renderContent,
      navigation: renderNavigation,
      seo: renderSeo,
      revisions: renderRevisions,
      backups: renderBackups,
      account: renderAccount,
      activity: renderActivity
    };
    (map[tab.id] || renderOverview)();
    enhanceSelectsIn(dashContent);
  }

  /* ------------------------------- analytics (overview) ------------------------------- */

  function formatCompactNumber(num) {
    return Number(num || 0).toLocaleString('en-IN');
  }

  function formatDurationShort(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}m ${rem}s`;
  }

  function formatRelativeAgo(iso) {
    const ms = Date.now() - new Date(iso || Date.now()).getTime();
    if (!Number.isFinite(ms) || ms < 45000) return 'Just now';
    const mins = Math.floor(ms / 60000);
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  function waSvgIcon(kind) {
    const icons = {
      visitors: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
      layers: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
      cursor: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m4 4 7.07 17 2.51-7.39L21 11.07z"/></svg>',
      bolt: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
      mobile: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2" width="10" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>',
      desktop: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
      tablet: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>',
      clock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
      pulse: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>'
    };
    return h('span', { 'aria-hidden': 'true', html: icons[kind] || icons.visitors });
  }

  function smoothPath(points) {
    if (!points.length) return '';
    if (points.length === 1) return `M${points[0].x},${points[0].y} L${points[0].x + 1},${points[0].y}`;
    const clampY = (y, a, b) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), y));
    let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[i === 0 ? i : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = clampY(p1.y + (p2.y - p0.y) / 6, p1.y, p2.y);
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = clampY(p2.y - (p3.y - p1.y) / 6, p1.y, p2.y);
      d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
    }
    return d;
  }

  function buildSparkSvg(values, color = '#D8AA80', idSuffix = 's1') {
    const raw = Array.isArray(values) && values.length ? values : [0, 0, 0, 0];
    const series = raw.length === 1 ? [0, raw[0]] : raw.slice(-14);
    const w = 84;
    const hgt = 40;
    const maxVal = Math.max(1, ...series);
    const pts = series.map((val, idx) => ({
      x: (idx / Math.max(1, series.length - 1)) * w,
      y: hgt - 6 - ((Number(val) || 0) / maxVal) * (hgt - 12)
    }));
    const lineD = smoothPath(pts);
    const areaD = `${lineD} L${w},${hgt} L0,${hgt} Z`;
    return h('div', {
      class: 'wa-spark',
      'aria-hidden': 'true',
      html: `<svg viewBox="0 0 ${w} ${hgt}" width="100%" height="100%" preserveAspectRatio="none">
        <defs><linearGradient id="waSpark_${idSuffix}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity="0.34"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
        <path d="${areaD}" fill="url(#waSpark_${idSuffix})"/>
        <path d="${lineD}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
      </svg>`
    });
  }

  function buildVisitorTrendChart(trend) {
    const pointsData = Array.isArray(trend) && trend.length ? trend : [{ label: 'Today', visitors: 0, pageViews: 0, clicks: 0 }];
    const wrap = h('div', { class: 'wa-chart-wrap' });
    const tooltip = h('div', { class: 'wa-tooltip', hidden: true });
    const w = 680;
    const hgt = 220;
    const padL = 38;
    const padR = 14;
    const padT = 14;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = hgt - padT - padB;
    const rawMax = Math.max(4, ...pointsData.map((d) => Math.max(d.pageViews || 0, d.visitors || 0)));
    const yMax = Math.ceil(rawMax / 4) * 4;

    const toXY = (val, idx) => ({
      x: padL + (pointsData.length === 1 ? plotW / 2 : (idx / (pointsData.length - 1)) * plotW),
      y: padT + plotH - ((Number(val) || 0) / yMax) * plotH
    });

    const viewPts = pointsData.map((d, idx) => toXY(d.pageViews || 0, idx));
    const visPts = pointsData.map((d, idx) => toXY(d.visitors || 0, idx));

    const yGrid = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const y = (padT + plotH - t * plotH).toFixed(1);
      const label = Math.round(t * yMax);
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="rgba(207,235,223,0.1)" stroke-width="1"/><text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" fill="#A5B1AD" font-size="10.5">${label}</text>`;
    }).join('');

    const labelStep = Math.max(1, Math.ceil(pointsData.length / 7));
    const xLabels = pointsData.map((d, idx) => {
      if (idx % labelStep !== 0 && idx !== pointsData.length - 1) return '';
      const x = toXY(0, idx).x.toFixed(1);
      return `<text x="${x}" y="${hgt - 6}" text-anchor="middle" fill="#A5B1AD" font-size="10.5">${String(d.label || '').replace(/</g, '')}</text>`;
    }).join('');

    const viewLine = smoothPath(viewPts);
    const viewArea = `${viewLine} L${viewPts[viewPts.length - 1].x.toFixed(1)},${padT + plotH} L${viewPts[0].x.toFixed(1)},${padT + plotH} Z`;
    const visLine = smoothPath(visPts);
    const visArea = `${visLine} L${visPts[visPts.length - 1].x.toFixed(1)},${padT + plotH} L${visPts[0].x.toFixed(1)},${padT + plotH} Z`;

    const sliceW = plotW / Math.max(1, pointsData.length);
    const hoverCols = pointsData.map((_, idx) => {
      const cx = toXY(0, idx).x;
      return `<rect x="${(cx - sliceW / 2).toFixed(1)}" y="${padT}" width="${Math.max(8, sliceW).toFixed(1)}" height="${plotH}" fill="transparent" data-idx="${idx}" style="cursor:crosshair"/>`;
    }).join('');

    const lastVis = visPts[visPts.length - 1];
    const lastView = viewPts[viewPts.length - 1];
    const chartBox = h('div', {
      html: `<svg class="wa-chart-svg" viewBox="0 0 ${w} ${hgt}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="waAreaViews" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9C6F52" stop-opacity="0.28"/><stop offset="100%" stop-color="#9C6F52" stop-opacity="0.01"/></linearGradient>
          <linearGradient id="waAreaVisitors" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#D8AA80" stop-opacity="0.26"/><stop offset="100%" stop-color="#D8AA80" stop-opacity="0.01"/></linearGradient>
        </defs>
        ${yGrid}
        ${xLabels}
        <path d="${viewArea}" fill="url(#waAreaViews)"/>
        <path d="${viewLine}" fill="none" stroke="#9C6F52" stroke-width="2.4" stroke-linecap="round"/>
        <path d="${visArea}" fill="url(#waAreaVisitors)"/>
        <path d="${visLine}" fill="none" stroke="#D8AA80" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="${lastView.x.toFixed(1)}" cy="${lastView.y.toFixed(1)}" r="4" fill="#9C6F52"/>
        <circle cx="${lastVis.x.toFixed(1)}" cy="${lastVis.y.toFixed(1)}" r="4" fill="#D8AA80"/>
        ${hoverCols}
      </svg>`
    });

    chartBox.querySelectorAll('rect[data-idx]').forEach((rect) => {
      rect.addEventListener('mouseenter', () => {
        const d = pointsData[Number(rect.dataset.idx)];
        if (!d) return;
        tooltip.hidden = false;
        tooltip.replaceChildren(
          h('strong', { text: d.dateKey || d.label }),
          h('span', { style: 'color:#D8AA80', text: `Visitors: ${formatCompactNumber(d.visitors)}` }),
          h('span', { style: 'color:#9C6F52', text: `Page Views: ${formatCompactNumber(d.pageViews)}` }),
          h('span', { style: 'color:#A5B1AD', text: `Clicks: ${formatCompactNumber(d.clicks || 0)}` })
        );
      });
    });
    chartBox.addEventListener('mouseleave', () => { tooltip.hidden = true; });
    wrap.append(tooltip, chartBox);
    return wrap;
  }

  function buildSourcesDonut(sources) {
    const items = (sources && sources.items) || [];
    const total = (sources && sources.total) || 0;
    const colors = ['#D8AA80', '#9C6F52', '#6D4E3A', '#E8D0B8', '#6B7A77', '#3E4B48', '#2A3432'];
    const radius = 64;
    const circ = 2 * Math.PI * radius;
    let offset = 0;

    const segments = total > 0
      ? items.map((item, idx) => {
          const len = (item.count / total) * circ;
          const seg = `<circle cx="82" cy="82" r="${radius}" fill="none" stroke="${colors[idx % colors.length]}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"/>`;
          offset += len;
          return seg;
        }).join('')
      : `<circle cx="82" cy="82" r="${radius}" fill="none" stroke="rgba(207,235,223,0.14)" stroke-width="18"/>`;

    const donut = h('div', { class: 'wa-donut-wrap' },
      h('div', { html: `<svg viewBox="0 0 164 164" width="164" height="164" style="transform:rotate(-90deg)">${segments}</svg>` }),
      h('div', { class: 'wa-donut-center' },
        h('strong', { text: formatCompactNumber(total) }),
        h('span', { text: 'Total Sessions' })
      )
    );

    const legend = h('div', { class: 'wa-source-legend' },
      ...items.map((item, idx) => h('div', { class: 'wa-source-row' },
        h('i', { style: `background:${colors[idx % colors.length]}` }),
        h('span', { text: item.name }),
        h('strong', { text: `${item.pct.toFixed(1)}%` })
      ))
    );

    return h('div', { class: 'wa-sources-body' }, donut, legend);
  }

  async function fetchAnalyticsReport(range, from = '', to = '') {
    state.analyticsRange = range;
    if (range === 'custom') {
      state.analyticsFrom = from;
      state.analyticsTo = to;
    }
    state.analyticsLoading = true;
    state.analyticsError = '';
    renderTab();
    try {
      const qs = new URLSearchParams({ range });
      if (range === 'custom' && from && to) {
        qs.set('from', from);
        qs.set('to', to);
      }
      const res = await api(`/api/admin/analytics?${qs.toString()}`);
      state.analyticsReport = res.report;
      state.data.analyticsEnabled = res.enabled;
    } catch (err) {
      state.analyticsError = err.message || 'Could not load analytics report.';
    } finally {
      state.analyticsLoading = false;
      if (state.tab === 'overview') renderTab();
    }
  }

  function renderOverview() {
    const report = state.analyticsReport || state.data.analyticsReport;
    const { counts, reviews, activity } = state.data;

    if (!report) {
      dashContent.append(h('section', { class: 'wa-card' }, h('p', { class: 'a-empty', text: state.analyticsLoading ? 'Loading website analytics…' : 'Analytics report unavailable.' })));
      return;
    }

    const activeRange = state.analyticsRange || report.range || '30d';
    const rangeButtons = [
      ['1d', '1 Day'],
      ['7d', '7 Days'],
      ['30d', '30 Days'],
      ['90d', '3 Months'],
      ['365d', '1 Year'],
      ['custom', 'Custom']
    ];

    const fromInput = h('input', { type: 'date', value: state.analyticsFrom || report.from || '' });
    const toInput = h('input', { type: 'date', value: state.analyticsTo || report.to || '' });
    const customBar = activeRange === 'custom'
      ? h('div', { class: 'wa-custom-range' },
          h('span', { class: 'a-row-meta', text: 'From' }), fromInput,
          h('span', { class: 'a-row-meta', text: 'To' }), toInput,
          h('button', {
            class: 'a-btn a-btn-sm primary',
            type: 'button',
            text: 'Apply range',
            onclick: () => {
              if (!fromInput.value || !toInput.value) { toast('Choose both start and end dates.', true); return; }
              fetchAnalyticsReport('custom', fromInput.value, toInput.value);
            }
          })
        )
      : null;

    const exportQs = new URLSearchParams({ range: activeRange });
    if (activeRange === 'custom' && state.analyticsFrom && state.analyticsTo) {
      exportQs.set('from', state.analyticsFrom);
      exportQs.set('to', state.analyticsTo);
    }

    const header = h('header', { class: 'wa-header' },
      h('div', {},
        h('p', { class: 'wa-kicker', text: 'ANALYTICS' }),
        h('h2', { text: 'Website Analytics' }),
        h('p', { class: 'wa-sub', text: `Track visitors, engagement and performance on your portfolio (${report.from} to ${report.to} · Asia/Kolkata).` })
      ),
      h('div', { class: 'wa-controls' },
        h('div', { class: 'wa-filters', role: 'group', 'aria-label': 'Date range filter' },
          ...rangeButtons.map(([id, label]) => h('button', {
            class: `wa-filter-btn${activeRange === id ? ' is-active' : ''}`,
            type: 'button',
            text: label,
            onclick: () => {
              if (id === 'custom') {
                state.analyticsRange = 'custom';
                renderTab();
                return;
              }
              fetchAnalyticsReport(id);
            }
          }))
        ),
        h('a', {
          class: 'a-btn a-btn-sm wa-export-btn',
          href: `/api/admin/analytics/export?${exportQs.toString()}`,
          download: `km-analytics-${report.from}.csv`
        }, h('span', { text: 'Export CSV' }), h('span', { class: 'wa-export-arrow', 'aria-hidden': 'true', text: '↓' }))
      )
    );

    const statusNotice = state.analyticsError
      ? h('div', { class: 'wa-card', role: 'alert' }, h('p', { class: 'a-empty', text: state.analyticsError }))
      : (report.kpis.pageViews.value === 0
          ? h('div', { class: 'wa-card' }, h('p', { class: 'editor-inline-note', style: 'margin:0', text: state.data.analyticsEnabled ? 'No recorded visitor events yet for this date range. As visitors view pages and click links on your portfolio, real numbers will appear here automatically.' : 'Analytics tracking is currently paused by ANALYTICS_ENABLED=false.' }))
          : null);

    const compareLabel = report.spanDays === 1 ? 'vs previous day' : `vs previous ${report.spanDays} days`;
    const kpiCard = (label, iconKind, data, color, sparkId, compareVal) => {
      const delta = Number(data.changePct || 0);
      const deltaClass = delta > 0 ? '' : delta < 0 ? ' is-down' : ' is-flat';
      const arrow = delta > 0 ? '↑ ' : delta < 0 ? '↓ ' : '';
      return h('article', { class: 'wa-card wa-kpi-card' },
        h('div', { class: 'wa-kpi-top' },
          h('span', { class: `wa-kpi-icon${color === '#9C6F52' ? ' is-emerald' : ''}` }, waSvgIcon(iconKind)),
          h('span', { class: 'wa-kpi-label', text: label })
        ),
        h('div', { class: 'wa-kpi-body' },
          h('div', {},
            h('div', { class: 'wa-kpi-num-row' },
              h('strong', { class: 'wa-kpi-value', text: formatCompactNumber(data.value) }),
              h('span', { class: `wa-delta${deltaClass}`, text: `${arrow}${Math.abs(delta).toFixed(1)}%` })
            ),
            h('p', { class: 'wa-kpi-compare', text: `${compareLabel} (${formatCompactNumber(compareVal)})` })
          ),
          buildSparkSvg(data.spark, color, sparkId)
        )
      );
    };

    const rowOne = h('section', { class: 'wa-kpi-grid', 'aria-label': 'Primary metrics' },
      kpiCard('Total Visitors', 'visitors', report.kpis.visitors, '#D8AA80', 'vis', report.kpis.visitors.previous),
      kpiCard('Page Views', 'layers', report.kpis.pageViews, '#9C6F52', 'views', report.kpis.pageViews.previous),
      kpiCard('Total Clicks', 'cursor', report.kpis.clicks, '#D8AA80', 'clicks', report.kpis.clicks.previous),
      h('article', { class: 'wa-card wa-kpi-card' },
        h('div', { class: 'wa-kpi-top' },
          h('span', { class: 'wa-kpi-icon' }, waSvgIcon('bolt')),
          h('span', { class: 'wa-kpi-label', text: 'Active Now' })
        ),
        h('div', { class: 'wa-kpi-body' },
          h('div', {},
            h('div', { class: 'wa-kpi-num-row' },
              h('strong', { class: 'wa-kpi-value', text: formatCompactNumber(report.kpis.activeNow.value) }),
              h('span', { class: 'wa-live-dot', 'aria-hidden': 'true' })
            ),
            h('p', { class: 'wa-kpi-compare', text: 'Visitors on your website' })
          )
        )
      )
    );

    const trendCard = h('section', { class: 'wa-card' },
      h('div', { class: 'wa-trend-head' },
        h('div', {},
          h('h3', { class: 'wa-card-title', text: 'Visitor Trend' }),
          h('p', { class: 'wa-card-sub', text: 'Website visitors and page views over the selected period.' })
        ),
        h('div', { class: 'wa-legend' },
          h('span', {}, h('i', { style: 'background:#D8AA80' }), 'Visitors'),
          h('span', {}, h('i', { style: 'background:#9C6F52' }), 'Page Views')
        )
      ),
      buildVisitorTrendChart(report.trend)
    );

    const rtList = report.realtime.recent || [];
    const realtimeCard = h('aside', { class: 'wa-card' },
      h('div', { class: 'wa-rt-head' },
        h('h3', { class: 'wa-card-title', text: 'Real-Time Activity' }),
        h('span', { class: 'wa-live-pill' }, h('span', { class: 'wa-live-dot', 'aria-hidden': 'true' }), 'Live')
      ),
      h('div', { class: 'wa-rt-hero' },
        h('strong', { text: formatCompactNumber(report.realtime.activeVisitors) }),
        h('span', { text: '• Active Visitors (last 5 min)' })
      ),
      rtList.length
        ? h('div', { class: 'wa-rt-list' }, ...rtList.slice(0, 5).map((item) =>
            h('div', { class: 'wa-rt-item' },
              waSvgIcon(item.device === 'mobile' ? 'mobile' : item.device === 'tablet' ? 'tablet' : 'desktop'),
              h('span', { class: 'wa-rt-path', title: item.label ? `${item.path} · ${item.label}` : item.path, text: item.path }),
              h('span', { class: 'wa-rt-time', text: formatRelativeAgo(item.at) })
            )
          ))
        : h('p', { class: 'a-empty', style: 'margin-top:12px', text: 'No active visitor hits in this window yet.' })
    );

    const rowTwo = h('div', { class: 'wa-row-two' }, trendCard, realtimeCard);

    const shownPages = state.analyticsShowAllPages ? (report.allPages || []) : (report.topPages || []);
    const maxPageViews = Math.max(1, ...(shownPages.map((p) => p.views)));
    const topPagesCard = h('section', { class: 'wa-card' },
      h('div', { class: 'wa-card-head-row' },
        h('div', {},
          h('h3', { class: 'wa-card-title', text: 'Top Pages' }),
          h('p', { class: 'wa-card-sub', text: 'Most visited pages in this period.' })
        ),
        (report.allPages || []).length > 5
          ? h('button', {
              class: 'a-btn a-btn-sm',
              type: 'button',
              text: state.analyticsShowAllPages ? 'Show top 5' : 'View all pages',
              onclick: () => { state.analyticsShowAllPages = !state.analyticsShowAllPages; renderTab(); }
            })
          : null
      ),
      shownPages.length
        ? h('div', { class: 'wa-top-pages' }, ...shownPages.map((p, idx) =>
            h('div', { class: 'wa-page-row' },
              h('span', { class: 'wa-page-rank', text: String(idx + 1).padStart(2, '0') }),
              h('span', { class: 'wa-page-path', title: p.title, text: p.path === '/' ? '/ (Home)' : p.path }),
              h('strong', { class: 'wa-page-count', text: formatCompactNumber(p.views) }),
              h('div', { class: 'wa-bar-track' }, h('div', { class: 'wa-bar-fill', style: `width:${Math.max(4, Math.round((p.views / maxPageViews) * 100))}%` }))
            )
          ))
        : h('p', { class: 'a-empty', text: 'No page views recorded in this date range.' })
    );

    const sourcesCard = h('section', { class: 'wa-card' },
      h('div', { class: 'wa-card-head-row' },
        h('div', {},
          h('h3', { class: 'wa-card-title', text: 'Traffic Sources' }),
          h('p', { class: 'wa-card-sub', text: 'Where your visitors come from.' })
        )
      ),
      buildSourcesDonut(report.trafficSources)
    );

    const rowThree = h('div', { class: 'wa-row-three' }, topPagesCard, sourcesCard);

    const devicesCard = h('section', { class: 'wa-card' },
      h('h3', { class: 'wa-card-title', text: 'Devices' }),
      h('p', { class: 'wa-card-sub', text: 'Visitor breakdown by device.' }),
      h('div', { class: 'wa-device-list' },
        ...(report.devices.items || []).map((dev) =>
          h('div', { class: 'wa-device-row' },
            waSvgIcon(dev.key === 'mobile' ? 'mobile' : dev.key === 'tablet' ? 'tablet' : 'desktop'),
            h('span', { text: dev.name }),
            h('strong', { text: `${dev.pct.toFixed(1)}%` })
          )
        )
      )
    );

    const convDelta = Number(report.conversions.changePp || 0);
    const convDeltaStr = `${convDelta > 0 ? '↑ +' : convDelta < 0 ? '↓ ' : ''}${convDelta.toFixed(1)} pp`;
    const conversionCard = h('section', { class: 'wa-card wa-conv-card' },
      h('h3', { class: 'wa-card-title', text: 'Conversion Overview' }),
      h('p', { class: 'wa-card-sub', text: 'From visit to confirmed inquiry.' }),
      h('div', { class: 'wa-conv-stats' },
        h('div', {},
          h('div', { class: 'wa-kpi-num-row' },
            h('strong', { class: 'wa-conv-big', text: `${Number(report.conversions.rate || 0).toFixed(1)}%` }),
            h('span', { class: `wa-delta${convDelta < 0 ? ' is-down' : convDelta === 0 ? ' is-flat' : ''}`, text: convDeltaStr })
          ),
          h('span', { class: 'wa-conv-label', text: 'Conversion Rate' })
        ),
        h('div', {},
          h('strong', { class: 'wa-conv-big', text: formatCompactNumber(report.conversions.totalInquiries) }),
          h('span', { class: 'wa-conv-label', text: `Total Inquiries (${report.conversions.contactIntentClicks || 0} intent clicks)` })
        )
      ),
      buildSparkSvg(report.conversions.spark, '#D8AA80', 'conv')
    );

    const keyMetricsCard = h('section', { class: 'wa-card' },
      h('h3', { class: 'wa-card-title', text: `Key Metrics (${rangeButtons.find((b) => b[0] === activeRange)?.[1] || 'Period'})` }),
      h('div', { class: 'wa-key-cols' },
        h('div', { class: 'wa-key-col' },
          waSvgIcon('clock'),
          h('strong', { text: formatDurationShort(report.keyMetrics.avgEngagementSec) }),
          h('span', { text: 'Avg. Engagement' })
        ),
        h('div', { class: 'wa-key-col' },
          waSvgIcon('layers'),
          h('strong', { text: String(report.keyMetrics.pagesPerSession || 0) }),
          h('span', { text: 'Pages per Session' })
        ),
        h('div', { class: 'wa-key-col' },
          waSvgIcon('pulse'),
          h('strong', { text: `${Number(report.keyMetrics.bounceRate || 0).toFixed(1)}%` }),
          h('span', { text: 'Bounce Rate' })
        )
      )
    );

    const rowFour = h('div', { class: 'wa-row-four' }, devicesCard, conversionCard, keyMetricsCard);

    // Secondary Detailed Clicks, Projects, Browsers/OS, Scroll & Video Reports
    const adv = report.advanced || {};
    const advTabs = [
      ['buttons', 'Button & CTA Clicks'],
      ['projects', 'Project Performance'],
      ['tech', 'Browsers & OS'],
      ['engagement', 'Scroll Depth & Video']
    ];
    let advContent;
    if (state.analyticsDetailTab === 'projects') {
      const list = adv.projectStats || [];
      advContent = list.length
        ? h('div', { class: 'wa-adv-grid' }, ...list.map((p) => h('div', { class: 'wa-adv-item' }, h('span', { text: p.title }), h('strong', { text: `${p.views} views` }))))
        : h('p', { class: 'a-empty', text: 'No case study views recorded in this range yet.' });
    } else if (state.analyticsDetailTab === 'tech') {
      const browsers = (adv.browsers || []).map((b) => h('div', { class: 'wa-adv-item' }, h('span', { text: `Browser · ${b.name}` }), h('strong', { text: formatCompactNumber(b.count) })));
      const osList = (adv.operatingSystems || []).map((o) => h('div', { class: 'wa-adv-item' }, h('span', { text: `OS · ${o.name}` }), h('strong', { text: formatCompactNumber(o.count) })));
      advContent = (browsers.length || osList.length)
        ? h('div', { class: 'wa-adv-grid' }, ...browsers, ...osList)
        : h('p', { class: 'a-empty', text: 'No browser/OS data recorded in this range yet.' });
    } else if (state.analyticsDetailTab === 'engagement') {
      const scrolls = adv.scrollMilestones || {};
      const scrollItems = ['25', '50', '75', '100'].map((m) => h('div', { class: 'wa-adv-item' }, h('span', { text: `Scroll ${m}% reached` }), h('strong', { text: formatCompactNumber(scrolls[m] || 0) })));
      const videoItems = (adv.videoPlays || []).map((v) => h('div', { class: 'wa-adv-item' }, h('span', { text: `Video · ${v.label}` }), h('strong', { text: `${v.count} plays` })));
      advContent = h('div', { class: 'wa-adv-grid' }, ...scrollItems, ...videoItems);
    } else {
      const btns = adv.topButtons || [];
      advContent = btns.length
        ? h('div', { class: 'wa-adv-grid' }, ...btns.map((b) => h('div', { class: 'wa-adv-item' }, h('span', { title: b.label, text: b.label }), h('strong', { text: `${formatCompactNumber(b.count)} clicks` }))))
        : h('p', { class: 'a-empty', text: 'No button or navigation clicks recorded yet for this period.' });
    }

    const detailedCard = h('section', { class: 'wa-card' },
      h('div', { class: 'wa-advanced-head' },
        h('div', {},
          h('h3', { class: 'wa-card-title', text: 'Click Tracking & Detailed Reports' }),
          h('p', { class: 'wa-card-sub', text: 'Breakdown of clicked buttons, project case studies, browsers, scroll depth and video interactions.' })
        ),
        h('div', { class: 'wa-adv-tabs' },
          ...advTabs.map(([id, label]) => h('button', {
            class: `wa-filter-btn${state.analyticsDetailTab === id ? ' is-active' : ''}`,
            type: 'button',
            text: label,
            onclick: () => { state.analyticsDetailTab = id; renderTab(); }
          }))
        )
      ),
      advContent
    );

    const recentEnquiries = (state.data.enquiries || []).slice(0, 3);
    const pending = reviews.filter((review) => review.status === 'pending').slice(0, 3);
    const quickInboxRow = h('div', { class: 'wa-row-three' },
      h('section', { class: 'wa-card' },
        h('div', { class: 'wa-card-head-row' },
          h('div', {}, h('h3', { class: 'wa-card-title', text: `Unread Enquiries (${counts.unreadEnquiries || 0})` }), h('p', { class: 'wa-card-sub', text: 'Latest messages from website contact forms.' })),
          h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Open inbox →', onclick: () => { state.tab = 'enquiries'; renderNav(); renderTab(); } })
        ),
        recentEnquiries.length
          ? h('div', { class: 'a-list' }, ...recentEnquiries.map((enq) => enquiryRow(enq, true)))
          : h('p', { class: 'a-empty', text: 'No client enquiries received yet.' })
      ),
      h('section', { class: 'wa-card' },
        h('div', { class: 'wa-card-head-row' },
          h('div', {}, h('h3', { class: 'wa-card-title', text: `Pending Reviews (${counts.pendingReviews || 0})` }), h('p', { class: 'wa-card-sub', text: 'Approve customer reviews for public display.' })),
          h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Open reviews →', onclick: () => { state.tab = 'reviews'; renderNav(); renderTab(); } })
        ),
        pending.length
          ? h('div', { class: 'a-list' }, ...pending.map(reviewRowCompact))
          : h('p', { class: 'a-empty', text: 'No pending reviews.' })
      )
    );

    const recentSysActivity = h('section', { class: 'wa-card' },
      h('div', { class: 'wa-card-head-row' },
        h('div', {}, h('h3', { class: 'wa-card-title', text: 'CMS Quick Actions & Recent Activity' }), h('p', { class: 'wa-card-sub', text: `${counts.publishedProjects} published projects · ${counts.publishedServices} services · ${counts.media} media assets` })),
        h('div', { class: 'a-actions' },
          h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: '+ New project', onclick: () => { state.tab = 'projects'; state.projectId = 'new'; renderNav(); renderTab(); } }),
          h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Media library', onclick: () => { state.tab = 'media'; renderNav(); renderTab(); } })
        )
      ),
      activity.length
        ? h('div', { class: 'a-table-wrap' },
            h('table', { class: 'a-table' },
              h('thead', {}, h('tr', {}, h('th', { text: 'When' }), h('th', { text: 'Action' }), h('th', { text: 'Item' }), h('th', { text: 'By' }))),
              h('tbody', {}, ...activity.slice(0, 5).map((entry) =>
                h('tr', {},
                  h('td', { text: formatDate(entry.at) }),
                  h('td', {}, h('strong', { text: entry.action })),
                  h('td', { text: entry.entity + (entry.meta ? ` · ${entry.meta}` : '') }),
                  h('td', { text: entry.actor })
                )
              ))
            )
          )
        : h('p', { class: 'a-empty', text: 'No admin activity recorded yet.' })
    );

    dashContent.append(
      h('div', { class: 'wa-dashboard' },
        header,
        customBar,
        statusNotice,
        rowOne,
        rowTwo,
        rowThree,
        rowFour,
        detailedCard,
        quickInboxRow,
        recentSysActivity
      )
    );
  }

  function metric(value, label) {
    return h('div', { class: 'metric' }, h('strong', { text: String(value) }), h('span', { text: label }));
  }

  function reviewRowCompact(review) {
    return h('div', { class: 'a-row' },
      h('div', { class: 'a-row-main' },
        h('div', { class: 'a-row-title', text: `${review.displayName} — ${review.rating}/5` }),
        h('div', { class: 'a-row-meta', text: review.projectTitle })
      ),
      h('div', { class: 'a-row-actions' },
        h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: 'Approve', onclick: () => setReviewStatus(review.id, 'approved') }),
        h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Reject', onclick: () => setReviewStatus(review.id, 'rejected') })
      )
    );
  }

  /* ------------------------------- projects ------------------------------- */

  function projectViewsCount(slug) {
    const report = state.analyticsReport || state.data?.analyticsReport;
    const fromReport = (report?.advanced?.projectStats || []).find((p) => p.slug === slug);
    if (fromReport) return fromReport.views || 0;
    const top = (state.data?.analytics?.topProjects || []).find((p) => p.slug === slug);
    return top ? (top.views || 0) : 0;
  }

  function renderProjectStatusPill(project) {
    const label = project.archived ? 'Archived' : (project.status === 'published' ? 'Published' : 'Draft');
    const mod = project.archived ? 'is-archived' : (project.status === 'published' ? 'is-published' : 'is-draft');
    return h('span', { class: `prj-status-pill ${mod}`, text: label });
  }

  function renderCoverMediaThumb(url, alt, isVideoHint = false) {
    if (!url) return h('span', { class: 'project-cover-fallback', text: 'KM' });
    const found = (state.data.media || []).find((m) => m.url === url);
    if (isVideoHint || isVideoAsset(url, found)) {
      const vid = h('video', { src: adminMediaUrl(url), muted: 'muted', playsinline: 'playsinline', preload: 'metadata' });
      vid.muted = true;
      return vid;
    }
    const img = h('img', { src: adminMediaUrl(url), alt: alt || '', loading: 'lazy' });
    img.addEventListener('error', () => { img.replaceWith(h('span', { class: 'project-cover-fallback', text: 'No image' })); }, { once: true });
    return img;
  }

  function buildProjectActionMenu(project) {
    const wrap = h('div', { class: 'prj-menu-wrap' });
    const btn = h('button', {
      class: 'prj-menu-btn',
      type: 'button',
      'aria-label': `Actions for ${project.title}`,
      'aria-expanded': 'false',
      text: '⋯'
    });
    const pop = h('div', { class: 'prj-menu-pop', hidden: true });
    const close = () => {
      pop.hidden = true;
      pop.classList.remove('is-floating');
      btn.setAttribute('aria-expanded', 'false');
      if (pop.parentElement === document.body) wrap.append(pop);
    };
    const positionFloatingPop = () => {
      if (pop.hidden) return;
      const rect = btn.getBoundingClientRect();
      const popRect = pop.getBoundingClientRect();
      const margin = 12;
      let top = rect.bottom + 6;
      if (top + popRect.height > window.innerHeight - margin) {
        top = Math.max(margin, rect.top - popRect.height - 6);
      }
      const left = Math.max(margin, Math.min(window.innerWidth - popRect.width - margin, rect.right - popRect.width));
      pop.style.top = `${Math.round(top)}px`;
      pop.style.left = `${Math.round(left)}px`;
    };

    const items = [
      h('button', { type: 'button', text: 'View Details', onclick: () => { close(); state.projectId = null; state.projectDetailId = project.id; state.projectDetailSection = 'comments'; renderTab(); } }),
      h('button', { type: 'button', text: 'Edit Project', onclick: () => { close(); state.projectDetailId = null; state.projectId = project.id; renderTab(); } }),
      (project.archived || project.status !== 'published')
        ? h('button', { type: 'button', text: 'Publish', onclick: () => { close(); quickSetProjectStatus(project, 'published', false); } })
        : null,
      (project.archived || project.status !== 'draft')
        ? h('button', { type: 'button', text: 'Move to Draft', onclick: () => { close(); quickSetProjectStatus(project, 'draft', false); } })
        : null,
      h('a', { href: `/project/${project.slug}?preview=1`, target: '_blank', rel: 'noopener', text: 'Preview ↗', onclick: close }),
      h('button', { type: 'button', text: 'Duplicate', onclick: () => { close(); duplicateProject(project); } }),
      project.archived
        ? h('button', { type: 'button', text: 'Restore', onclick: () => { close(); restoreProject(project); } })
        : h('button', { type: 'button', text: 'Archive', onclick: () => { close(); archiveProject(project); } }),
      h('button', { class: 'is-danger', type: 'button', text: 'Delete Permanently', onclick: () => { close(); deleteProject(project); } })
    ].filter(Boolean);
    pop.append(...items);

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = pop.hidden;
      document.querySelectorAll('.prj-menu-pop').forEach((other) => {
        if (other !== pop) {
          other.hidden = true;
          other.classList.remove('is-floating');
        }
      });
      document.querySelectorAll('.prj-menu-btn[aria-expanded="true"], .revision-edit-btn[aria-expanded="true"]').forEach((otherBtn) => {
        if (otherBtn !== btn) otherBtn.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        document.body.append(pop);
        pop.classList.add('is-floating');
        pop.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        positionFloatingPop();
      } else {
        close();
      }
    });
    document.addEventListener('click', (e) => {
      if (!pop.hidden && !wrap.contains(e.target) && !pop.contains(e.target)) close();
    });
    window.addEventListener('resize', close, { passive: true });
    window.addEventListener('scroll', (e) => {
      if (!pop.hidden && e.target !== pop && !pop.contains(e.target)) close();
    }, { capture: true, passive: true });

    wrap.append(btn, pop);
    return wrap;
  }

  function renderProjects() {
    const projects = state.data.projects;
    const editing = state.projectId ? projects.find((p) => p.id === state.projectId) : null;

    const detailProject = state.projectDetailId ? projects.find((project) => project.id === state.projectDetailId) : null;
    if (detailProject) {
      dashContent.append(projectDetailsWorkspace(detailProject));
      return;
    }
    if (editing || state.projectId === 'new') {
      dashContent.append(projectWorkspace(projects, editing));
      return;
    }

    const search = input('projectSearch', state.projectSearch, { type: 'search', placeholder: 'Search projects…', 'aria-label': 'Search projects' });
    const status = select('projectStatus', state.projectStatus, [
      { value: 'all', label: 'All Statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }, { value: 'archived', label: 'Archived' }
    ]);
    const categories = [...new Set(projects.map((project) => project.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const category = select('projectCategory', state.projectCategory, [
      { value: 'all', label: 'All Categories' }, ...categories.map((value) => ({ value, label: value }))
    ]);
    const sort = select('projectSort', state.projectSort, [
      { value: 'site-order', label: 'Site Order' }, { value: 'updated', label: 'Newest First' }, { value: 'title', label: 'Title A–Z' }, { value: 'year', label: 'Year: Newest' }
    ]);

    const resultsHost = h('div');
    const countLabel = h('span', { role: 'status', 'aria-live': 'polite' });
    const paginationNums = h('div', { class: 'prj-pages-num' });
    const pageSizeSelect = select('projectPageSize', String(state.projectPageSize || 10), [
      { value: '6', label: '6 / page' },
      { value: '10', label: '10 / page' },
      { value: '20', label: '20 / page' },
      { value: '50', label: '50 / page' }
    ]);
    pageSizeSelect.classList.add('prj-page-size-select');
    pageSizeSelect.setAttribute('aria-label', 'Projects per page');

    const listBtn = h('button', {
      class: `prj-view-btn${state.projectLayout === 'list' ? ' is-active' : ''}`,
      type: 'button',
      title: 'List view',
      'aria-label': 'List view',
      html: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
      onclick: () => {
        state.projectLayout = 'list';
        listBtn.classList.add('is-active');
        gridBtn.classList.remove('is-active');
        updateResults();
      }
    });
    const gridBtn = h('button', {
      class: `prj-view-btn${state.projectLayout === 'grid' ? ' is-active' : ''}`,
      type: 'button',
      title: 'Grid view',
      'aria-label': 'Grid view',
      html: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
      onclick: () => {
        state.projectLayout = 'grid';
        gridBtn.classList.add('is-active');
        listBtn.classList.remove('is-active');
        updateResults();
      }
    });

    const updateResults = () => {
      const query = state.projectSearch.trim().toLocaleLowerCase();
      const filtered = projects.filter((project) => {
        const matchesQuery = !query || [project.title, project.client, project.slug, project.category].some((value) => String(value || '').toLocaleLowerCase().includes(query));
        const projectStatus = project.archived ? 'archived' : project.status;
        return matchesQuery && (state.projectStatus === 'all' || projectStatus === state.projectStatus) && (state.projectCategory === 'all' || project.category === state.projectCategory);
      });
      filtered.sort((a, b) => {
        if (state.projectSort === 'title') return String(a.title || '').localeCompare(String(b.title || ''));
        if (state.projectSort === 'year') return Number(b.year || 0) - Number(a.year || 0) || Number(a.order || 0) - Number(b.order || 0);
        if (state.projectSort === 'updated') return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
        return Number(a.order || 0) - Number(b.order || 0) || String(a.title || '').localeCompare(String(b.title || ''));
      });

      const pageSize = Math.max(1, Number(state.projectPageSize) || 10);
      const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
      state.projectPage = Math.min(state.projectPage, pageCount);
      const start = (state.projectPage - 1) * pageSize;
      const pageProjects = filtered.slice(start, start + pageSize);

      if (!pageProjects.length) {
        resultsHost.replaceChildren(h('p', { class: 'a-empty', style: 'padding:32px', text: projects.length ? 'No projects match those filters.' : 'No projects yet. Create your first case study to get started.' }));
      } else if (state.projectLayout === 'grid') {
        resultsHost.replaceChildren(
          h('div', { class: 'prj-cards-grid', style: 'padding: 18px;' }, ...pageProjects.map((p) => projectGridCard(p)))
        );
      } else {
        resultsHost.replaceChildren(
          h('div', { class: 'prj-table-wrap' },
            h('table', { class: 'prj-table' },
              h('thead', {},
                h('tr', {},
                  h('th', { text: 'Project' }),
                  h('th', { text: 'Category' }),
                  h('th', { text: 'Status' }),
                  h('th', { text: 'Updated' }),
                  h('th', { style: 'text-align:right', text: 'Actions' })
                )
              ),
              h('tbody', {}, ...pageProjects.map((p) => projectTableRow(p)))
            )
          )
        );
      }

      countLabel.textContent = filtered.length
        ? `Showing ${start + 1}–${Math.min(start + pageSize, filtered.length)} of ${filtered.length} projects · Page ${state.projectPage} of ${pageCount}`
        : 'Showing 0 projects';

      const goPage = (targetPage) => {
        state.projectPage = Math.max(1, Math.min(pageCount, targetPage));
        updateResults();
        resultsHost.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };

      paginationNums.replaceChildren(
        h('button', {
          class: 'prj-page-num-btn',
          type: 'button',
          text: '← Prev',
          disabled: state.projectPage <= 1,
          onclick: () => goPage(state.projectPage - 1)
        }),
        ...Array.from({ length: pageCount }, (_, i) => i + 1).map((num) =>
          h('button', {
            class: `prj-page-num-btn${state.projectPage === num ? ' is-active' : ''}`,
            type: 'button',
            text: String(num),
            onclick: () => goPage(num)
          })
        ),
        h('button', {
          class: 'prj-page-num-btn',
          type: 'button',
          text: 'Next →',
          disabled: state.projectPage >= pageCount,
          onclick: () => goPage(state.projectPage + 1)
        })
      );
    };

    const resetProjectPage = () => { state.projectPage = 1; updateResults(); };
    search.addEventListener('input', () => { state.projectSearch = search.value; resetProjectPage(); });
    status.addEventListener('change', () => { state.projectStatus = status.value; resetProjectPage(); });
    category.addEventListener('change', () => { state.projectCategory = category.value; resetProjectPage(); });
    sort.addEventListener('change', () => { state.projectSort = sort.value; resetProjectPage(); });
    pageSizeSelect.addEventListener('change', () => { state.projectPageSize = Number(pageSizeSelect.value) || 10; resetProjectPage(); });

    dashContent.append(
      h('div', { class: 'prj-page' },
        h('div', { class: 'prj-header' },
          h('div', {},
            h('p', { class: 'overview-eyebrow', text: 'PORTFOLIO' }),
            h('h2', { text: 'Projects' }),
            h('p', { text: 'Manage your portfolio projects, case studies, and visual work.' })
          ),
          h('div', { class: 'a-actions' },
            h('a', { class: 'a-btn a-btn-sm', href: '/', target: '_blank', rel: 'noopener', text: 'View site ↗' }),
            h('button', { class: 'a-btn primary', type: 'button', text: '+ New Project', onclick: () => { state.projectId = 'new'; renderTab(); } })
          )
        ),
        h('div', { class: 'prj-toolbar' },
          search,
          status,
          category,
          sort,
          h('div', { class: 'prj-view-toggle', role: 'group', 'aria-label': 'Projects layout toggle' }, listBtn, gridBtn)
        ),
        h('section', { class: 'prj-table-card' },
          resultsHost,
          h('div', { class: 'prj-table-foot' },
            countLabel,
            h('div', { class: 'prj-foot-right' }, pageSizeSelect, paginationNums)
          )
        )
      )
    );
    updateResults();
  }

  function projectTableRow(project) {
    const thumb = h('div', { class: 'prj-row-thumb' }, renderCoverMediaThumb(project.cover, project.coverAlt || project.title, project.coverKind === 'video'));
    return h('tr', {},
      h('td', {},
        h('div', { class: 'prj-cell-project' },
          thumb,
          h('div', { style: 'min-width:0' },
            h('div', { class: 'prj-row-title', text: project.title, onclick: () => { state.projectDetailId = project.id; state.projectId = null; state.projectDetailSection = 'comments'; renderTab(); } }),
            h('div', { class: 'prj-row-sub', text: `${project.subtitle || `/${project.slug}`}` })
          )
        )
      ),
      h('td', {}, h('span', { class: 'prj-cat-pill', text: project.category || 'Case study' })),
      h('td', {}, renderProjectStatusPill(project)),
      h('td', { style: 'font-size:12.5px; color:#A5B1AD; white-space:nowrap;', text: formatDate(project.updatedAt) }),
      h('td', {},
        h('div', { class: 'prj-row-actions' },
          h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Edit', onclick: () => { state.projectId = project.id; renderTab(); } }),
          (project.archived || project.status !== 'published')
            ? h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: 'Publish', onclick: () => quickSetProjectStatus(project, 'published', false) })
            : h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Draft', onclick: () => quickSetProjectStatus(project, 'draft', false) }),
          buildProjectActionMenu(project)
        )
      )
    );
  }

  function projectGridCard(project) {
    const views = projectViewsCount(project.slug);
    const mediaBox = h('div', { class: 'prj-card-media' },
      renderCoverMediaThumb(project.cover, project.coverAlt || project.title, project.coverKind === 'video')
    );
    mediaBox.addEventListener('click', () => {
      state.projectDetailId = project.id;
      state.projectId = null;
      state.projectDetailSection = 'comments';
      renderTab();
    });

    return h('article', { class: 'prj-grid-card' },
      mediaBox,
      buildProjectActionMenu(project),
      h('div', { class: 'prj-card-body' },
        h('div', { class: 'prj-row-title', text: project.title, onclick: () => { state.projectDetailId = project.id; state.projectId = null; renderTab(); } }),
        h('div', { class: 'prj-card-meta-row' },
          h('span', { class: 'prj-cat-pill', style: 'font-size:11px; padding:3px 9px;', text: project.category || 'Case study' }),
          renderProjectStatusPill(project)
        ),
        h('div', { class: 'prj-card-foot' },
          h('span', { text: project.year || formatDate(project.updatedAt) }),
          h('span', { text: `${views.toLocaleString('en-IN')} views` })
        )
      )
    );
  }

  function projectWorkspace(projects, selectedProject) {
    return projectEditor(selectedProject, projects);
  }

  function projectDetailsWorkspace(project) {
    const projectReviews = state.data.reviews.filter((review) => review.projectSlug === project.slug);
    const projectComments = (state.data.comments || []).filter((comment) => comment.projectSlug === project.slug);
    const approvedReviews = projectReviews.filter((review) => review.status === 'approved');
    const average = approvedReviews.length ? approvedReviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / approvedReviews.length : 0;
    const revisionEntries = (state.data.revisions || []).filter((revision) => revision.entityId === project.id);
    const totalViews = projectViewsCount(project.slug);

    const assets = [
      project.cover ? (() => {
        const foundCover = (state.data.media || []).find((asset) => asset.url === project.cover);
        return { url: project.cover, alt: project.coverAlt || project.title, kind: project.coverKind || (isVideoAsset(project.cover, foundCover) ? 'video' : 'image'), poster: foundCover?.playback?.poster || project.coverPlayback?.poster || '' };
      })() : null,
      ...(project.gallery || []).map((item) => {
        const rawUrl = typeof item === 'string' ? item : item.url;
        const found = (state.data.media || []).find((asset) => asset.url === rawUrl);
        return { url: rawUrl, alt: item.alt || found?.alt || project.title, kind: (found?.kind || (isVideoAsset(rawUrl, found) ? 'video' : item.kind || 'image')), poster: found?.playback?.poster || '' };
      })
    ].filter((a) => a && a.url);

    let selectedAsset = 0;
    const stageHost = h('div', { class: 'pd-stage' });
    const thumbStrip = h('div', { class: 'pd-thumbs' });
    const renderMedia = () => {
      const asset = assets[selectedAsset];
      stageHost.replaceChildren();
      if (asset) {
        let node;
        if (asset.kind === 'video') {
          node = h('video', { src: adminMediaUrl(asset.url), controls: 'controls', muted: 'muted', loop: 'loop', playsinline: 'playsinline', preload: 'metadata', poster: asset.poster || null });
        } else {
          node = h('img', { src: adminMediaUrl(asset.url), alt: asset.alt || '', loading: 'lazy' });
        }
        node.addEventListener('error', () => { node.replaceWith(h('span', { class: 'a-empty', text: 'Media unavailable' })); }, { once: true });
        stageHost.append(node);
      } else {
        stageHost.append(h('span', { class: 'a-empty', text: 'No project media yet' }));
      }
      thumbStrip.replaceChildren(...assets.map((asset, index) => h('button', {
        class: `pd-thumb-btn${selectedAsset === index ? ' is-active' : ''}`,
        type: 'button',
        'aria-label': `Preview media ${index + 1}`,
        onclick: () => { selectedAsset = index; renderMedia(); }
      },
        asset.kind === 'video' && !asset.poster
          ? h('video', { src: adminMediaUrl(asset.url), muted: 'muted', playsinline: 'playsinline', preload: 'metadata' })
          : h('img', { src: adminMediaUrl(asset.kind === 'video' ? asset.poster : asset.url), alt: asset.alt || '', loading: 'lazy' })
      )));
    };
    renderMedia();

    const tagsOrDeliverables = (project.tags && project.tags.length ? project.tags : project.deliverables) || [];
    const tabIds = ['comments', 'media', 'seo', 'versions'];
    const tabLabels = { comments: `Reviews & Comments (${projectReviews.length + projectComments.length})`, media: `All Media (${assets.length})`, seo: 'SEO Metadata', versions: `Revisions (${revisionEntries.length})` };
    const tabBar = h('nav', { class: 'project-detail-tabs', role: 'tablist', 'aria-label': 'Project details sections' });
    const panel = h('div', { class: 'project-detail-tab-panel' });
    const setSection = (section) => {
      state.projectDetailSection = section;
      tabBar.querySelectorAll('button').forEach((button) => {
        button.setAttribute('aria-selected', String(button.dataset.section === section));
      });
      panel.replaceChildren();
      if (section === 'comments') {
        panel.append(
          h('div', { class: 'wa-row-three' },
            h('section', { class: 'project-detail-subpanel' },
              h('div', { class: 'project-detail-subhead' }, h('div', {}, h('h3', { text: `Visitor comments (${projectComments.length})` }), h('p', { text: 'Moderation queue for this project.' }))),
              projectComments.length ? h('div', { class: 'a-list' }, ...projectComments.slice(0, 6).map(commentAdminCard)) : h('p', { class: 'a-empty', text: 'No visitor comments for this project yet.' })
            ),
            h('section', { class: 'project-detail-subpanel' },
              h('div', { class: 'project-detail-subhead' }, h('div', {}, h('h3', { text: `Customer reviews (${projectReviews.length})` }), h('p', { text: approvedReviews.length ? `Avg rating: ${average.toFixed(1)} / 5` : 'No approved reviews yet.' })), h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: '+ Add review', onclick: () => { state.tab = 'reviews'; renderNav(); renderTab(); } })),
              projectReviews.length ? h('div', { class: 'a-list' }, ...projectReviews.slice(0, 6).map(reviewAdminCard)) : h('p', { class: 'a-empty', text: 'No customer reviews for this project yet.' })
            )
          )
        );
      } else if (section === 'media') {
        panel.append(h('div', { class: 'project-detail-gallery' }, ...assets.map((asset, index) => h('button', { class: `project-detail-gallery-card${selectedAsset === index ? ' is-active' : ''}`, type: 'button', onclick: () => { selectedAsset = index; renderMedia(); setSection('media'); } }, asset.kind === 'video' && !asset.poster ? h('video', { src: adminMediaUrl(asset.url), muted: 'muted', playsinline: 'playsinline', preload: 'metadata' }) : h('img', { src: adminMediaUrl(asset.kind === 'video' ? asset.poster : asset.url), alt: asset.alt || '', loading: 'lazy' }), h('span', { text: `${asset.kind === 'video' ? 'Video' : 'Image'} · ${asset.alt || `Media ${index + 1}`}` })))));
      } else if (section === 'seo') {
        panel.append(h('div', { class: 'project-detail-read-grid' }, h('section', { class: 'project-detail-read-card' }, h('span', { text: 'SEO title' }), h('p', { text: project.seoTitle || project.title })), h('section', { class: 'project-detail-read-card' }, h('span', { text: 'SEO description' }), h('p', { text: project.seoDescription || project.shortDescription || '—' }))));
      } else {
        panel.append(revisionEntries.length ? h('div', { class: 'a-list' }, ...revisionEntries.map((revision) => h('article', { class: 'project-detail-version' }, h('div', {}, h('strong', { text: revision.label || revision.entityId }), h('span', { text: `${formatDate(revision.createdAt)} · ${revision.actor || 'Admin'}` })), chip(revision.type || 'revision', 'approved'), h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Compare', onclick: () => { state.expandedRevisionId = revision.id; state.tab = 'revisions'; state.projectDetailId = null; renderNav(); renderTab(); } })))) : h('p', { class: 'a-empty', text: 'No saved revisions for this project yet.' }));
      }
    };
    tabIds.forEach((section) => tabBar.append(h('button', { class: 'project-detail-tab', type: 'button', role: 'tab', dataset: { section }, 'aria-selected': String(state.projectDetailSection === section), onclick: () => setSection(section) }, tabLabels[section])));
    setSection(tabIds.includes(state.projectDetailSection) ? state.projectDetailSection : 'comments');

    return h('div', { class: 'pd-page' },
      h('div', { class: 'pd-breadcrumb' },
        h('button', { type: 'button', text: '← Projects', onclick: () => { state.projectDetailId = null; state.projectId = null; renderTab(); } }),
        h('span', { text: '>' }),
        h('strong', { style: 'color:#D8AA80', text: 'Project Details' })
      ),
      h('div', { class: 'pd-header' },
        h('div', {}, h('h2', { text: 'Project Details' }), h('p', { text: 'View and manage complete information about this project.' })),
        h('div', { class: 'a-actions' },
          h('a', { class: 'a-btn', href: `/project/${project.slug}`, target: '_blank', rel: 'noopener', text: 'View Live ↗' }),
          h('a', { class: 'a-btn', href: `/project/${project.slug}?preview=1`, target: '_blank', rel: 'noopener', text: 'Preview' }),
          h('button', { class: 'a-btn primary', type: 'button', text: 'Edit Project', onclick: () => { state.projectId = project.id; state.projectDetailId = null; renderTab(); } }),
          buildProjectActionMenu(project)
        )
      ),
      h('section', { class: 'pd-hero-card' },
        h('div', { class: 'pd-media-col' }, stageHost, thumbStrip),
        h('div', { class: 'pd-info-col' },
          h('h3', { text: project.title }),
          h('div', { class: 'pd-status-line' }, renderProjectStatusPill(project), h('span', { text: `Updated ${formatDate(project.updatedAt)}` })),
          project.shortDescription ? h('p', { style: 'margin:0; font-size:13.5px; line-height:1.65; color:#d5dedb;', text: project.shortDescription }) : null,
          h('div', { class: 'pd-meta-grid' },
            h('div', { class: 'pd-meta-item' }, h('span', { text: 'Year' }), h('strong', { text: project.year || '—' })),
            h('div', { class: 'pd-meta-item' }, h('span', { text: 'Category' }), h('strong', { text: project.category || 'Case Study' })),
            h('div', { class: 'pd-meta-item' }, h('span', { text: 'Visibility' }), h('strong', { text: project.archived ? 'Archived' : (project.status === 'published' ? 'Public' : 'Draft') })),
            h('div', { class: 'pd-meta-item' }, h('span', { text: 'Total Views' }), h('strong', { text: totalViews.toLocaleString('en-IN') }))
          ),
          tagsOrDeliverables.length ? h('div', {}, h('span', { style: 'display:block; font-size:12px; color:#A5B1AD; margin-bottom:8px;', text: 'Deliverables & Disciplines' }), h('div', { class: 'pd-tags' }, ...tagsOrDeliverables.slice(0, 8).map((t) => h('span', { class: 'pd-tag-chip', text: t })))) : null,
          h('div', { class: 'pd-links-grid' },
            h('a', { class: 'pd-link-card', href: `/project/${project.slug}`, target: '_blank', rel: 'noopener' },
              h('div', {}, h('strong', { text: 'Live Case Study' }), h('span', { text: `${location.origin}/project/${project.slug}` })),
              h('strong', { text: '↗' })
            ),
            h('a', { class: 'pd-link-card', href: `/project/${project.slug}?preview=1`, target: '_blank', rel: 'noopener' },
              h('div', {}, h('strong', { text: 'Admin Draft Preview' }), h('span', { text: `/project/${project.slug}?preview=1` })),
              h('strong', { text: '↗' })
            )
          )
        )
      ),
      h('section', { class: 'pd-summary-card' },
        h('h3', { class: 'wa-card-title', text: 'Case Study Summary' }),
        h('div', { class: 'pd-summary-cols' },
          h('div', { class: 'pd-summary-col' }, h('h4', { text: 'Challenge' }), h('p', { text: project.challenge || 'No challenge summary written yet.' })),
          h('div', { class: 'pd-summary-col' }, h('h4', { text: 'Approach & Process' }), h('p', { text: project.approach || 'No process notes written yet.' })),
          h('div', { class: 'pd-summary-col' }, h('h4', { text: 'Outcome' }), h('p', { text: project.outcome || 'No verified outcome notes added yet.' }))
        )
      ),
      tabBar,
      panel
    );
  }

  async function quickSetProjectStatus(project, nextStatus, nextArchived = false) {
    try {
      const { id, createdAt, updatedAt, ...rest } = project;
      await api(`/api/admin/projects/${project.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...rest, status: nextStatus, archived: nextArchived })
      });
      toast(nextStatus === 'published' ? `“${project.title}” published.` : `“${project.title}” moved to Draft.`);
      await loadData();
    } catch (err) {
      toast(err.message || 'Could not update project status.', true);
    }
  }

  async function duplicateProject(project) {
    const { id, createdAt, updatedAt, archived, ...copy } = project;
    copy.title = `${project.title} copy`;
    copy.slug = `${project.slug}-copy`;
    copy.status = 'draft';
    copy.archived = false;
    try {
      const result = await api('/api/admin/projects', { method: 'POST', body: JSON.stringify(copy) });
      toast('Draft copy created. Review the slug, images and content before publishing.');
      await loadData();
      state.projectId = result.project.id;
      state.tab = 'projects';
      renderNav(); renderTab();
    } catch (err) { toast(err.message, true); }
  }

  function projectEditor(project, projectsList = []) {
    const isNew = !project;
    const v = (key, fallback) => (project && project[key] !== undefined && project[key] !== null ? project[key] : fallback);

    const title = input('title', v('title', ''), { required: 'required' });
    const slug = input('slug', v('slug', ''), { placeholder: 'auto-from-title' });
    const subtitle = input('subtitle', v('subtitle', ''));
    const client = input('client', v('client', ''));
    const category = input('category', v('category', ''));
    const year = input('year', v('year', ''));
    const order = input('order', v('order', 99), { type: 'number', min: '0', max: '999' });
    const status = select('status', v('status', 'draft'), [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }]);
    const shortDescription = textarea('shortDescription', v('shortDescription', ''), { rows: 2 });
    const challenge = textarea('challenge', v('challenge', ''), { rows: 4 });
    const approach = textarea('approach', v('approach', ''), { rows: 4 });
    const outcome = textarea('outcome', v('outcome', ''), { rows: 2 });
    const deliverables = textarea('deliverables', (v('deliverables', []) || []).join('\n'), { rows: 4, placeholder: 'One per line' });
    const tags = textarea('tags', (v('tags', []) || []).join('\n'), { rows: 2, placeholder: 'One per line' });
    const facts = textarea('facts', (v('facts', []) || []).map((f) => `${f.value} | ${f.label}`).join('\n'), { rows: 3, placeholder: 'Value | Label' });
    const services = input('services', (v('services', []) || []).join(', '), { placeholder: 'identity-systems, digital-design' });
    const cover = input('cover', v('cover', ''));
    const coverAlt = input('coverAlt', v('coverAlt', ''));
    const gallery = textarea('gallery', (v('gallery', []) || []).map((g) => `${g.url} | ${g.alt || ''}`).join('\n'), { rows: 3, placeholder: '/uploads/image.jpg | Alt text' });
    const seoTitle = input('seoTitle', v('seoTitle', ''));
    const seoDescription = textarea('seoDescription', v('seoDescription', ''), { rows: 2 });
    const message = h('p', { class: 'auth-note', 'aria-live': 'polite', text: '' });
    const picker = mediaPicker(cover, true);
    const galleryPicker = galleryMediaPicker(gallery);
    const galleryPickerSelect = galleryPicker ? galleryPicker.querySelector('select') : null;
    let customCoverPlayback = v('coverPlayback', null);
    let archivedOverride = null;

    const findMediaByUrl = (url) => (state.data.media || []).find((m) => m.url === url) || null;

    const registerMediaLocally = (mediaItem) => {
      if (!mediaItem || !mediaItem.url) return;
      state.data.media = state.data.media || [];
      if (!state.data.media.some((m) => m.id === mediaItem.id || m.url === mediaItem.url)) {
        state.data.media.unshift(mediaItem);
      }
      refreshMediaPickerOptions(picker, true);
      refreshMediaPickerOptions(galleryPickerSelect, true);
    };

    const renderPreviewThumbMedia = (url) => {
      if (!url) return h('span', { 'aria-hidden': 'true', text: 'KM' });
      const found = findMediaByUrl(url);
      if (isVideoAsset(url, found)) {
        const vid = h('video', { src: adminMediaUrl(url), muted: 'muted', playsinline: 'playsinline', preload: 'metadata' });
        vid.muted = true;
        return vid;
      }
      return h('img', { src: adminMediaUrl(url), alt: '' });
    };

    const editorPreview = h('div', { class: 'project-preview-summary' },
      h('span', { class: 'project-preview-thumb' }, renderPreviewThumbMedia(cover.value)),
      h('div', {}, h('strong', { text: title.value || 'Untitled project' }), h('p', { class: 'a-row-meta', text: `/${slug.value || 'project-slug'} · ${status.value}` }))
    );
    const coverStage = h('div', { class: 'project-cover-stage', role: 'button', tabindex: '0', title: 'Click or drop an image or video to upload cover (also saved to Media Library)' });
    const coverFileInput = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime', hidden: true });
    const coverUploadStatus = h('p', { class: 'project-upload-status', hidden: true, text: '' });
    const coverUploadBtn = h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: '↑ Upload cover image / video', onclick: () => coverFileInput.click() });
    const handleCoverFile = async (file) => {
      if (!file) return;
      const isVid = (file.type || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
      const maxSize = isVid ? 50 * 1024 * 1024 : 100 * 1024 * 1024;
      if (file.size > maxSize) {
        toast(isVid ? 'Cover video must be 50 MB or smaller.' : 'Cover image must be 100 MB or smaller.', true);
        return;
      }
      coverUploadBtn.disabled = true;
      coverUploadStatus.hidden = false;
      coverUploadStatus.textContent = `Uploading ${file.name} to Media Library…`;
      try {
        const cleanAlt = coverAlt.value.trim() || (title.value.trim() ? `${title.value.trim()} — Cover Artwork` : file.name.replace(/\.[^.]+$/, ''));
        const collectionName = title.value.trim() || slug.value.trim() || '';
        const res = await uploadMediaFile(file, cleanAlt, collectionName);
        if (res && res.media) {
          registerMediaLocally(res.media);
          cover.value = res.media.url;
          if (res.media.playback) customCoverPlayback = res.media.playback;
          if (!coverAlt.value.trim()) coverAlt.value = res.media.alt || cleanAlt;
          cover.dispatchEvent(new Event('input', { bubbles: true }));
          if (picker) picker.value = res.media.url;
          state.projectDirty = true;
          toast(isVid ? 'Successfully uploaded cover video to Media Library.' : 'Successfully uploaded cover image to Media Library.');
        }
      } catch (err) {
        toast(err.message || 'Cover upload failed.', true);
      } finally {
        coverUploadBtn.disabled = false;
        coverUploadStatus.hidden = true;
        coverFileInput.value = '';
      }
    };
    coverFileInput.addEventListener('change', () => handleCoverFile(coverFileInput.files && coverFileInput.files[0]));
    coverStage.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('video')) return;
      coverFileInput.click();
    });
    coverStage.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); coverFileInput.click(); }
    });
    coverStage.addEventListener('dragover', (e) => { e.preventDefault(); coverStage.classList.add('is-dragover'); });
    coverStage.addEventListener('dragleave', () => coverStage.classList.remove('is-dragover'));
    coverStage.addEventListener('drop', (e) => {
      e.preventDefault();
      coverStage.classList.remove('is-dragover');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleCoverFile(file);
    });

    const refreshCoverStage = () => {
      if (!cover.value) {
        coverStage.replaceChildren(
          h('div', { class: 'project-cover-stage-empty' }, h('span', { 'aria-hidden': 'true', text: '＋' }), h('span', { text: 'Click or drop image or video to upload cover' }), h('small', { text: 'Saved automatically to Media Library' }))
        );
        return;
      }
      const coverMedia = findMediaByUrl(cover.value);
      if (isVideoAsset(cover.value, coverMedia)) {
        const pb = (coverMedia && coverMedia.playback) || customCoverPlayback || { autoplay: true, loop: true, muted: true, controls: true };
        const vid = h('video', {
          src: adminMediaUrl(cover.value),
          controls: 'controls',
          loop: pb.loop !== false ? 'loop' : null,
          muted: pb.muted !== false ? 'muted' : null,
          autoplay: pb.autoplay !== false && pb.muted !== false ? 'autoplay' : null,
          playsinline: 'playsinline',
          preload: 'metadata',
          poster: pb.poster || null,
          'aria-label': coverAlt.value || `${title.value || 'Project'} cover video preview`
        });
        vid.loop = pb.loop !== false;
        vid.muted = pb.muted !== false;
        vid.playsInline = true;
        if (pb.autoplay !== false && vid.muted) {
          vid.autoplay = true;
          vid.addEventListener('canplay', () => { vid.play().catch(() => {}); }, { once: true });
        }
        coverStage.replaceChildren(vid);
        return;
      }
      coverStage.replaceChildren(
        h('img', { src: adminMediaUrl(cover.value), alt: coverAlt.value || `${title.value || 'Project'} cover preview`, loading: 'lazy' })
      );
    };
    refreshCoverStage();

    const galleryHeadingCount = h('h4', { text: `Project gallery (${lines(gallery.value).length})` });
    const galleryFileInput = h('input', { type: 'file', multiple: true, accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime', hidden: true });
    const galleryUploadStatus = h('p', { class: 'project-upload-status', hidden: true, text: '' });
    const galleryUploadBtn = h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: '↑ Upload images / videos', onclick: () => galleryFileInput.click() });
    galleryFileInput.addEventListener('change', async () => {
      const files = Array.from(galleryFileInput.files || []);
      if (!files.length) return;
      galleryUploadBtn.disabled = true;
      galleryUploadStatus.hidden = false;
      let addedCount = 0;
      const collectionName = title.value.trim() || slug.value.trim() || '';
      try {
        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          galleryUploadStatus.textContent = `Uploading ${i + 1} of ${files.length}: ${file.name}…`;
          const altLabel = title.value.trim() ? `${title.value.trim()} — ${file.name.replace(/\.[^.]+$/, '')}` : file.name.replace(/\.[^.]+$/, '');
          const res = await uploadMediaFile(file, altLabel, collectionName);
          if (res && res.media) {
            registerMediaLocally(res.media);
            const currentLines = lines(gallery.value);
            const line = `${res.media.url} | ${res.media.alt || res.media.filename}`;
            if (!currentLines.some((val) => val.startsWith(`${res.media.url} |`) || val === res.media.url)) {
              gallery.value = [...currentLines, line].join('\n');
              gallery.dispatchEvent(new Event('input', { bubbles: true }));
            }
            addedCount += 1;
          }
        }
        if (addedCount) {
          state.projectDirty = true;
          toast(`Successfully uploaded ${addedCount} file${addedCount === 1 ? '' : 's'} to gallery.`);
        }
      } catch (err) {
        toast(err.message || 'Gallery upload failed.', true);
      } finally {
        galleryUploadBtn.disabled = false;
        galleryUploadStatus.hidden = true;
        galleryFileInput.value = '';
      }
    });

    const galleryPreview = h('div', { class: 'project-gallery-preview' });
    let draggedGalleryIndex = null;
    const reorderGalleryItems = (fromIdx, toIdx) => {
      if (fromIdx === null || toIdx === null || fromIdx === toIdx) return;
      const current = lines(gallery.value);
      if (fromIdx < 0 || fromIdx >= current.length || toIdx < 0 || toIdx >= current.length) return;
      const [moved] = current.splice(fromIdx, 1);
      current.splice(toIdx, 0, moved);
      gallery.value = current.join('\n');
      gallery.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const refreshGalleryPreview = () => {
      const items = lines(gallery.value).map((line) => {
        const [url, alt = ''] = line.split('|').map((part) => part.trim());
        return { url, alt };
      }).filter((item) => item.url);
      galleryHeadingCount.textContent = `Project gallery (${items.length})`;
      galleryPreview.replaceChildren(...(items.length
        ? items.map((item, index) => {
            const removeBtn = h('button', {
              class: 'gallery-thumb-remove',
              type: 'button',
              title: 'Remove from this gallery (file stays in Media Library)',
              'aria-label': `Remove gallery item ${index + 1}`,
              text: '×',
              onclick: () => {
                const updated = lines(gallery.value).filter((_, idx) => idx !== index);
                gallery.value = updated.join('\n');
                gallery.dispatchEvent(new Event('input', { bubbles: true }));
              }
            });
            const isVid = /\.(mp4|webm|mov|ogg|m4v)($|\?)/i.test(item.url);
            const mediaEl = isVid
              ? h('video', { src: adminMediaUrl(item.url), muted: true, playsinline: true, preload: 'metadata' })
              : h('img', { src: adminMediaUrl(item.url), alt: item.alt || `Gallery image ${index + 1}`, loading: 'lazy' });
            const wrap = h('div', {
              class: 'project-gallery-preview-item',
              draggable: 'true',
              title: `${item.alt || `Gallery item ${index + 1}`} — drag to reorder`,
              'data-gallery-index': String(index)
            },
            mediaEl,
            h('span', { text: String(index + 1) }),
            removeBtn);
            wrap.addEventListener('dragstart', (e) => {
              draggedGalleryIndex = index;
              wrap.classList.add('is-dragging');
              if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(index));
              }
            });
            wrap.addEventListener('dragover', (e) => {
              if (draggedGalleryIndex === null || draggedGalleryIndex === index) return;
              e.preventDefault();
              wrap.classList.add('is-drop-target');
            });
            wrap.addEventListener('dragleave', () => wrap.classList.remove('is-drop-target'));
            wrap.addEventListener('drop', (e) => {
              e.preventDefault();
              wrap.classList.remove('is-drop-target');
              const from = draggedGalleryIndex;
              draggedGalleryIndex = null;
              reorderGalleryItems(from, index);
            });
            wrap.addEventListener('dragend', () => {
              draggedGalleryIndex = null;
              galleryPreview.querySelectorAll('.project-gallery-preview-item').forEach((n) => n.classList.remove('is-dragging', 'is-drop-target'));
            });
            mediaEl.addEventListener('error', () => {
              wrap.classList.add('is-broken');
              wrap.title = `Unavailable file (${item.url}) — click × to remove`;
              if (!wrap.querySelector('.gallery-thumb-broken')) {
                wrap.append(h('em', { class: 'gallery-thumb-broken', text: 'Unavailable' }));
              }
            }, { once: true });
            return wrap;
          })
        : [h('p', { class: 'project-cover-stage-empty', text: 'Gallery images will appear here after you upload or add them.' })]));
    };
    refreshGalleryPreview();
    const videoSettingsHost = h('div', { class: 'project-video-list' });
    const refreshVideoSettingsPanel = () => {
      const videoEntries = [];
      const seen = new Set();
      const addEntry = (url, roleLabel) => {
        if (!url || seen.has(url)) return;
        const mediaItem = findMediaByUrl(url);
        if (!isVideoAsset(url, mediaItem)) return;
        seen.add(url);
        videoEntries.push({ url, roleLabel, mediaItem });
      };
      if (cover.value.trim()) addEntry(cover.value.trim(), 'Featured Cover Video');
      lines(gallery.value).forEach((line, idx) => {
        const url = line.split('|')[0].trim();
        addEntry(url, `Gallery Video #${idx + 1}`);
      });

      if (!videoEntries.length) {
        videoSettingsHost.replaceChildren(
          h('div', { class: 'project-video-empty', text: 'No videos linked to this project cover or gallery yet. Upload or pick a .mp4 / .webm / .mov video in the Media tab.' })
        );
        return;
      }

      videoSettingsHost.replaceChildren(...videoEntries.map(({ url, roleLabel, mediaItem }) => {
        const pb = (mediaItem && mediaItem.playback) || (cover.value.trim() === url ? customCoverPlayback : null) || {
          autoplay: true, loop: true, muted: true, controls: true, playsInline: true, pauseOffscreen: true, clickToPlay: false, playbackRate: 1, objectFit: 'contain', aspectRatio: 'auto', preload: 'metadata'
        };
        const thumbVid = h('video', {
          src: adminMediaUrl(url),
          muted: 'muted',
          loop: pb.loop !== false ? 'loop' : null,
          autoplay: pb.autoplay ? 'autoplay' : null,
          playsinline: 'playsinline',
          preload: 'metadata'
        });
        thumbVid.muted = true;
        thumbVid.loop = pb.loop !== false;
        const flagsLabel = h('span', {
          class: 'project-video-flags',
          text: [pb.autoplay ? 'Autoplay' : 'Manual play', pb.loop ? 'Loop' : 'Play once', pb.muted !== false ? 'Muted' : 'Sound on', pb.controls !== false ? 'Controls' : 'Clean frame'].join(' · ')
        });
        const card = h('div', { class: 'project-video-card' });
        const cb = (key, labelText, initial) => h('label', {},
          h('input', { type: 'checkbox', checked: Boolean(initial), dataset: { vplay: key } }),
          ` ${labelText}`
        );
        const speedSelect = select('vPlaybackRate', pb.playbackRate || 1, [0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => ({ value: r, label: `${r}×` })));
        const fitSelect = select('vObjectFit', pb.objectFit || 'contain', [
          { value: 'contain', label: 'Full frame (contain)' },
          { value: 'cover', label: 'Fill crop (cover)' }
        ]);
        const ratioSelect = select('vAspectRatio', pb.aspectRatio || 'auto', [
          { value: 'auto', label: 'Natural (auto)' },
          { value: '16:9', label: '16:9 widescreen' },
          { value: '4:3', label: '4:3' },
          { value: '1:1', label: '1:1 square' },
          { value: '9:16', label: '9:16 vertical' }
        ]);
        const preloadSelect = select('vPreload', pb.preload || 'metadata', [
          { value: 'metadata', label: 'Metadata' },
          { value: 'auto', label: 'Auto' },
          { value: 'none', label: 'None' }
        ]);
        const saveVideoBtn = h('button', {
          class: 'a-btn a-btn-sm primary',
          type: 'button',
          text: 'Save video settings',
          onclick: async () => {
            const nextPlayback = {
              ...(pb || {}),
              autoplay: card.querySelector('[data-vplay="autoplay"]').checked,
              loop: card.querySelector('[data-vplay="loop"]').checked,
              muted: card.querySelector('[data-vplay="muted"]').checked,
              controls: card.querySelector('[data-vplay="controls"]').checked,
              playsInline: card.querySelector('[data-vplay="playsInline"]').checked,
              pauseOffscreen: card.querySelector('[data-vplay="pauseOffscreen"]').checked,
              clickToPlay: card.querySelector('[data-vplay="clickToPlay"]').checked,
              playbackRate: Number(speedSelect.value) || 1,
              objectFit: fitSelect.value,
              aspectRatio: ratioSelect.value,
              preload: preloadSelect.value
            };
            saveVideoBtn.disabled = true;
            try {
              if (mediaItem && mediaItem.id) {
                const updated = await api(`/api/admin/media/${mediaItem.id}`, {
                  method: 'PUT',
                  body: JSON.stringify({ playback: nextPlayback })
                });
                mediaItem.playback = (updated && updated.media && updated.media.playback) || nextPlayback;
              }
              if (cover.value.trim() === url) {
                customCoverPlayback = nextPlayback;
              }
              flagsLabel.textContent = [nextPlayback.autoplay ? 'Autoplay' : 'Manual play', nextPlayback.loop ? 'Loop' : 'Play once', nextPlayback.muted ? 'Muted' : 'Sound on', nextPlayback.controls ? 'Controls' : 'Clean frame'].join(' · ');
              thumbVid.loop = nextPlayback.loop;
              refreshCoverStage();
              toast('Video playback settings saved.');
            } catch (err) {
              toast(err.message || 'Could not save video settings.', true);
            } finally {
              saveVideoBtn.disabled = false;
            }
          }
        });

        card.append(
          h('div', { class: 'project-video-row' },
            h('span', { class: 'project-video-thumb' }, thumbVid),
            h('div', {},
              h('strong', { text: (mediaItem && (mediaItem.filename || mediaItem.alt)) || roleLabel }),
              h('span', { text: `${roleLabel} · ${(pb.playbackRate || 1)}× speed · ${pb.aspectRatio || 'auto'}` })
            ),
            flagsLabel
          ),
          h('div', { class: 'project-video-controls-grid' },
            h('div', { class: 'project-video-toggles' },
              cb('autoplay', 'Autoplay', pb.autoplay === true),
              cb('loop', 'Loop continuously', pb.loop === true),
              cb('muted', 'Muted', pb.muted !== false),
              cb('controls', 'Show controls', pb.controls !== false),
              cb('playsInline', 'Play inline', pb.playsInline !== false),
              cb('pauseOffscreen', 'Pause offscreen', pb.pauseOffscreen !== false),
              cb('clickToPlay', 'Click to play', pb.clickToPlay === true)
            ),
            h('div', { class: 'project-video-selects' },
              field('Speed', speedSelect),
              field('Frame fit', fitSelect),
              field('Aspect ratio', ratioSelect),
              field('Preload', preloadSelect)
            ),
            h('div', { class: 'project-video-card-foot' },
              h('span', { class: 'a-row-meta', text: mediaItem ? 'Synced across project cover, gallery & Media Library.' : 'External URL — save project to keep cover settings.' }),
              saveVideoBtn
            )
          )
        );
        return card;
      }));
    };
    refreshVideoSettingsPanel();
    cover.addEventListener('input', () => { refreshCoverStage(); refreshVideoSettingsPanel(); });
    coverAlt.addEventListener('input', refreshCoverStage);
    title.addEventListener('input', refreshCoverStage);
    gallery.addEventListener('input', () => { refreshGalleryPreview(); refreshVideoSettingsPanel(); });
    const videoManageButton = h('button', { class: 'a-btn', type: 'button', text: 'Manage in Media Library ↗', onclick: () => {
      if (!confirmProjectExit()) return;
      state.projectDirty = false; state.projectId = null; state.tab = 'media'; renderNav(); renderTab();
    } });
    const switcherSelect = h('select', { class: 'a-select', style: 'width:auto; min-width:190px; padding:6px 10px; font-size:12px;', 'aria-label': 'Switch project' },
      h('option', { value: 'new', selected: isNew, text: '+ New Project' }),
      ...(projectsList || []).map((p) => h('option', { value: p.id, selected: !isNew && p.id === project.id, text: p.title }))
    );
    switcherSelect.addEventListener('change', () => {
      if (switcherSelect.value !== (isNew ? 'new' : project.id) && !confirmProjectExit()) {
        switcherSelect.value = isNew ? 'new' : project.id;
        return;
      }
      state.projectDirty = false;
      state.projectId = switcherSelect.value;
      renderTab();
    });

    const initialArchived = Boolean(project && project.archived);
    let currentArchivedState = initialArchived;
    const statusPillDraft = h('button', { class: 'pe-status-pill', type: 'button', text: '● Draft' });
    const statusPillPublished = h('button', { class: 'pe-status-pill', type: 'button', text: '● Published' });
    const statusPillArchived = h('button', { class: 'pe-status-pill', type: 'button', text: '● Archived' });

    const syncVisibilityPills = () => {
      statusPillDraft.classList.toggle('is-active', !currentArchivedState && status.value === 'draft');
      statusPillPublished.classList.toggle('is-active', !currentArchivedState && status.value === 'published');
      statusPillArchived.classList.toggle('is-active', currentArchivedState);
    };
    statusPillDraft.addEventListener('click', () => {
      currentArchivedState = false;
      archivedOverride = false;
      status.value = 'draft';
      status.dispatchEvent(new Event('change', { bubbles: true }));
      syncVisibilityPills();
    });
    statusPillPublished.addEventListener('click', () => {
      currentArchivedState = false;
      archivedOverride = false;
      status.value = 'published';
      status.dispatchEvent(new Event('change', { bubbles: true }));
      syncVisibilityPills();
    });
    statusPillArchived.addEventListener('click', () => {
      currentArchivedState = true;
      archivedOverride = true;
      state.projectDirty = true;
      saveHint.textContent = 'Unsaved changes';
      syncVisibilityPills();
    });
    syncVisibilityPills();

    const shortDescCounter = h('span', { class: 'a-row-meta', text: `${(shortDescription.value || '').length} / 300` });
    shortDescription.addEventListener('input', () => { shortDescCounter.textContent = `${(shortDescription.value || '').length} / 300`; });
    const seoTitleCounter = h('span', { class: 'a-row-meta', text: `${(seoTitle.value || '').length} / 60` });
    seoTitle.addEventListener('input', () => { seoTitleCounter.textContent = `${(seoTitle.value || '').length} / 60`; });
    const seoDescCounter = h('span', { class: 'a-row-meta', text: `${(seoDescription.value || '').length} / 160` });
    seoDescription.addEventListener('input', () => { seoDescCounter.textContent = `${(seoDescription.value || '').length} / 160`; });

    const saveHint = h('span', { class: 'editor-save-hint', text: 'Unsaved edits save only when you choose.' });
    const triggerDraftSave = () => {
      status.value = 'draft';
      currentArchivedState = false;
      archivedOverride = false;
      syncVisibilityPills();
      form.requestSubmit();
    };
    const triggerPublishSave = () => {
      status.value = 'published';
      currentArchivedState = false;
      archivedOverride = false;
      syncVisibilityPills();
      form.requestSubmit();
    };

    const form = h('form', { class: 'pe-workspace' },
      h('div', { class: 'pd-breadcrumb' },
        h('button', { type: 'button', text: '← Projects', onclick: () => { if (!confirmProjectExit()) return; state.projectDirty = false; state.projectId = null; renderTab(); } }),
        h('span', { text: '>' }),
        h('strong', { style: 'color:#D8AA80', text: isNew ? 'New Project' : 'Edit Project' }),
        h('span', { style: 'margin-left:auto', text: '' }),
        switcherSelect
      ),
      h('div', { class: 'pe-topbar' },
        h('div', {},
          h('div', { class: 'project-editor-titleline' },
            h('h2', { text: isNew ? 'New Project' : `Edit Project — ${project.title}` }),
            !isNew ? renderProjectStatusPill(project) : null
          ),
          h('p', { text: isNew ? 'Add a new project to your portfolio. Showcase your work, process, and media.' : `${project.category || 'Case study'} · Updated ${formatDate(project.updatedAt)}` })
        ),
        h('div', { class: 'pe-top-actions' },
          project ? h('button', {
            class: 'a-btn',
            type: 'button',
            text: 'Details',
            onclick: () => {
              if (!confirmProjectExit()) return;
              state.projectDirty = false; state.projectId = null; state.projectDetailId = project.id; state.projectDetailSection = 'comments'; renderTab();
            }
          }) : null,
          project ? h('a', { class: 'a-btn', href: `/project/${project.slug}?preview=1`, target: '_blank', rel: 'noopener', text: 'Preview ↗' }) : null,
          h('button', { class: 'a-btn', type: 'button', text: 'Save as Draft', onclick: triggerDraftSave }),
          h('button', { class: 'a-btn primary', type: 'button', text: isNew ? 'Publish Project' : 'Save & Publish', onclick: triggerPublishSave })
        )
      ),

      h('div', { class: 'pe-grid' },
        h('div', { class: 'pe-col' },
          h('section', { class: 'pe-card' },
            h('div', { class: 'pe-card-head' },
              h('div', {}, h('h3', { text: 'Project Information' }), h('p', { text: 'Basic details, URL slug, and grid summary.' })),
              shortDescCounter
            ),
            h('div', { class: 'row' }, field('Project Title', title, null, true), field('URL Slug', slug, 'Lowercase letters, numbers, hyphens.')),
            h('div', { class: 'row' }, field('Category', category, 'e.g. Brand Advertising, 3D Visualization'), field('Year', year, 'e.g. 2026')),
            h('div', { class: 'row' }, field('Subtitle', subtitle), field('Client / Display Label', client)),
            field('Short Description', shortDescription, 'Shown on the portfolio grid and project header.')
          ),
          h('section', { class: 'pe-card' },
            h('div', { class: 'pe-card-head' },
              h('div', {}, h('h3', { text: 'Case Study Content' }), h('p', { text: 'Challenge, approach, measurable outcome, and deliverables.' }))
            ),
            field('Challenge', challenge),
            field('Approach & Process', approach),
            field('Outcome', outcome, 'Leave empty if no verified public outcome notes are needed.'),
            h('div', { class: 'row' }, field('Deliverables', deliverables, 'One per line.'), field('Tags / Disciplines', tags, 'One per line.')),
            h('div', { class: 'row' }, field('Facts', facts, 'Value | Label (one per line).'), field('Services', services, 'Comma-separated service slugs.'))
          ),
          h('section', { class: 'pe-card' },
            h('div', { class: 'pe-card-head' },
              h('div', {}, h('h3', { text: 'Video Playback Controls' }), h('p', { text: 'Control Loop, Autoplay, Muted, Controls and speed for cover & gallery videos.' })),
              videoManageButton
            ),
            videoSettingsHost
          )
        ),

        h('div', { class: 'pe-col' },
          h('section', { class: 'pe-card' },
            h('div', { class: 'pe-card-head' },
              h('div', {}, h('h3', { text: 'Cover Media' }), h('p', { text: 'Upload an image or video cover — saved to Media Library.' }))
            ),
            coverStage,
            coverFileInput,
            h('div', { class: 'project-cover-stage-actions' }, coverUploadBtn),
            coverUploadStatus,
            field('Cover image / video URL', cover, 'Accepts image or .mp4 / .webm / .mov video URL.'),
            picker ? field('Choose from media library', picker) : null,
            field('Alt text', coverAlt, 'Describe the cover for screen readers.')
          ),
          h('section', { class: 'pe-card' },
            h('div', { class: 'pe-card-head' },
              h('div', {}, h('h3', { text: 'Publishing & Visibility' }), h('p', { text: 'Choose Draft, Published, or Archived and display order.' }))
            ),
            h('div', { class: 'pe-status-pills', role: 'group', 'aria-label': 'Project status' }, statusPillDraft, statusPillPublished, statusPillArchived),
            h('div', { class: 'row' }, field('Site order', order, 'Lower numbers appear first.'), field('Status dropdown', status))
          ),
          h('section', { class: 'pe-card' },
            h('div', { class: 'pe-card-head' },
              h('div', {}, galleryHeadingCount, h('p', { text: 'Upload multiple images/videos or pick from Media Library.' })),
              h('div', { class: 'a-actions' }, galleryUploadBtn, galleryFileInput)
            ),
            galleryUploadStatus,
            galleryPreview,
            field('Gallery items', gallery, 'One per line as “URL | alt text”.'),
            galleryPicker ? field('Add from media library', galleryPicker) : null
          ),
          h('section', { class: 'pe-card' },
            h('div', { class: 'pe-card-head' },
              h('div', {}, h('h3', { text: 'SEO & Metadata' }), h('p', { text: 'Search title and description snippets.' }))
            ),
            field('SEO Title', seoTitle),
            seoTitleCounter,
            field('SEO Description', seoDescription),
            seoDescCounter
          )
        )
      ),

      message,
      h('div', { class: 'a-actions editor-sticky-actions' },
        saveHint,
        h('button', { class: 'a-btn', type: 'button', text: 'Save as Draft', onclick: triggerDraftSave }),
        h('button', { class: 'a-btn primary', type: 'button', text: isNew ? 'Publish' : 'Save & Publish', onclick: triggerPublishSave }),
        h('button', { class: 'a-btn', type: 'button', text: 'Cancel', onclick: () => { if (!confirmProjectExit()) return; state.projectDirty = false; state.projectId = null; renderTab(); } })
      )
    );

    form.addEventListener('input', () => { state.projectDirty = true; saveHint.textContent = 'Unsaved changes'; });
    form.addEventListener('change', () => { state.projectDirty = true; saveHint.textContent = 'Unsaved changes'; syncVisibilityPills(); });

    let isSavingProject = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (isSavingProject) return;
      isSavingProject = true;
      const saveBtns = [...form.querySelectorAll('.pe-header-actions button[type="button"], .editor-sticky-actions button')].filter((b) => /Save|Publish|Draft/i.test(b.textContent || ''));
      saveBtns.forEach((b) => { b.disabled = true; });
      message.textContent = '';
      const payload = {
        title: title.value,
        slug: slug.value,
        subtitle: subtitle.value,
        client: client.value,
        category: category.value,
        year: year.value,
        order: Number(order.value),
        status: status.value,
        shortDescription: shortDescription.value,
        challenge: challenge.value,
        approach: approach.value,
        outcome: outcome.value,
        deliverables: lines(deliverables.value),
        tags: lines(tags.value),
        facts: pairs(facts.value),
        services: services.value.split(',').map((s) => s.trim()).filter(Boolean),
        cover: cover.value,
        coverAlt: coverAlt.value,
        coverPlayback: customCoverPlayback || undefined,
        gallery: galleryLines(gallery.value),
        seoTitle: seoTitle.value,
        seoDescription: seoDescription.value,
        archived: archivedOverride !== null ? archivedOverride : currentArchivedState
      };
      archivedOverride = null;
      try {
        if (isNew) {
          await api('/api/admin/projects', { method: 'POST', body: JSON.stringify(payload) });
          toast('Project added successfully.');
        } else {
          await api(`/api/admin/projects/${project.id}`, { method: 'PUT', body: JSON.stringify(payload) });
          toast('Project updated successfully.');
        }
        state.projectDirty = false;
        state.projectId = null;
        await loadData();
        state.tab = 'projects';
        renderNav();
        renderTab();
      } catch (err) {
        message.textContent = err.message;
      } finally {
        isSavingProject = false;
        saveBtns.forEach((b) => { b.disabled = false; });
      }
    });

    return form;
  }

  async function archiveProject(project) {
    if (!confirmAction(`Archive “${project.title}”? It will disappear from the public site but stay in the database.`)) return;
    try {
      await api(`/api/admin/projects/${project.id}`, { method: 'DELETE' });
      toast('Project archived.');
      await loadData();
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function restoreProject(project) {
    try {
      const { archived, ...rest } = project;
      await api(`/api/admin/projects/${project.id}`, { method: 'PUT', body: JSON.stringify({ ...rest, archived: false }) });
      toast('Project restored.');
      await loadData();
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function deleteProject(project) {
    if (!confirmAction(`Permanently delete “${project.title}”? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/projects/${project.id}?permanent=1`, { method: 'DELETE' });
      toast('Project deleted successfully.');
      state.projectId = null;
      await loadData();
    } catch (err) {
      toast(err.message, true);
    }
  }

  /* ------------------------------- services ------------------------------- */

  function renderServices() {
    const services = state.data.services;
    const editing = state.serviceId ? services.find((s) => s.id === state.serviceId) : null;

    dashContent.append(
      h('section', { class: 'a-card' },
        h('div', { class: 'a-card-head' },
          h('div', {}, h('h2', { text: 'Services' }), h('p', { text: 'Published services appear on the homepage and at /services/<slug>.' })),
          h('button', { class: 'a-btn primary', type: 'button', text: '+ New service', onclick: () => { state.serviceId = 'new'; renderTab(); } })
        ),
        h('div', { class: 'a-list' }, ...services.map((service) => serviceRow(service)))
      )
    );

    if (editing || state.serviceId === 'new') dashContent.append(serviceEditor(editing));
  }

  function serviceRow(service) {
    return h('div', { class: `a-row${state.serviceId === service.id ? ' is-selected' : ''}` },
      h('div', { class: 'a-row-main' },
        h('div', { class: 'a-row-title', text: service.name }),
        h('div', { class: 'a-row-meta', text: `${service.priceLabel || ''} · /${service.slug}${service.archived ? ' · archived' : ''}` })
      ),
      chip(service.archived ? 'archived' : service.status, service.archived ? 'archived' : service.status),
      h('div', { class: 'a-row-actions' },
        h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Edit', onclick: () => { state.serviceId = service.id; renderTab(); } }),
        h('a', { class: 'a-btn a-btn-sm', href: `/services/${service.slug}?preview=1`, target: '_blank', rel: 'noopener', text: 'Preview ↗' }),
        service.archived
          ? h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Restore', onclick: () => restoreService(service) })
          : h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Archive', onclick: () => archiveService(service) }),
        h('button', { class: 'a-btn a-btn-sm danger', type: 'button', text: 'Delete', onclick: () => deleteService(service) })
      )
    );
  }

  function serviceEditor(service) {
    const isNew = !service;
    const v = (key, fallback) => (service && service[key] !== undefined && service[key] !== null ? service[key] : fallback);

    const name = input('name', v('name', ''), { required: 'required' });
    const slug = input('slug', v('slug', ''));
    const summary = textarea('summary', v('summary', ''), { rows: 2 });
    const description = textarea('description', v('description', ''), { rows: 5 });
    const included = textarea('included', (v('included', []) || []).join('\n'), { rows: 4, placeholder: 'One per line' });
    const idealFor = textarea('idealFor', v('idealFor', ''), { rows: 2 });
    const process = textarea('process', (v('process', []) || []).map((step) => `${step.title} | ${step.description || ''}`).join('\n'), { rows: 4, placeholder: 'Step title | Description' });
    const relatedProjects = input('relatedProjects', (v('relatedProjects', []) || []).join(', '), { placeholder: 'noire, terrax-pumps' });
    const cover = input('cover', v('cover', ''));
    const coverAlt = input('coverAlt', v('coverAlt', ''));
    const priceLabel = input('priceLabel', v('priceLabel', 'Request a quote'));
    const ctaLabel = input('ctaLabel', v('ctaLabel', 'Start a project'));
    const ctaHref = input('ctaHref', v('ctaHref', '/#contact'));
    const seoTitle = input('seoTitle', v('seoTitle', ''));
    const seoDescription = textarea('seoDescription', v('seoDescription', ''), { rows: 2 });
    const order = input('order', v('order', 99), { type: 'number', min: '0', max: '999' });
    const status = select('status', v('status', 'draft'), [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }]);
    const message = h('p', { class: 'auth-note', 'aria-live': 'polite', text: '' });
    const picker = mediaPicker(cover);
    const serviceCoverInput = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif', hidden: true });
    const serviceUploadBtn = h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: '↑ Upload cover image', onclick: () => serviceCoverInput.click() });
    const coverPreviewImg = h('img', { alt: coverAlt.value || name.value || 'Service cover preview' });
    const coverPreviewEmpty = h('span', { class: 'a-row-meta', text: 'No cover image selected yet.' });
    const coverPreviewBox = h('div', { class: 'se-cover-preview' }, coverPreviewImg, coverPreviewEmpty);
    const syncCoverPreview = () => {
      const val = (cover.value || '').trim();
      if (val) {
        coverPreviewImg.src = adminMediaUrl(val);
        coverPreviewImg.hidden = false;
        coverPreviewEmpty.hidden = true;
      } else {
        coverPreviewImg.hidden = true;
        coverPreviewEmpty.hidden = false;
      }
    };
    syncCoverPreview();
    cover.addEventListener('input', syncCoverPreview);
    if (picker) picker.addEventListener('change', syncCoverPreview);

    serviceCoverInput.addEventListener('change', async () => {
      const file = serviceCoverInput.files && serviceCoverInput.files[0];
      if (!file) return;
      serviceUploadBtn.disabled = true;
      serviceUploadBtn.textContent = 'Uploading…';
      try {
        const res = await uploadMediaFile(file, coverAlt.value.trim() || name.value.trim() || file.name, name.value.trim() || 'Services');
        if (res && res.media) {
          state.data.media = state.data.media || [];
          if (!state.data.media.some((m) => m.id === res.media.id)) state.data.media.unshift(res.media);
          refreshMediaPickerOptions(picker, false);
          cover.value = res.media.url;
          if (!coverAlt.value.trim()) coverAlt.value = res.media.alt || '';
          if (picker) picker.value = res.media.url;
          syncCoverPreview();
          toast('Successfully uploaded cover image to Media Library.');
        }
      } catch (err) {
        toast(err.message || 'Cover upload failed.', true);
      } finally {
        serviceUploadBtn.disabled = false;
        serviceUploadBtn.textContent = '↑ Upload cover image';
        serviceCoverInput.value = '';
      }
    });

    const serviceTabDefs = [
      { id: 'details', label: 'Details' },
      { id: 'offer', label: 'Offer & Process' },
      { id: 'media', label: 'Media' },
      { id: 'seo', label: 'SEO & Publishing' }
    ];
    let activeServiceTab = 'details';
    const servicePanels = {
      details: h('div', { class: 'a-form se-panel' },
        h('div', { class: 'row' }, field('Service name', name, null, true), field('Slug', slug)),
        field('Short summary', summary),
        field('Full description', description)
      ),
      offer: h('div', { class: 'a-form se-panel' },
        h('div', { class: 'row' }, field('What is included', included, 'One per line.'), field('Ideal client / project', idealFor)),
        field('Process steps', process, 'One per line as “Title | Description”.'),
        h('div', { class: 'row' }, field('Price label', priceLabel, 'Use “Request a quote” rather than inventing a price.'), field('CTA label', ctaLabel), field('CTA link', ctaHref)),
        field('Related projects', relatedProjects, 'Comma-separated project slugs.')
      ),
      media: h('div', { class: 'a-form se-panel' },
        coverPreviewBox,
        h('div', { class: 'row' }, field('Cover image URL', cover), picker ? field('Media library', picker) : null),
        h('div', { class: 'a-actions', style: 'margin: 6px 0 8px;' }, serviceUploadBtn, serviceCoverInput),
        field('Cover alt text', coverAlt)
      ),
      seo: h('div', { class: 'a-form se-panel' },
        h('div', { class: 'row' }, field('SEO title', seoTitle), field('SEO description', seoDescription)),
        h('div', { class: 'row' }, field('Order', order), field('Status', status))
      )
    };
    const serviceTabButtons = serviceTabDefs.map((tabDef) => h('button', {
      type: 'button',
      role: 'tab',
      class: 'se-tab-btn',
      text: tabDef.label,
      onclick: () => setServiceTab(tabDef.id)
    }));
    const serviceTabsBar = h('div', { class: 'se-tabs', role: 'tablist', 'aria-label': 'Service editor sections' }, ...serviceTabButtons);
    const setServiceTab = (nextId) => {
      activeServiceTab = nextId;
      serviceTabDefs.forEach((tabDef, idx) => {
        const isActive = tabDef.id === activeServiceTab;
        serviceTabButtons[idx].classList.toggle('is-active', isActive);
        serviceTabButtons[idx].setAttribute('aria-selected', String(isActive));
        servicePanels[tabDef.id].hidden = !isActive;
      });
    };
    setServiceTab('details');

    const saveServiceBtn = h('button', { class: 'a-btn primary', type: 'submit', text: isNew ? 'Create service' : 'Save changes' });
    const form = h('form', { class: 'a-form editor-form' },
      h('div', { class: 'a-card-head' },
        h('div', {},
          h('h2', { text: isNew ? 'New service' : `Edit — ${service.name}` }),
          h('p', { text: 'Organised into clear tabs; your changes stay intact across tabs until saved.' })
        ),
        !isNew ? h('a', { class: 'a-btn a-btn-sm', href: `/services/${service.slug}?preview=1`, target: '_blank', rel: 'noopener', text: 'Preview ↗' }) : null
      ),
      serviceTabsBar,
      servicePanels.details,
      servicePanels.offer,
      servicePanels.media,
      servicePanels.seo,
      message,
      h('div', { class: 'a-actions editor-sticky-actions' },
        saveServiceBtn,
        h('button', { class: 'a-btn', type: 'button', text: 'Cancel', onclick: () => { state.serviceId = null; renderTab(); } })
      )
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (saveServiceBtn.disabled) return;
      message.textContent = '';
      if (!name.value.trim()) {
        setServiceTab('details');
        message.textContent = 'Service name is required.';
        name.focus();
        return;
      }
      const origText = saveServiceBtn.textContent;
      saveServiceBtn.disabled = true;
      saveServiceBtn.textContent = 'Saving…';
      const payload = {
        name: name.value,
        slug: slug.value,
        summary: summary.value,
        description: description.value,
        included: lines(included.value),
        idealFor: idealFor.value,
        process: lines(process.value).map((line) => {
          const idx = line.indexOf('|');
          return idx === -1 ? { title: line, description: '' } : { title: line.slice(0, idx).trim(), description: line.slice(idx + 1).trim() };
        }),
        relatedProjects: relatedProjects.value.split(',').map((s) => s.trim()).filter(Boolean),
        cover: cover.value,
        coverAlt: coverAlt.value,
        priceLabel: priceLabel.value,
        ctaLabel: ctaLabel.value,
        ctaHref: ctaHref.value,
        seoTitle: seoTitle.value,
        seoDescription: seoDescription.value,
        order: Number(order.value),
        status: status.value,
        archived: service ? service.archived : false
      };
      try {
        if (isNew) {
          await api('/api/admin/services', { method: 'POST', body: JSON.stringify(payload) });
          toast('Service added successfully.');
        } else {
          await api(`/api/admin/services/${service.id}`, { method: 'PUT', body: JSON.stringify(payload) });
          toast('Service updated successfully.');
        }
        state.serviceId = null;
        await loadData();
        state.tab = 'services';
        renderNav();
        renderTab();
      } catch (err) {
        message.textContent = err.message;
      } finally {
        saveServiceBtn.disabled = false;
        saveServiceBtn.textContent = origText;
      }
    });

    return h('section', { class: 'a-card' }, form);
  }

  async function archiveService(service) {
    if (!confirmAction(`Archive “${service.name}”?`)) return;
    try {
      await api(`/api/admin/services/${service.id}`, { method: 'DELETE' });
      toast('Service archived.');
      await loadData();
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function restoreService(service) {
    try {
      const { archived, ...rest } = service;
      await api(`/api/admin/services/${service.id}`, { method: 'PUT', body: JSON.stringify({ ...rest, archived: false }) });
      toast('Service restored.');
      await loadData();
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function deleteService(service) {
    if (!confirmAction(`Permanently delete “${service.name}”? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/services/${service.id}?permanent=1`, { method: 'DELETE' });
      toast('Service deleted successfully.');
      state.serviceId = null;
      await loadData();
    } catch (err) {
      toast(err.message, true);
    }
  }

  /* --------------------------------- tools -------------------------------- */

  const TOOL_ICON_PRESETS = [
    { label: 'Figma (Official)', value: 'assets/tools/figma.svg' },
    { label: 'Adobe Illustrator (Official)', value: 'assets/tools/illustrator.svg' },
    { label: 'Adobe Photoshop (Official)', value: 'assets/tools/photoshop.svg' },
    { label: 'After Effects (Official)', value: 'assets/tools/after-effects.svg' },
    { label: 'Blender (Official)', value: 'assets/tools/blender.svg' },
    { label: 'Cinema 4D (Official)', value: 'assets/tools/cinema-4d.svg' },
    { label: 'InDesign (Official)', value: 'assets/tools/indesign.svg' },
    { label: 'Lightroom (Official)', value: 'assets/tools/lightroom.svg' },
    { label: 'Principle (Monogram)', value: 'assets/tools/principle.svg' },
    { label: 'Spline (Monogram)', value: 'assets/tools/spline.svg' },
    { label: 'HTML5 (Code)', value: 'assets/tools/html5.svg' },
    { label: 'CSS3 (Code)', value: 'assets/tools/css3.svg' },
    { label: 'JavaScript (Code)', value: 'assets/tools/javascript.svg' },
    { label: 'React (Code)', value: 'assets/tools/react.svg' },
    { label: 'Node.js (Code)', value: 'assets/tools/nodejs.svg' },
    { label: 'Git (Code)', value: 'assets/tools/git.svg' },
    { label: 'Custom path / URL', value: 'custom' }
  ];

  let draggedToolId = null;

  function renderToolsTab() {
    const tools = (state.data.tools || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const editing = state.toolId ? tools.find((t) => t.id === state.toolId) : null;

    dashContent.append(
      h('section', { class: 'a-card' },
        h('div', { class: 'a-card-head' },
          h('div', {},
            h('h2', { text: 'Creative Toolkit' }),
            h('p', { text: 'Manage the software tools, skills and technologies displayed on the homepage (“The creative toolkit”). Drag rows to reorder, or edit names and icons.' })
          ),
          h('button', { class: 'a-btn primary', type: 'button', text: '+ Add tool', onclick: () => { state.toolId = 'new'; renderTab(); } })
        ),
        tools.length
          ? h('div', {},
              h('p', { class: 'tool-list-hint', text: 'Tip: Drag any tool card using the ⋮⋮ handle to update its display order.' }),
              h('div', { class: 'a-list' }, ...tools.map((tool, index) => toolRow(tool, index)))
            )
          : h('p', { class: 'a-empty', text: 'No tools in your toolkit yet. Click “+ Add tool” to create one.' })
      )
    );

    if (editing || state.toolId === 'new') {
      dashContent.append(toolEditor(editing, tools.length));
    }
  }

  function toolRow(tool, index) {
    const isSelected = state.toolId === tool.id;
    const iconUrl = adminAssetPath(tool.icon);
    const makeGlyph = () => h('span', { class: 'tool-glyph', text: (tool.name || '').slice(0, 2).toUpperCase() || 'TL' });

    let iconPreview;
    if (iconUrl) {
      const img = h('img', { src: iconUrl, alt: tool.name || 'Tool icon', loading: 'lazy' });
      const box = h('span', { class: 'tool-icon-box' }, img);
      img.addEventListener('error', () => {
        box.replaceWith(makeGlyph());
      }, { once: true });
      iconPreview = box;
    } else {
      iconPreview = makeGlyph();
    }

    const row = h('div', {
      class: `a-row tool-row${isSelected ? ' is-selected' : ''}`,
      draggable: 'true',
      'data-tool-id': tool.id
    },
    h('span', { class: 'tool-drag-handle', title: 'Drag to reorder', 'aria-label': `Drag to reorder ${tool.name}`, text: '⋮⋮' }),
    iconPreview,
    h('div', { class: 'a-row-main' },
      h('div', { class: 'a-row-title', text: tool.name }),
      h('div', { class: 'a-row-meta', text: `Order #${tool.order || (index + 1)} · ${tool.icon || 'Monogram badge'}` })
    ),
    h('div', { class: 'a-row-actions' },
      chip(tool.category || 'TOOL', 'approved'),
      h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Edit', onclick: () => { state.toolId = tool.id; renderTab(); } }),
      h('button', { class: 'a-btn a-btn-sm danger', type: 'button', text: 'Delete', onclick: () => deleteTool(tool) })
    ));

    row.addEventListener('dragstart', (e) => {
      draggedToolId = tool.id;
      row.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(tool.id));
      }
    });
    row.addEventListener('dragover', (e) => {
      if (!draggedToolId || draggedToolId === tool.id) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      row.classList.add('is-drop-target');
    });
    row.addEventListener('dragleave', () => {
      row.classList.remove('is-drop-target');
    });
    row.addEventListener('drop', (e) => {
      e.preventDefault();
      row.classList.remove('is-drop-target');
      const sourceId = draggedToolId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
      draggedToolId = null;
      if (!sourceId || sourceId === tool.id) return;
      reorderToolsById(sourceId, tool.id);
    });
    row.addEventListener('dragend', () => {
      draggedToolId = null;
      document.querySelectorAll('.tool-row').forEach((node) => node.classList.remove('is-dragging', 'is-drop-target'));
    });

    return row;
  }

  function toolEditor(tool, totalTools) {
    const isNew = !tool;
    const nameInput = input('name', tool ? tool.name : '', { required: 'required', placeholder: 'e.g. Figma, Blender, Cinema 4D' });
    const catInput = input('category', tool ? tool.category : 'UI/UX', { required: 'required', placeholder: 'e.g. UI/UX, BRAND, 3D, MOTION' });
    const iconInput = input('icon', tool ? tool.icon : 'assets/tools/figma.svg', { required: 'required', placeholder: 'e.g. assets/tools/figma.svg or custom URL' });
    const orderInput = input('order', tool ? (tool.order || 1) : totalTools + 1, { type: 'number', min: '1', step: '1' });
    const message = h('p', { class: 'a-form-message', role: 'alert' });

    const presetSelect = h('select', { class: 'a-select', style: 'margin-bottom: 8px;' });
    presetSelect.append(h('option', { value: '', text: '— Choose an official preset icon or enter custom path below —' }));
    TOOL_ICON_PRESETS.forEach((preset) => {
      const isMatch = tool && tool.icon === preset.value;
      presetSelect.append(h('option', { value: preset.value, selected: isMatch }, preset.label));
    });
    presetSelect.addEventListener('change', () => {
      if (presetSelect.value && presetSelect.value !== 'custom') {
        iconInput.value = presetSelect.value;
      }
    });

    const submitBtn = h('button', { class: 'a-btn primary', type: 'submit', text: isNew ? 'Create tool' : 'Save tool changes' });
    const cancelBtn = h('button', { class: 'a-btn', type: 'button', text: 'Cancel', onclick: () => { state.toolId = null; renderTab(); } });

    const form = h('form', { class: 'a-form' },
      h('h2', { text: isNew ? 'Add new tool to creative toolkit' : `Edit tool: ${tool.name}` }),
      h('div', { class: 'row' },
        field('Tool name', nameInput, 'Brand or software name (e.g. Figma, Blender)', true),
        field('Category tag', catInput, 'Short uppercase badge (e.g. UI/UX, BRAND, 3D)', true)
      ),
      h('div', { class: 'a-field' },
        h('label', {}, 'Icon logo preset'),
        presetSelect,
        h('small', { text: 'Select an official brand icon, or type your custom path / URL below:' })
      ),
      h('div', { class: 'row' },
        field('Icon path / URL', iconInput, 'Path to SVG/image file (e.g. assets/tools/figma.svg)', true),
        field('Display order', orderInput, 'Numeric order sequence (1 = first in grid)', true)
      ),
      message,
      h('div', { class: 'a-actions' }, submitBtn, cancelBtn)
    );

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      message.textContent = '';
      submitBtn.disabled = true;
      const payload = {
        name: nameInput.value.trim(),
        category: catInput.value.trim().toUpperCase(),
        icon: iconInput.value.trim(),
        order: Number(orderInput.value) || 1
      };
      if (!payload.name) {
        message.textContent = 'Please enter a tool name.';
        submitBtn.disabled = false;
        return;
      }
      try {
        if (isNew) {
          await api('/api/admin/tools', { method: 'POST', body: JSON.stringify(payload) });
          toast('Tool added successfully.');
        } else {
          await api(`/api/admin/tools/${tool.id}`, { method: 'PUT', body: JSON.stringify(payload) });
          toast('Tool updated successfully.');
        }
        state.toolId = null;
        await loadData();
        renderTab();
      } catch (err) {
        message.textContent = err.message;
      } finally {
        submitBtn.disabled = false;
      }
    });

    return h('section', { class: 'a-card', style: 'margin-top: 18px;' }, form);
  }

  async function deleteTool(tool) {
    if (!confirmAction(`Delete “${tool.name}” from the creative toolkit?`)) return;
    try {
      await api(`/api/admin/tools/${tool.id}`, { method: 'DELETE' });
      toast('Tool removed successfully.');
      if (state.toolId === tool.id) state.toolId = null;
      await loadData();
      renderTab();
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function reorderToolsById(sourceId, targetId) {
    const list = (state.data.tools || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
    const fromIdx = list.findIndex((t) => String(t.id) === String(sourceId));
    const toIdx = list.findIndex((t) => String(t.id) === String(targetId));
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    const ids = list.map((t) => t.id);
    try {
      await api('/api/admin/tools/reorder', { method: 'POST', body: JSON.stringify({ ids }) });
      toast('Tools order updated.');
      await loadData();
      renderTab();
    } catch (err) {
      toast(err.message, true);
    }
  }

  /* ------------------------------- enquiries ------------------------------ */

  function renderEnquiriesTab() {
    const allEnquiries = (state.data.enquiries || []).slice();
    const unreadCount = allEnquiries.filter((e) => (e.status || 'unread') === 'unread').length;

    const searchInput = input('enquirySearch', state.enquirySearch, { type: 'search', placeholder: 'Search name, email, service or message…', 'aria-label': 'Search enquiries' });
    const listHost = h('div', { class: 'a-list' });
    const filterWrap = h('div', { class: 'enquiry-filter-pills' });

    const drawEnquiries = () => {
      const q = state.enquirySearch.trim().toLocaleLowerCase();
      const filtered = allEnquiries.filter((enq) => {
        const st = enq.status || 'unread';
        const matchStatus = state.enquiryFilter === 'all' || st === state.enquiryFilter;
        const matchQuery = !q || [enq.name, enq.email, enq.service, enq.budget, enq.message].some((v) => String(v || '').toLocaleLowerCase().includes(q));
        return matchStatus && matchQuery;
      });
      listHost.replaceChildren(...(filtered.length
        ? filtered.map((enq) => enquiryRow(enq))
        : [h('p', { class: 'a-empty', text: allEnquiries.length ? 'No enquiries match those filters.' : 'No client enquiries received yet. When visitors submit the website contact form, their enquiries appear here automatically.' })]));
    };

    const filters = [
      ['all', `All (${allEnquiries.length})`],
      ['unread', `Unread (${unreadCount})`],
      ['read', 'Read'],
      ['replied', 'Replied'],
      ['archived', 'Archived']
    ];
    filters.forEach(([id, label]) => {
      const pillBtn = h('button', {
        class: `a-btn a-btn-sm${state.enquiryFilter === id ? ' primary' : ''}`,
        type: 'button',
        text: label,
        onclick: () => {
          state.enquiryFilter = id;
          filterWrap.querySelectorAll('button').forEach((b, idx) => b.classList.toggle('primary', filters[idx][0] === id));
          drawEnquiries();
        }
      });
      filterWrap.append(pillBtn);
    });
    searchInput.addEventListener('input', () => { state.enquirySearch = searchInput.value; drawEnquiries(); });
    drawEnquiries();

    let createFormCard = null;
    if (state.enquiryCreateOpen) {
      const cName = input('cName', '', { required: 'required', placeholder: 'Client full name' });
      const cEmail = input('cEmail', '', { type: 'email', required: 'required', placeholder: 'client@company.com' });
      const cService = select('cService', 'Identity Systems', [
        { value: 'Identity Systems', label: 'Identity Systems' },
        { value: 'Digital Design', label: 'Digital Design' },
        { value: 'Creative Direction', label: 'Creative Direction' },
        { value: 'Packaging & Print', label: 'Packaging & Print' },
        { value: 'Something else', label: 'Something else' }
      ]);
      const cBudget = input('cBudget', '', { placeholder: 'e.g. ₹50,000 — ₹1,00,000' });
      const cMessage = textarea('cMessage', '', { rows: 3, required: 'required', placeholder: 'Project scope, timeline or notes…' });
      const cStatus = h('p', { class: 'auth-note', text: '' });
      const cForm = h('form', { class: 'a-form' },
        h('div', { class: 'row' }, field('Client name', cName, null, true), field('Email address', cEmail, null, true)),
        h('div', { class: 'row' }, field('Service', cService), field('Budget', cBudget)),
        field('Enquiry message', cMessage, null, true),
        cStatus,
        h('div', { class: 'a-actions' },
          h('button', { class: 'a-btn primary', type: 'submit', text: 'Create enquiry' }),
          h('button', { class: 'a-btn', type: 'button', text: 'Cancel', onclick: () => { state.enquiryCreateOpen = false; renderTab(); } })
        )
      );
      cForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        cStatus.textContent = '';
        try {
          await api('/api/admin/enquiries', {
            method: 'POST',
            body: JSON.stringify({
              name: cName.value.trim(),
              email: cEmail.value.trim(),
              service: cService.value,
              budget: cBudget.value.trim(),
              message: cMessage.value.trim()
            })
          });
          state.enquiryCreateOpen = false;
          toast('Enquiry added successfully.');
          await loadData();
        } catch (err) {
          cStatus.textContent = err.message || 'Could not create enquiry.';
        }
      });
      createFormCard = h('div', { class: 'enquiry-create-card' }, cForm);
    }

    dashContent.append(
      h('section', { class: 'a-card' },
        h('div', { class: 'a-card-head' },
          h('div', {},
            h('h2', { text: 'Client Enquiries' }),
            h('p', { text: 'All project enquiries submitted on your website arrive here live with instant notifications.' })
          ),
          h('div', { class: 'a-actions' },
            h('button', {
              class: 'a-btn a-btn-sm',
              type: 'button',
              text: 'Refresh',
              onclick: async () => {
                try {
                  await loadData();
                  toast('Inbox refreshed successfully.');
                } catch (err) {
                  toast(err.message || 'Could not refresh enquiries.', true);
                }
              }
            }),
            unreadCount ? h('button', {
              class: 'a-btn',
              type: 'button',
              text: `Mark all read (${unreadCount})`,
              onclick: async () => {
                try {
                  await api('/api/admin/enquiries/mark-all-read', { method: 'POST' });
                  toast('Enquiries updated successfully.');
                  await loadData();
                } catch (err) {
                  toast(err.message || 'Failed to update enquiries.', true);
                }
              }
            }) : null,
            h('button', {
              class: 'a-btn primary',
              type: 'button',
              text: state.enquiryCreateOpen ? 'Close form' : '+ Log enquiry',
              onclick: () => { state.enquiryCreateOpen = !state.enquiryCreateOpen; renderTab(); }
            })
          )
        ),
        createFormCard,
        h('div', { class: 'enquiry-toolbar' }, searchInput, filterWrap),
        listHost
      )
    );
  }

  function enquiryRow(enq, compact = false) {
    const st = enq.status || 'unread';
    const isUnread = st === 'unread';
    const statusChip = chip(st, isUnread ? 'pending' : 'approved');

    return h('div', { class: `a-row${isUnread ? ' is-selected' : ''}` },
      h('span', { class: 'dash-nav-icon', 'aria-hidden': 'true', style: 'flex: none;' }, icon('enquiries')),
      h('div', { class: 'a-row-main' },
        h('div', { class: 'a-row-title', text: `${enq.name} · ${enq.service || 'General Enquiry'}` }),
        h('div', { class: 'a-row-meta', text: `${enq.email} · Budget: ${enq.budget || 'Not specified'} · ${formatDate(enq.createdAt)}` }),
        h('p', { style: 'margin-top: 8px; font-size: 13px; color: #d0d7d5; white-space: pre-wrap; line-height: 1.5;', text: enq.message })
      ),
      statusChip,
      h('div', { class: 'a-row-actions' },
        h('a', { class: 'a-btn a-btn-sm primary', href: `mailto:${enq.email}?subject=Re: Project Enquiry — ${encodeURIComponent(enq.service || 'Portfolio')}`, text: 'Reply ↗' }),
        h('button', {
          class: 'a-btn a-btn-sm',
          type: 'button',
          text: isUnread ? 'Mark read' : 'Mark unread',
          onclick: () => updateEnquiryStatus(enq, isUnread ? 'read' : 'unread')
        }),
        !compact && st !== 'replied' ? h('button', {
          class: 'a-btn a-btn-sm',
          type: 'button',
          text: 'Replied',
          onclick: () => updateEnquiryStatus(enq, 'replied')
        }) : null,
        !compact ? h('button', {
          class: 'a-btn a-btn-sm danger',
          type: 'button',
          text: 'Delete',
          onclick: () => deleteEnquiry(enq)
        }) : null
      )
    );
  }

  async function updateEnquiryStatus(enq, nextStatus) {
    try {
      await api(`/api/admin/enquiries/${enq.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus })
      });
      enq.status = nextStatus;
      await loadData();
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function deleteEnquiry(enq) {
    if (!confirmAction(`Delete enquiry from ${enq.name}?`)) return;
    try {
      await api(`/api/admin/enquiries/${enq.id}`, { method: 'DELETE' });
      toast('Enquiry deleted successfully.');
      await loadData();
      renderTab();
    } catch (err) {
      toast(err.message, true);
    }
  }

  /* -------------------------------- reviews ------------------------------- */

  function renderReviews() {
    const reviews = state.data.reviews;
    const publishedProjects = state.data.projects.filter((project) => project.status === 'published' && !project.archived);
    const project = select('projectSlug', publishedProjects[0]?.slug || '', publishedProjects.map((item) => ({ value: item.slug, label: `${item.title} · ${item.year || '—'}` })));
    project.required = true;
    const displayName = input('displayName', '', { maxlength: '40', required: 'required', placeholder: 'Customer name' });
    const rating = select('rating', '5', [5, 4, 3, 2, 1].map((value) => ({ value, label: `${value} star${value === 1 ? '' : 's'}` })));
    const text = textarea('text', '', { rows: 5, maxlength: '1200', required: 'required', placeholder: 'Write the customer testimonial…' });
    const consent = h('input', { type: 'checkbox', checked: true, required: 'required' });
    const publishImmediately = h('input', { type: 'checkbox' });
    const message = h('p', { class: 'auth-note', role: 'status', 'aria-live': 'polite', text: '' });
    const submit = h('button', { class: 'a-btn primary', type: 'submit', text: 'Submit review' });
    const form = h('form', { class: 'a-form review-create-form' },
      h('div', { class: 'review-form-heading' }, h('h3', { text: 'Submit a customer review' }), h('p', { text: 'Add a customer testimonial and attach it to the related project.' })),
      h('div', { class: 'row' }, field('Related project / work', project, null, true), field('Customer name', displayName, null, true)),
      field('Rating', rating),
      h('div', { class: 'review-rating-preview', 'aria-label': 'Choose a star rating' }, ...[1, 2, 3, 4, 5].map((value) => h('button', { type: 'button', class: 'review-rating-star', text: '★', 'aria-label': `${value} stars`, onclick: () => { rating.value = String(value); refreshRating(); } }))),
      field('Review / testimonial', text, null, true),
      h('label', { class: 'review-consent-row' }, consent, h('span', { text: 'Customer has agreed that this review may appear publicly.' })),
      h('label', { class: 'review-consent-row' }, publishImmediately, h('span', { text: 'Publish this review immediately' })),
      message,
      h('div', { class: 'review-form-actions' }, h('button', { class: 'a-btn', type: 'reset', text: 'Reset' }), submit)
    );
    const starButtons = [...form.querySelectorAll('.review-rating-star')];
    const refreshRating = () => starButtons.forEach((button, index) => button.classList.toggle('is-on', index < Number(rating.value)));
    refreshRating();
    rating.addEventListener('change', refreshRating);
    form.addEventListener('reset', () => setTimeout(refreshRating));
    form.addEventListener('submit', async (event) => {
      event.preventDefault(); message.textContent = ''; submit.disabled = true;
      try {
        await api('/api/admin/reviews', { method: 'POST', body: JSON.stringify({ projectSlug: project.value, displayName: displayName.value, rating: Number(rating.value), text: text.value, consent: consent.checked, publishImmediately: publishImmediately.checked }) });
        toast(publishImmediately.checked ? 'Review added & published successfully.' : 'Review added successfully.');
        state.reviewFilter = publishImmediately.checked ? 'approved' : 'pending';
        await loadData(); renderTab();
      } catch (err) { message.textContent = err.message; }
      finally { submit.disabled = false; }
    });

    const counts = {
      all: reviews.length, approved: reviews.filter((review) => review.status === 'approved').length,
      pending: reviews.filter((review) => review.status === 'pending').length,
      rejected: reviews.filter((review) => review.status === 'rejected').length,
      hidden: reviews.filter((review) => review.status === 'hidden').length
    };
    const filters = [['all', 'All reviews'], ['approved', 'Published'], ['pending', 'Pending'], ['hidden', 'Hidden'], ['rejected', 'Rejected']];
    const search = input('reviewSearch', '', { type: 'search', placeholder: 'Search name, project or review…' });
    const results = h('div', { class: 'review-submitted-list' });
    const reviewListTitle = h('h3', { text: `Submitted reviews (${counts[state.reviewFilter]})` });
    const renderList = () => {
      const query = search.value.trim().toLocaleLowerCase();
      const visible = reviews.filter((review) => (state.reviewFilter === 'all' || review.status === state.reviewFilter) && (!query || `${review.displayName} ${review.projectTitle} ${review.text}`.toLocaleLowerCase().includes(query)));
      reviewListTitle.textContent = `Submitted reviews (${visible.length})`;
      results.replaceChildren(...(visible.length ? visible.map(reviewAdminCard) : [h('p', { class: 'a-empty', text: 'No reviews match this view.' })]));
    };
    const filterRow = h('div', { class: 'review-status-tabs', role: 'tablist', 'aria-label': 'Review status' }, ...filters.map(([id, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(state.reviewFilter === id), class: state.reviewFilter === id ? 'is-active' : '', onclick: () => { state.reviewFilter = id; state.reviewEditId = null; renderList(); filterRow.querySelectorAll('button').forEach((button) => { const active = button.dataset.filter === id; button.classList.toggle('is-active', active); button.setAttribute('aria-selected', String(active)); }); }, dataset: { filter: id } }, label, h('strong', { text: String(counts[id]) }))));
    search.addEventListener('input', renderList);
    renderList();
    dashContent.append(
      h('div', { class: 'reviews-page-heading' }, h('div', {}, h('p', { class: 'overview-eyebrow', text: 'CUSTOMER FEEDBACK' }), h('h2', { text: 'Client reviews' }), h('p', { text: 'Add a testimonial, then approve and manage the reviews shown on your case studies.' })), h('a', { class: 'a-btn', href: '/reviews', target: '_blank', rel: 'noopener', text: 'Open review form ↗' })),
      filterRow,
      h('div', { class: 'reviews-workspace' },
        h('section', { class: 'a-card review-create-card' }, form),
        h('section', { class: 'a-card review-submitted-card' },
          h('div', { class: 'review-list-heading' }, h('div', {}, reviewListTitle, h('p', { text: 'Manage, edit, publish or hide customer reviews.' })), h('div', { class: 'review-search' }, search)),
          results
        )
      )
    );
  }

  function reviewAdminCard(review) {
    const editing = state.reviewEditId === review.id;
    const card = h('div', { class: 'review-admin' });

    if (editing) {
      const name = input('displayName', review.displayName);
      const rating = select('rating', review.rating, [1, 2, 3, 4, 5].map((n) => ({ value: n, label: `${n} star${n === 1 ? '' : 's'}` })));
      const text = textarea('text', review.text, { rows: 3 });
      const message = h('p', { class: 'auth-note', text: '' });
      const form = h('form', { class: 'a-form' },
        h('div', { class: 'row' }, field('Display name', name), field('Rating', rating)),
        field('Review text', text),
        message,
        h('div', { class: 'a-actions' },
          h('button', { class: 'a-btn primary', type: 'submit', text: 'Save review' }),
          h('button', { class: 'a-btn', type: 'button', text: 'Cancel', onclick: () => { state.reviewEditId = null; renderTab(); } })
        )
      );
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        try {
          await api(`/api/admin/reviews/${review.id}`, {
            method: 'PUT',
            body: JSON.stringify({ displayName: name.value, rating: Number(rating.value), text: text.value })
          });
          state.reviewEditId = null;
          toast('Review updated successfully.');
          await loadData();
          renderTab();
        } catch (err) {
          message.textContent = err.message;
        }
      });
      card.append(form);
      return card;
    }

    const initials = String(review.displayName || '?').trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
    card.append(
      h('div', { class: 'review-admin-head' },
        h('span', { class: 'review-admin-avatar', text: initials }),
        h('div', { class: 'review-admin-person' }, h('strong', { text: review.displayName }), h('span', { class: 'review-admin-project', text: `${review.designation ? `${review.designation} · ` : ''}${review.projectTitle || 'Portfolio project'}` })),
        h('div', {}, h('span', { class: 'review-admin-rating', text: `${'★'.repeat(Number(review.rating) || 0)}${'☆'.repeat(Math.max(0, 5 - Number(review.rating || 0)))}` }), h('span', { class: 'review-admin-meta', text: formatDate(review.createdAt) })),
        chip(review.status, review.status)
      ),
      h('p', { class: 'review-admin-text', text: review.text }),
      h('div', { class: 'review-admin-meta', text: `Public display consent: ${review.consent ? 'yes' : 'no'}` }),
      h('div', { class: 'a-actions' },
        review.status !== 'approved' ? h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: 'Approve', onclick: () => setReviewStatus(review.id, 'approved') }) : null,
        review.status !== 'rejected' ? h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Reject', onclick: () => setReviewStatus(review.id, 'rejected') }) : null,
        review.status !== 'hidden' ? h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Hide', onclick: () => setReviewStatus(review.id, 'hidden') }) : null,
        h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Edit', onclick: () => { state.reviewEditId = review.id; renderTab(); } }),
        h('button', { class: 'a-btn a-btn-sm danger', type: 'button', text: 'Delete', onclick: () => deleteReview(review) })
      )
    );
    return card;
  }

  async function setReviewStatus(id, status) {
    try {
      await api(`/api/admin/reviews/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) });
      toast(`Review ${status}.`);
      await loadData();
      renderTab();
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function deleteReview(review) {
    if (!confirmAction(`Delete the review by ${review.displayName}? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/reviews/${review.id}`, { method: 'DELETE' });
      toast('Review deleted successfully.');
      await loadData();
      renderTab();
    } catch (err) {
      toast(err.message, true);
    }
  }

  function renderComments() {
    const comments = state.data.comments || [];
    const filters = ['pending', 'approved', 'rejected', 'hidden', 'all'];
    const filterRow = h('div', { class: 'filter-row', role: 'group', 'aria-label': 'Filter image comments' });
    filters.forEach((filter) => filterRow.append(h('button', {
      type: 'button', 'aria-pressed': state.reviewFilter === filter ? 'true' : 'false', text: filter,
      onclick: () => { state.reviewFilter = filter; renderTab(); }
    })));
    const visible = comments.filter((comment) => state.reviewFilter === 'all' || comment.status === state.reviewFilter);
    dashContent.append(h('section', { class: 'a-card' },
      h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Project image comments' }), h('p', { text: 'Only approved comments appear publicly. Each comment is tied to an image in a published project.' }))),
      filterRow,
      visible.length ? h('div', { class: 'a-list' }, ...visible.map(commentAdminCard)) : h('p', { class: 'a-empty', text: 'No comments in this state.' })
    ));
  }

  function commentAdminCard(comment) {
    const card = h('article', { class: 'review-admin' });
    const image = h('img', { src: adminMediaUrl(comment.mediaUrl), alt: '', loading: 'lazy', class: 'comment-admin-image' });
    card.append(
      h('div', { class: 'review-admin-head' }, h('div', {}, h('strong', { text: comment.displayName }), ' ', chip(comment.status, comment.status)), h('span', { class: 'review-admin-meta', text: formatDate(comment.createdAt) })),
      h('div', { class: 'comment-admin-body' }, image, h('p', { class: 'review-admin-text', text: comment.text })),
      h('div', { class: 'review-admin-meta', text: `Project: ${comment.projectTitle} · image: ${comment.mediaUrl}` }),
      field('Public reply', textarea('reply', comment.reply || '', { rows: 2, maxlength: '1000', placeholder: 'Optional reply shown with the approved comment' }), 'Shown publicly with the comment after approval.'),
      h('div', { class: 'a-actions' },
        h('button', { class: 'a-btn a-btn-sm', type: 'button', text: comment.reply ? 'Save reply' : 'Add reply', onclick: () => saveCommentReply(comment.id, card.querySelector('[name="reply"]').value) }),
        comment.status !== 'approved' ? h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: 'Approve', onclick: () => setCommentStatus(comment.id, 'approved') }) : null,
        comment.status !== 'rejected' ? h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Reject', onclick: () => setCommentStatus(comment.id, 'rejected') }) : null,
        comment.status !== 'hidden' ? h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Hide', onclick: () => setCommentStatus(comment.id, 'hidden') }) : null,
        h('button', { class: 'a-btn a-btn-sm danger', type: 'button', text: 'Delete', onclick: () => deleteComment(comment) })
      )
    );
    return card;
  }

  async function setCommentStatus(id, status) {
    try {
      await api(`/api/admin/comments/${id}/status`, { method: 'POST', body: JSON.stringify({ status }) });
      toast(`Image comment ${status}.`);
      await loadData(); renderTab();
    } catch (err) { toast(err.message, true); }
  }

  async function saveCommentReply(id, reply) {
    try {
      await api(`/api/admin/comments/${id}`, { method: 'PUT', body: JSON.stringify({ reply }) });
      toast('Public reply saved.');
      await loadData(); renderTab();
    } catch (err) { toast(err.message, true); }
  }

  async function deleteComment(comment) {
    if (!confirmAction(`Permanently delete the image comment by ${comment.displayName}?`)) return;
    try {
      await api(`/api/admin/comments/${comment.id}`, { method: 'DELETE' });
      toast('Image comment deleted successfully.');
      await loadData(); renderTab();
    } catch (err) { toast(err.message, true); }
  }

  /* --------------------------------- media -------------------------------- */

  function renderMedia() {
    const fileInput = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime', multiple: true, class: 'a-input' });
    const altInput = input('alt', '', { placeholder: 'Describe the image' });
    const collectionInput = input('collection', '', { placeholder: 'Collection / album name' });
    const storageReady = state.data.mediaStorageConfigured === true;
    const readyMessage = 'Cloud media storage is connected. Images up to 20 MB and videos up to 100 MB.';
    const setupMessage = 'Cloud media storage is not configured. Configure Supabase Storage to enable media uploads.';
    const message = h('p', { class: 'auth-note', role: 'status', 'aria-live': 'polite', text: storageReady ? readyMessage : setupMessage });
    const uploadBtn = h('button', { class: 'a-btn primary', type: 'button', text: 'Upload media' });
    const cancelBtn = h('button', { class: 'a-btn danger', type: 'button', text: 'Cancel uploads', hidden: true });
    const uploadProgress = h('progress', { class: 'media-upload-progress', max: 1, value: 0, hidden: true, 'aria-label': 'Media upload progress' });
    let retryFiles = [];
    let uploadController = null;

    cancelBtn.addEventListener('click', () => uploadController?.abort());

    fileInput.addEventListener('change', () => {
      retryFiles = [];
      uploadBtn.textContent = 'Upload media';
      message.textContent = storageReady ? readyMessage : setupMessage;
    });

    uploadBtn.addEventListener('click', async () => {
      const files = retryFiles.length ? [...retryFiles] : Array.from(fileInput.files || []);
      if (!files.length) {
        toast('Choose one or more images or videos first.', true);
        return;
      }
      const allowedExts = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'svg', 'mp4', 'webm', 'mov']);
      const allowedTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml', 'video/mp4', 'video/webm', 'video/quicktime']);
      const isAllowed = (file) => {
        const type = (file.type || '').toLowerCase();
        if (allowedTypes.has(type)) return true;
        const ext = (file.name.split('.').pop() || '').toLowerCase();
        return allowedExts.has(ext);
      };
      if (files.some((file) => !isAllowed(file))) {
        toast('Choose JPEG, PNG, WebP, GIF, AVIF, SVG, MP4, WebM or MOV files only.', true);
        return;
      }
      const isVideo = (file) => (file.type || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
      if (files.some((file) => file.size > (isVideo(file) ? 50 : 100) * 1024 * 1024)) {
        toast('Images must be 100 MB or smaller and videos must be 50 MB or smaller (Supabase Free limit).', true);
        return;
      }
      retryFiles = [...files];
      uploadController = new AbortController();
      uploadProgress.hidden = false;
      uploadProgress.max = files.length;
      uploadProgress.value = 0;
      cancelBtn.hidden = false;
      uploadBtn.disabled = true;
      fileInput.disabled = true;
      let uploadedCount = 0;
      try {
        while (retryFiles.length) {
          const file = retryFiles[0];
          message.textContent = `Uploading ${file.name} (${uploadedCount + 1} of ${files.length})… You can cancel the remaining upload.`;
          await uploadMediaFile(file, altInput.value, collectionInput.value, uploadController.signal);
          retryFiles.shift();
          uploadedCount += 1;
          uploadProgress.value = uploadedCount;
        }
        toast(`Successfully uploaded ${uploadedCount} media file${uploadedCount === 1 ? '' : 's'}.`);
        fileInput.value = '';
        uploadBtn.textContent = 'Upload media';
        message.textContent = 'Upload complete.';
        await loadData();
        renderTab();
      } catch (err) {
        message.textContent = err.name === 'AbortError'
          ? `${uploadedCount} uploaded; ${retryFiles.length} remaining. The upload was cancelled. Select “Retry remaining” to continue.`
          : `${uploadedCount} uploaded; ${retryFiles.length} remaining. Select “Retry remaining” to continue. ${err.message}`;
        uploadBtn.textContent = 'Retry remaining';
        if (err.name !== 'AbortError') toast(err.message, true);
        if (uploadedCount) await loadData();
      } finally {
        uploadBtn.disabled = false;
        fileInput.disabled = false;
        uploadController = null;
        cancelBtn.hidden = true;
        uploadProgress.hidden = retryFiles.length === 0;
      }
    });

    dashContent.append(
      h('section', { class: 'a-card' },
        h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Media library' }), h('p', { text: 'Browse and reuse uploaded images and videos across projects and services.' }))),
        h('div', { class: 'a-form' },
          h('div', { class: 'row' }, field('Image or video files', fileInput), field('Alt text', altInput), field('Collection / album', collectionInput)),
          message,
          uploadProgress,
          h('div', { class: 'a-actions' }, uploadBtn, cancelBtn)
        )
      )
    );

    const search = input('mediaSearch', state.mediaQuery, { placeholder: 'Search filename, alt text or collection' });
    const kindFilter = select('mediaKind', state.mediaFilter, [{ value: 'all', label: 'All media' }, { value: 'image', label: 'Images' }, { value: 'video', label: 'Videos' }]);
    const collections = [...new Set(state.data.media.map((item) => String(item.collection || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const collectionFilter = select('mediaCollection', state.mediaCollection, [{ value: 'all', label: 'All albums' }, ...collections.map((name) => ({ value: name, label: name }))]);
    const grid = h('div', { class: 'media-grid' });
    const countLabel = h('h2', { text: '' });

    let filteredItems = [];
    let draggedMediaId = null;

    const validIds = new Set((state.data.media || []).map((m) => m.id));
    state.mediaSelectedIds = (state.mediaSelectedIds || []).filter((id) => validIds.has(id));

    const selectAllBtn = h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Select all' });
    const clearSelBtn = h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Clear', hidden: true });
    const selCountBadge = h('span', { class: 'media-bulk-count', hidden: true });
    const bulkHint = h('span', { class: 'media-bulk-hint', text: 'Drag any card to reorder · Check multiple to bulk edit or delete' });
    const bulkEditBtn = h('button', { class: 'a-btn a-btn-sm primary', type: 'button', text: '✎ Edit selected', hidden: true });
    const bulkDeleteBtn = h('button', { class: 'a-btn a-btn-sm danger', type: 'button', text: 'Delete selected', hidden: true });

    const bulkBar = h('div', { class: 'media-bulk-bar' },
      h('div', { class: 'media-bulk-left' }, selectAllBtn, clearSelBtn, selCountBadge, bulkHint),
      h('div', { class: 'media-bulk-right' }, bulkEditBtn, bulkDeleteBtn)
    );

    const syncBulkUi = () => {
      const selSet = new Set(state.mediaSelectedIds || []);
      const count = selSet.size;
      const visibleIds = filteredItems.map((m) => m.id);
      const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selSet.has(id));

      bulkBar.classList.toggle('has-selection', count > 0);
      selectAllBtn.disabled = filteredItems.length === 0;
      selectAllBtn.textContent = allVisibleSelected ? `Unselect all (${filteredItems.length})` : `Select all (${filteredItems.length})`;
      clearSelBtn.hidden = count === 0;
      selCountBadge.hidden = count === 0;
      selCountBadge.textContent = `${count} selected`;
      bulkHint.hidden = count > 0;
      bulkEditBtn.hidden = count === 0;
      bulkEditBtn.textContent = `✎ Edit selected (${count})`;
      bulkDeleteBtn.hidden = count === 0;
      bulkDeleteBtn.textContent = `Delete selected (${count})`;

      grid.querySelectorAll('.media-item[data-media-id]').forEach((cardEl) => {
        const isSel = selSet.has(cardEl.dataset.mediaId);
        cardEl.classList.toggle('is-selected', isSel);
        const chk = cardEl.querySelector('.media-card-check');
        if (chk) chk.classList.toggle('is-checked', isSel);
        const inputEl = cardEl.querySelector('.media-card-check input');
        if (inputEl) inputEl.checked = isSel;
      });
    };

    const toggleMediaSelection = (id, forceState = null) => {
      const next = new Set(state.mediaSelectedIds || []);
      const shouldSelect = forceState === null ? !next.has(id) : Boolean(forceState);
      if (shouldSelect) next.add(id);
      else next.delete(id);
      state.mediaSelectedIds = [...next];
      syncBulkUi();
    };

    const reorderMediaCardsById = async (sourceId, targetId) => {
      const fullList = (state.data.media || []).slice();
      const fromIdx = fullList.findIndex((m) => m.id === sourceId);
      const toIdx = fullList.findIndex((m) => m.id === targetId);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;
      const [moved] = fullList.splice(fromIdx, 1);
      fullList.splice(toIdx, 0, moved);
      state.data.media = fullList;
      renderGrid();
      try {
        await api('/api/admin/media/reorder', {
          method: 'POST',
          body: JSON.stringify({ ids: fullList.map((m) => m.id) })
        });
        toast('Media position order saved.');
        await loadData();
        renderTab();
      } catch (err) {
        toast(err.message || 'Could not reorder media.', true);
      }
    };

    selectAllBtn.addEventListener('click', () => {
      const selSet = new Set(state.mediaSelectedIds || []);
      const visibleIds = filteredItems.map((m) => m.id);
      const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selSet.has(id));
      if (allVisibleSelected) {
        visibleIds.forEach((id) => selSet.delete(id));
      } else {
        visibleIds.forEach((id) => selSet.add(id));
      }
      state.mediaSelectedIds = [...selSet];
      syncBulkUi();
    });

    clearSelBtn.addEventListener('click', () => {
      state.mediaSelectedIds = [];
      syncBulkUi();
    });

    bulkEditBtn.addEventListener('click', () => {
      const selSet = new Set(state.mediaSelectedIds || []);
      const selectedItems = (state.data.media || []).filter((m) => selSet.has(m.id));
      if (!selectedItems.length) return;
      openMediaBulkEditModal(selectedItems);
    });

    bulkDeleteBtn.addEventListener('click', async () => {
      const ids = [...(state.mediaSelectedIds || [])];
      if (!ids.length) return;
      if (!confirmAction(`Delete ${ids.length} selected media item${ids.length === 1 ? '' : 's'}? They will also be removed from any project or service using them.`)) return;
      bulkDeleteBtn.disabled = true;
      bulkEditBtn.disabled = true;
      try {
        const res = await api('/api/admin/media/bulk-delete', {
          method: 'POST',
          body: JSON.stringify({ ids })
        });
        state.mediaSelectedIds = [];
        const refs = res && res.removedFromCount ? ` (${res.removedFromCount} reference${res.removedFromCount === 1 ? '' : 's'} cleaned)` : '';
        toast(`Deleted ${res.deletedCount || ids.length} media item${ids.length === 1 ? '' : 's'}${refs}.`);
        await loadData();
        renderTab();
      } catch (err) {
        toast(err.message || 'Could not delete selected media.', true);
      } finally {
        bulkDeleteBtn.disabled = false;
        bulkEditBtn.disabled = false;
      }
    });

    const renderGrid = () => {
      state.mediaQuery = search.value;
      state.mediaFilter = kindFilter.value;
      state.mediaCollection = collectionFilter.value;
      const query = state.mediaQuery.trim().toLowerCase();
      filteredItems = state.data.media.filter((item) => {
        const kind = item.kind || (String(item.mime || '').startsWith('video/') ? 'video' : 'image');
        return (state.mediaFilter === 'all' || state.mediaFilter === kind) && (state.mediaCollection === 'all' || (item.collection || '') === state.mediaCollection) && (!query || `${item.filename} ${item.alt || ''} ${item.collection || ''}`.toLowerCase().includes(query));
      });
      countLabel.textContent = `Library (${filteredItems.length} of ${state.data.media.length})`;
      grid.replaceChildren();
      if (!filteredItems.length) {
        grid.append(h('p', { class: 'a-empty', text: state.data.media.length ? 'No media matches this search.' : 'No uploaded media yet.' }));
      } else {
        filteredItems.forEach((item) => grid.append(mediaCard(item, {
          toggleSelection: toggleMediaSelection,
          getDraggedId: () => draggedMediaId,
          setDraggedId: (val) => { draggedMediaId = val; },
          onReorder: reorderMediaCardsById
        })));
      }
      syncBulkUi();
    };
    search.addEventListener('input', renderGrid);
    kindFilter.addEventListener('change', renderGrid);
    collectionFilter.addEventListener('change', renderGrid);
    renderGrid();
    dashContent.append(h('section', { class: 'a-card' }, h('div', { class: 'a-card-head' }, countLabel), h('div', { class: 'row media-library-filters' }, field('Search', search), field('Type', kindFilter), field('Album', collectionFilter)), bulkBar, grid));
  }

  function openMediaBulkEditModal(items) {
    document.querySelectorAll('.media-modal-backdrop').forEach((node) => node.remove());
    const collectionInput = input('bulkCollection', '', { placeholder: 'e.g. TERRAX, Brand Identity (leave blank to keep unchanged)' });
    const clearAlbumCheck = h('input', { type: 'checkbox' });
    const altInput = input('bulkAlt', '', { placeholder: 'Optional shared alt text (leave blank to keep each item’s alt text)' });
    const applyBtn = h('button', { class: 'a-btn primary', type: 'button', text: `Save changes (${items.length})` });
    const closeModal = () => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKey);

    applyBtn.addEventListener('click', async () => {
      const payload = { ids: items.map((i) => i.id) };
      if (clearAlbumCheck.checked) payload.collection = '';
      else if (collectionInput.value.trim()) payload.collection = collectionInput.value.trim();
      if (altInput.value.trim()) payload.alt = altInput.value.trim();
      if (payload.collection === undefined && payload.alt === undefined) {
        toast('Enter an album name, check Clear album, or enter Alt text first.', true);
        return;
      }
      applyBtn.disabled = true;
      try {
        await api('/api/admin/media/bulk-update', { method: 'POST', body: JSON.stringify(payload) });
        toast(`Updated ${items.length} media item${items.length === 1 ? '' : 's'}.`);
        closeModal();
        await loadData();
        renderTab();
      } catch (err) {
        toast(err.message || 'Could not update selected media.', true);
      } finally {
        applyBtn.disabled = false;
      }
    });

    const thumbs = h('div', { class: 'media-bulk-thumbs' },
      ...items.slice(0, 12).map((item) => {
        const isVid = item.kind === 'video' || String(item.mime || '').startsWith('video/');
        return isVid
          ? h('video', { class: 'media-bulk-thumb', src: adminMediaUrl(item.url), muted: 'muted', preload: 'metadata' })
          : h('img', { class: 'media-bulk-thumb', src: adminMediaUrl(item.url), alt: item.alt || item.filename || '' });
      })
    );

    const modal = h('div', { class: 'media-modal', style: 'width:min(600px, 100%);', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Bulk edit ${items.length} media items` },
      h('div', { class: 'media-modal-head' },
        h('div', {},
          h('p', { class: 'overview-eyebrow', style: 'margin:0 0 4px;', text: 'BULK MEDIA EDIT' }),
          h('h3', { text: `Edit ${items.length} selected asset${items.length === 1 ? '' : 's'}` })
        ),
        h('button', { class: 'media-modal-close', type: 'button', 'aria-label': 'Close bulk media editor', text: '✕', onclick: closeModal })
      ),
      thumbs,
      items.length > 12 ? h('p', { class: 'media-meta', style: 'margin:0;', text: `+ ${items.length - 12} more selected` }) : null,
      h('div', { class: 'a-form' },
        field('Collection / album', collectionInput),
        h('label', { class: 'a-check' }, clearAlbumCheck, h('span', { text: 'Clear collection / album on selected items' })),
        field('Alt text (optional)', altInput),
        h('div', { class: 'a-actions' },
          applyBtn,
          h('button', { class: 'a-btn', type: 'button', text: 'Cancel', onclick: closeModal })
        )
      )
    );

    const backdrop = h('div', { class: 'media-modal-backdrop' }, modal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.body.append(backdrop);
  }

  function openMediaEditModal(item) {
    document.querySelectorAll('.media-modal-backdrop').forEach((node) => node.remove());
    const alt = input('alt', item.alt || '', { placeholder: 'Alt text' });
    const collection = input('collection', item.collection || '', { placeholder: 'Collection / album' });
    const playback = item.playback || { autoplay: false, loop: false, muted: true, controls: true, playbackRate: 1 };
    const playbackSelect = (name, value, options) => select(name, value, options.map((option) => ({ value: option, label: option })));
    const replaceInput = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime', hidden: true });
    const isVideo = item.kind === 'video' || String(item.mime || '').startsWith('video/');

    const closeModal = () => {
      document.removeEventListener('keydown', onKeyDown);
      backdrop.remove();
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKeyDown);

    replaceInput.addEventListener('change', async () => {
      const file = replaceInput.files && replaceInput.files[0];
      if (!file) return;
      if (!confirmAction('Replace this media everywhere it is used? The old file will be removed.')) return;
      const isVid = (file.type || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
      if (file.size > (isVid ? 50 : 100) * 1024 * 1024) {
        toast('Images must be 100 MB or smaller and videos must be 50 MB or smaller (Supabase Free limit).', true);
        return;
      }
      try {
        const uploaded = await uploadMediaFile(file, alt.value, collection.value);
        await api(`/api/admin/media/${item.id}`, {
          method: 'PUT',
          body: JSON.stringify({ replacementMediaId: uploaded.media.id, alt: alt.value })
        });
        toast('Successfully updated — media replaced.');
        closeModal();
        await loadData();
        renderTab();
      } catch (err) {
        toast(err.message, true);
      }
    });

    const playbackControls = isVideo
      ? h('div', { class: 'a-card', style: 'padding:14px; display:grid; gap:10px;' },
          h('strong', { style: 'font-size:12.5px; color:var(--white);', text: 'Video playback controls' }),
          h('div', { class: 'media-playback' },
            h('label', {}, h('input', { type: 'checkbox', checked: playback.autoplay, dataset: { playback: 'autoplay' } }), ' Autoplay'),
            h('label', {}, h('input', { type: 'checkbox', checked: playback.loop, dataset: { playback: 'loop' } }), ' Loop'),
            h('label', {}, h('input', { type: 'checkbox', checked: playback.muted, dataset: { playback: 'muted' } }), ' Muted'),
            h('label', {}, h('input', { type: 'checkbox', checked: playback.controls !== false, dataset: { playback: 'controls' } }), ' Controls'),
            h('label', {}, h('input', { type: 'checkbox', checked: playback.playsInline !== false, dataset: { playback: 'playsInline' } }), ' Play inline'),
            h('label', {}, h('input', { type: 'checkbox', checked: playback.desktop !== false, dataset: { playback: 'desktop' } }), ' Show on desktop'),
            h('label', {}, h('input', { type: 'checkbox', checked: playback.mobile !== false, dataset: { playback: 'mobile' } }), ' Show on mobile'),
            h('label', {}, h('input', { type: 'checkbox', checked: playback.pauseOffscreen !== false, dataset: { playback: 'pauseOffscreen' } }), ' Pause offscreen'),
            h('label', {}, h('input', { type: 'checkbox', checked: playback.clickToPlay === true, dataset: { playback: 'clickToPlay' } }), ' Click to play'),
            field('Playback speed', select('playbackRate', playback.playbackRate || 1, [0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => ({ value: rate, label: `${rate}×` })))),
            field('Poster image URL', input('playbackPoster', playback.poster || '', { placeholder: 'Choose a still image from Media' })),
            field('Object fit', playbackSelect('objectFit', playback.objectFit || 'cover', ['cover', 'contain'])),
            field('Object position', playbackSelect('objectPosition', playback.objectPosition || 'center', ['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right'])),
            field('Aspect ratio', playbackSelect('aspectRatio', playback.aspectRatio || '16:9', ['auto', '16:9', '4:3', '1:1', '9:16'])),
            field('Preload', playbackSelect('preload', playback.preload || 'metadata', ['none', 'metadata', 'auto'])),
            h('button', {
              class: 'a-btn a-btn-sm primary',
              type: 'button',
              text: 'Save playback',
              onclick: async () => {
                const settings = {};
                ['autoplay', 'loop', 'muted', 'controls', 'playsInline', 'desktop', 'mobile', 'pauseOffscreen', 'clickToPlay'].forEach((key) => { settings[key] = modal.querySelector(`[data-playback="${key}"]`).checked; });
                settings.playbackRate = Number(modal.querySelector('[name="playbackRate"]').value);
                settings.poster = modal.querySelector('[name="playbackPoster"]').value;
                settings.objectFit = modal.querySelector('[name="objectFit"]').value;
                settings.objectPosition = modal.querySelector('[name="objectPosition"]').value;
                settings.aspectRatio = modal.querySelector('[name="aspectRatio"]').value;
                settings.preload = modal.querySelector('[name="preload"]').value;
                try {
                  await api(`/api/admin/media/${item.id}`, { method: 'PUT', body: JSON.stringify({ playback: settings }) });
                  toast('Playback settings updated successfully.');
                  closeModal();
                  await loadData();
                  renderTab();
                } catch (err) {
                  toast(err.message, true);
                }
              }
            })
          )
        )
      : null;

    const modal = h('div', { class: 'media-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Edit ${item.filename}` },
      h('div', { class: 'media-modal-head' },
        h('div', { style: 'min-width:0;' },
          h('p', { class: 'overview-eyebrow', style: 'margin:0 0 4px;', text: isVideo ? 'VIDEO ASSET' : 'IMAGE ASSET' }),
          h('h3', { text: item.filename || 'Media details' })
        ),
        h('button', { class: 'media-modal-close', type: 'button', 'aria-label': 'Close media editor', text: '✕', onclick: closeModal })
      ),
      h('div', { class: 'media-modal-grid' },
        h('div', { style: 'display:grid; gap:12px;' },
          h('div', { class: 'media-modal-preview' },
            isVideo
              ? h('video', { src: adminMediaUrl(item.url), controls: 'controls', preload: 'metadata', playsinline: 'playsinline', 'aria-label': item.filename })
              : h('img', { src: adminMediaUrl(item.url), alt: item.alt || '' })
          ),
          h('div', { class: 'media-meta', text: `${item.filename} · ${Math.round((item.size || 0) / 1024)} KB${item.collection ? ` · ${item.collection}` : ''}` }),
          item.references && item.references.length
            ? h('div', { class: 'media-modal-refs' }, ...item.references.map((ref) => h('span', { class: 'media-modal-ref-pill', text: `Used in ${ref.type}: ${ref.slug}` })))
            : h('div', { class: 'media-meta', text: 'Not used in any project or service yet.' })
        ),
        h('div', { class: 'media-modal-side' },
          h('div', { class: 'a-form' },
            field('Alt text', alt),
            field('Collection / album', collection),
            h('div', { class: 'media-item-actions' },
              h('button', {
                class: 'a-btn primary',
                type: 'button',
                text: 'Save details',
                onclick: async () => {
                  try {
                    await api(`/api/admin/media/${item.id}`, { method: 'PUT', body: JSON.stringify({ alt: alt.value, collection: collection.value }) });
                    toast('Media details updated successfully.');
                    closeModal();
                    await loadData();
                    renderTab();
                  } catch (err) {
                    toast(err.message, true);
                  }
                }
              }),
              h('button', {
                class: 'a-btn',
                type: 'button',
                text: 'Copy URL',
                onclick: async () => {
                  try {
                    await navigator.clipboard.writeText(new URL(item.url, location.origin).href);
                    toast('Media URL copied successfully.');
                  } catch {
                    toast('Could not copy this URL. Open the media in a new tab.', true);
                  }
                }
              }),
              h('button', { class: 'a-btn', type: 'button', text: 'Replace file', onclick: () => replaceInput.click() }),
              replaceInput,
              h('button', {
                class: 'a-btn danger',
                type: 'button',
                text: 'Delete',
                onclick: async () => {
                  if (!confirmAction(`Delete “${item.filename}”? It will be removed from the library and from any project that uses it.`)) return;
                  try {
                    const res = await api(`/api/admin/media/${item.id}`, { method: 'DELETE' });
                    const removedCount = res && res.removedFrom ? res.removedFrom.length : 0;
                    toast(removedCount > 0
                      ? `Media deleted successfully (removed from ${removedCount} project reference${removedCount === 1 ? '' : 's'}).`
                      : 'Media deleted successfully.');
                    closeModal();
                    await loadData();
                    renderTab();
                  } catch (err) {
                    toast(err.message || 'Could not delete media.', true);
                  }
                }
              })
            )
          ),
          playbackControls
        )
      )
    );

    const backdrop = h('div', { class: 'media-modal-backdrop' }, modal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.body.append(backdrop);
  }

  function mediaCard(item, opts = {}) {
    const isVideo = item.kind === 'video' || String(item.mime || '').startsWith('video/');
    const isSelected = (state.mediaSelectedIds || []).includes(item.id);
    const checkInput = h('input', {
      type: 'checkbox',
      checked: isSelected,
      'aria-label': `Select ${item.alt || item.filename || 'media'}`,
      onchange: (e) => {
        e.stopPropagation();
        if (opts.toggleSelection) opts.toggleSelection(item.id, checkInput.checked);
      }
    });
    const checkPill = h('label', {
      class: `media-card-check${isSelected ? ' is-checked' : ''}`,
      title: 'Select media item',
      onclick: (e) => e.stopPropagation()
    },
    checkInput,
    h('span', { class: 'media-card-check-box', 'aria-hidden': 'true', text: '✓' }));

    const dragHandle = h('span', {
      class: 'media-card-drag-handle',
      title: 'Drag to reorder position',
      'aria-label': `Drag to reorder ${item.filename || 'media'}`,
      text: '⋮⋮',
      onclick: (e) => e.stopPropagation()
    });

    const editBtn = h('button', {
      class: 'media-card-edit-btn',
      type: 'button',
      'aria-label': `Edit ${item.filename}`,
      title: 'Edit media details',
      html: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg><span>Edit</span>',
      onclick: (e) => {
        e.stopPropagation();
        openMediaEditModal(item);
      }
    });

    const topRight = h('div', { class: 'media-card-top-right' }, dragHandle, editBtn);

    const card = h('div', {
      class: `media-item${isSelected ? ' is-selected' : ''}`,
      draggable: 'true',
      'data-media-id': item.id,
      title: item.alt || item.filename || 'Click to edit or drag to reorder',
      onclick: () => {
        if ((state.mediaSelectedIds || []).length > 0 && opts.toggleSelection) {
          opts.toggleSelection(item.id);
        } else {
          openMediaEditModal(item);
        }
      }
    },
      isVideo
        ? h('video', { src: adminMediaUrl(item.url), muted: 'muted', preload: 'metadata', playsinline: 'playsinline', 'aria-label': item.filename })
        : h('img', { src: adminMediaUrl(item.url), alt: item.alt || item.filename || '', loading: 'lazy' }),
      checkPill,
      isVideo ? h('span', { class: 'media-card-kind', text: 'VIDEO' }) : null,
      topRight
    );

    card.addEventListener('dragstart', (e) => {
      if (opts.setDraggedId) opts.setDraggedId(item.id);
      card.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(item.id));
      }
    });
    card.addEventListener('dragover', (e) => {
      const sourceId = opts.getDraggedId ? opts.getDraggedId() : null;
      if (!sourceId || sourceId === item.id) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      card.classList.add('is-drop-target');
    });
    card.addEventListener('dragleave', () => {
      card.classList.remove('is-drop-target');
    });
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('is-drop-target');
      const sourceId = (opts.getDraggedId && opts.getDraggedId()) || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
      if (opts.setDraggedId) opts.setDraggedId(null);
      if (!sourceId || sourceId === item.id) return;
      if (opts.onReorder) opts.onReorder(sourceId, item.id);
    });
    card.addEventListener('dragend', () => {
      if (opts.setDraggedId) opts.setDraggedId(null);
      document.querySelectorAll('.media-item').forEach((n) => n.classList.remove('is-dragging', 'is-drop-target'));
    });

    return card;
  }

  /* ------------------------------- content -------------------------------- */

  function renderContent() {
    const content = state.data.content;
    const hero = content.hero;
    const about = content.about;
    const contact = content.contact;
    const footer = content.footer;

    const fields = {
      eyebrow: input('eyebrow', hero.eyebrow),
      titleLead: input('titleLead', hero.titleLead),
      titleBreak: input('titleBreak', hero.titleBreak),
      titleAccent: input('titleAccent', hero.titleAccent),
      lede: textarea('lede', hero.lede, { rows: 3 }),
      primaryCtaLabel: input('primaryCtaLabel', hero.primaryCtaLabel),
      primaryCtaHref: input('primaryCtaHref', hero.primaryCtaHref),
      secondaryCtaLabel: input('secondaryCtaLabel', hero.secondaryCtaLabel),
      secondaryCtaHref: input('secondaryCtaHref', hero.secondaryCtaHref),
      stats: textarea('stats', hero.stats.map((s) => `${s.value} | ${s.label}`).join('\n'), { rows: 3, placeholder: '45+ | Projects delivered' }),
      aboutLabel: input('aboutLabel', about.label),
      aboutTitleLead: input('aboutTitleLead', about.titleLead),
      aboutTitleAccent: input('aboutTitleAccent', about.titleAccent),
      aboutLede: textarea('aboutLede', about.lede, { rows: 4 }),
      aboutQuote: textarea('aboutQuote', about.quote, { rows: 2 }),
      aboutSignature: input('aboutSignature', about.signature),
      aboutNote: input('aboutNote', about.note),
      aboutBased: input('aboutBased', about.based),
      aboutFocus: input('aboutFocus', about.focus),
      aboutStatus: input('aboutStatus', about.status),
      contactHeading: input('contactHeading', contact.heading),
      contactCopy: textarea('contactCopy', contact.copy, { rows: 2 }),
      contactEmail: input('contactEmail', contact.email, { type: 'email' }),
      contactLocation: input('contactLocation', contact.location),
      contactResponse: input('contactResponse', contact.responseTime),
      contactAvailability: input('contactAvailability', contact.availability),
      contactNote: input('contactNote', contact.note),
      availabilityBadge: input('availabilityBadge', content.availabilityBadge),
      footerDescription: textarea('footerDescription', footer.description, { rows: 2 }),
      footerLocation: input('footerLocation', footer.location),
      footerStatementLead: input('footerStatementLead', footer.statementLead),
      footerStatementAccent: input('footerStatementAccent', footer.statementAccent),
      footerStatementNote: input('footerStatementNote', footer.statementNote),
      footerCopyright: input('footerCopyright', footer.copyright),
      footerBuiltNote: input('footerBuiltNote', footer.builtNote)
    };
    const message = h('p', { class: 'auth-note', 'aria-live': 'polite', text: '' });
    let saveContentBtn = null;

    const form = h('form', { class: 'a-form editor-form' },
      h('details', { class: 'a-card editor-section', open: true },
        h('summary', { text: 'Hero section' }),
        h('div', { class: 'row' }, field('Eyebrow', fields.eyebrow), field('Availability badge', fields.availabilityBadge)),
        h('div', { class: 'row' }, field('Headline line 1', fields.titleLead), field('Line 2 (small word)', fields.titleBreak), field('Accent word', fields.titleAccent)),
        field('Supporting copy', fields.lede),
        h('div', { class: 'row' }, field('Primary CTA label', fields.primaryCtaLabel), field('Primary CTA link', fields.primaryCtaHref)),
        h('div', { class: 'row' }, field('Secondary CTA label', fields.secondaryCtaLabel), field('Secondary CTA link', fields.secondaryCtaHref)),
        field('Hero stats', fields.stats, 'One per line as “Value | Label”. Up to four.')
      ),
      h('details', { class: 'a-card editor-section' },
        h('summary', { text: 'About section' }),
        h('div', { class: 'row' }, field('Section label', fields.aboutLabel), field('Title lead', fields.aboutTitleLead), field('Title accent', fields.aboutTitleAccent)),
        field('Biography', fields.aboutLede),
        field('Pull quote', fields.aboutQuote),
        h('div', { class: 'row' }, field('Signature', fields.aboutSignature), field('Signature note', fields.aboutNote)),
        h('div', { class: 'row' }, field('Based in', fields.aboutBased), field('Focus', fields.aboutFocus), field('Status', fields.aboutStatus))
      ),
      h('details', { class: 'a-card editor-section' },
        h('summary', { text: 'Contact section' }),
        h('div', { class: 'row' }, field('Heading', fields.contactHeading), field('Copy', fields.contactCopy)),
        h('div', { class: 'row' }, field('Email', fields.contactEmail), field('Location', fields.contactLocation)),
        h('div', { class: 'row' }, field('Response time', fields.contactResponse), field('Availability line', fields.contactAvailability), field('Booking note', fields.contactNote))
      ),
      h('details', { class: 'a-card editor-section' },
        h('summary', { text: 'Footer section' }),
        field('Footer description', fields.footerDescription),
        h('div', { class: 'row' }, field('Location line', fields.footerLocation), field('Statement lead', fields.footerStatementLead), field('Statement accent', fields.footerStatementAccent)),
        h('div', { class: 'row' }, field('Statement note', fields.footerStatementNote), field('Copyright', fields.footerCopyright), field('Built note', fields.footerBuiltNote))
      ),
      message,
      h('div', { class: 'a-actions editor-sticky-actions' }, (saveContentBtn = h('button', { class: 'a-btn primary', type: 'submit', text: 'Save content' })))
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (saveContentBtn.disabled) return;
      saveContentBtn.disabled = true;
      saveContentBtn.textContent = 'Saving…';
      message.textContent = '';
      try {
        await api('/api/admin/content', {
          method: 'PUT',
          body: JSON.stringify({
            content: {
              hero: {
                eyebrow: fields.eyebrow.value,
                titleLead: fields.titleLead.value,
                titleBreak: fields.titleBreak.value,
                titleAccent: fields.titleAccent.value,
                lede: fields.lede.value,
                primaryCtaLabel: fields.primaryCtaLabel.value,
                primaryCtaHref: fields.primaryCtaHref.value,
                secondaryCtaLabel: fields.secondaryCtaLabel.value,
                secondaryCtaHref: fields.secondaryCtaHref.value,
                stats: pairs(fields.stats.value)
              },
              about: {
                label: fields.aboutLabel.value,
                titleLead: fields.aboutTitleLead.value,
                titleAccent: fields.aboutTitleAccent.value,
                lede: fields.aboutLede.value,
                quote: fields.aboutQuote.value,
                signature: fields.aboutSignature.value,
                note: fields.aboutNote.value,
                based: fields.aboutBased.value,
                focus: fields.aboutFocus.value,
                status: fields.aboutStatus.value
              },
              contact: {
                heading: fields.contactHeading.value,
                copy: fields.contactCopy.value,
                email: fields.contactEmail.value,
                location: fields.contactLocation.value,
                responseTime: fields.contactResponse.value,
                availability: fields.contactAvailability.value,
                note: fields.contactNote.value
              },
              footer: {
                description: fields.footerDescription.value,
                location: fields.footerLocation.value,
                statementLead: fields.footerStatementLead.value,
                statementAccent: fields.footerStatementAccent.value,
                statementNote: fields.footerStatementNote.value,
                copyright: fields.footerCopyright.value,
                builtNote: fields.footerBuiltNote.value
              },
              availabilityBadge: fields.availabilityBadge.value
            }
          })
        });
        toast('Website content updated successfully.');
        await loadData();
        renderTab();
      } catch (err) {
        message.textContent = err.message;
      } finally {
        saveContentBtn.disabled = false;
        saveContentBtn.textContent = 'Save content';
      }
    });

    dashContent.append(form);
  }

  /* ----------------------------- navigation ------------------------------- */

  function renderNavigation() {
    const nav = state.data.nav;
    const primary = textarea('primary', nav.primary.map((link) => `${link.label} | ${link.href}`).join('\n'), { rows: 5 });
    let saveNavBtn = null;
    const footerCols = textarea(
      'footerCols',
      nav.footer
        .map((column) => [`## ${column.title}`, ...column.links.map((link) => `${link.label} | ${link.href}`)].join('\n'))
        .join('\n\n'),
      { rows: 12 }
    );
    const message = h('p', { class: 'auth-note', 'aria-live': 'polite', text: '' });

    const form = h('form', { class: 'a-form' },
      h('section', { class: 'a-card' },
        h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Primary navigation' }), h('p', { text: 'Used by the desktop nav and the mobile menu.' }))),
        field('Links', primary, 'One per line as “Label | /link”.')
      ),
      h('section', { class: 'a-card' },
        h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Footer columns' }), h('p', { text: 'Start each column with “## Title”, then one link per line.' }))),
        field('Columns', footerCols, 'Example: ## Navigate followed by Work | /#work')
      ),
      message,
      h('div', { class: 'a-actions' }, (saveNavBtn = h('button', { class: 'a-btn primary', type: 'submit', text: 'Save navigation' })))
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (saveNavBtn.disabled) return;
      saveNavBtn.disabled = true;
      saveNavBtn.textContent = 'Saving…';
      message.textContent = '';
      const primaryLinks = lines(primary.value).map((line) => {
        const idx = line.indexOf('|');
        return idx === -1 ? { label: line, href: '#' } : { label: line.slice(0, idx).trim(), href: line.slice(idx + 1).trim() };
      });
      const columns = [];
      let current = null;
      String(footerCols.value).split(/\r?\n/).forEach((raw) => {
        const line = raw.trim();
        if (!line) return;
        if (line.startsWith('##')) {
          current = { title: line.replace(/^##\s*/, '').trim(), links: [] };
          columns.push(current);
          return;
        }
        if (!current) {
          current = { title: 'Links', links: [] };
          columns.push(current);
        }
        const idx = line.indexOf('|');
        current.links.push(idx === -1 ? { label: line, href: '#' } : { label: line.slice(0, idx).trim(), href: line.slice(idx + 1).trim() });
      });

      try {
        await api('/api/admin/content', {
          method: 'PUT',
          body: JSON.stringify({ nav: { primary: primaryLinks, footer: columns } })
        });
        toast('Navigation updated successfully.');
        await loadData();
        renderTab();
      } catch (err) {
        message.textContent = err.message;
      } finally {
        saveNavBtn.disabled = false;
        saveNavBtn.textContent = 'Save navigation';
      }
    });

    dashContent.append(form);
  }

  /* --------------------------------- seo ---------------------------------- */

  function renderSeo() {
    const seo = state.data.seo;
    const title = input('title', seo.title);
    const description = textarea('description', seo.description, { rows: 3 });
    const shareImage = input('shareImage', seo.shareImage);
    const canonicalBase = input('canonicalBase', seo.canonicalBase || '', { placeholder: 'https://your-domain.com' });
    const noindex = h('input', { type: 'checkbox', checked: seo.noindex });
    const message = h('p', { class: 'auth-note', 'aria-live': 'polite', text: '' });
    const picker = mediaPicker(shareImage);
    const saveSeoBtn = h('button', { class: 'a-btn primary', type: 'submit', text: 'Save settings' });

    const form = h('form', { class: 'a-form' },
      h('section', { class: 'a-card' },
        h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Site metadata' }), h('p', { text: 'Used for the homepage title, description and social share image.' }))),
        field('Site title', title, 'Up to 60 characters is ideal.', true),
        field('Meta description', description, 'Up to 160 characters is ideal.'),
        h('div', { class: 'row' }, field('Share image URL', shareImage), picker ? field('Media library', picker) : null),
        field('Canonical site URL', canonicalBase, 'Optional. Used for sitemap links when the site is deployed.'),
        h('label', { class: 'a-check' }, noindex, h('span', { text: 'Ask search engines not to index this site (adds noindex and blocks robots.txt).' })),
        message,
        h('div', { class: 'a-actions' }, saveSeoBtn)
      )
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (saveSeoBtn.disabled) return;
      saveSeoBtn.disabled = true;
      saveSeoBtn.textContent = 'Saving…';
      message.textContent = '';
      try {
        await api('/api/admin/content', {
          method: 'PUT',
          body: JSON.stringify({
            seo: {
              title: title.value,
              description: description.value,
              shareImage: shareImage.value,
              canonicalBase: canonicalBase.value,
              noindex: noindex.checked
            }
          })
        });
        toast('SEO settings updated successfully.');
        await loadData();
        renderTab();
      } catch (err) {
        message.textContent = err.message;
      } finally {
        saveSeoBtn.disabled = false;
        saveSeoBtn.textContent = 'Save settings';
      }
    });

    dashContent.append(form);
  }

  /* --------------------------- revision history --------------------------- */

  function renderRevisions() {
    const revisions = state.data.revisions || [];
    dashContent.append(h('section', { class: 'a-card' },
      h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Content revisions' }), h('p', { text: 'Project, service and website-content changes are kept as recent snapshots. Restore requires your password and a typed confirmation.' }))),
      revisions.length ? h('div', { class: 'a-list' }, ...revisions.map(revisionCard)) : h('p', { class: 'a-empty', text: 'No revisions saved yet. The next content edit will create one.' })
    ));
  }

  function buildRevisionActionMenu(revision) {
    const isOpenDiff = state.expandedRevisionId === revision.id;
    const wrap = h('div', { class: 'prj-menu-wrap' });
    const btn = h('button', {
      class: 'revision-edit-btn',
      type: 'button',
      'aria-label': `Edit revision actions for ${revision.label || revision.entityId}`,
      'aria-expanded': 'false'
    }, h('span', { text: 'Edit' }), h('span', { 'aria-hidden': 'true', text: '▾' }));
    const pop = h('div', { class: 'prj-menu-pop', hidden: true });
    const close = () => {
      pop.hidden = true;
      pop.classList.remove('is-floating');
      btn.setAttribute('aria-expanded', 'false');
      if (pop.parentElement === document.body) wrap.append(pop);
    };
    const positionFloatingPop = () => {
      if (pop.hidden) return;
      const rect = btn.getBoundingClientRect();
      const popRect = pop.getBoundingClientRect();
      const margin = 12;
      let top = rect.bottom + 6;
      if (top + popRect.height > window.innerHeight - margin) {
        top = Math.max(margin, rect.top - popRect.height - 6);
      }
      const left = Math.max(margin, Math.min(window.innerWidth - popRect.width - margin, rect.right - popRect.width));
      pop.style.top = `${Math.round(top)}px`;
      pop.style.left = `${Math.round(left)}px`;
    };

    const items = [];
    if (revision.before || revision.after) {
      items.push(h('button', {
        type: 'button',
        text: isOpenDiff ? 'Hide details' : (revision.before ? 'Compare changes' : 'Inspect snapshot'),
        onclick: () => {
          close();
          state.expandedRevisionId = isOpenDiff ? null : revision.id;
          renderTab();
        }
      }));
    }
    if (revision.before) {
      items.push(h('button', {
        class: 'is-danger',
        type: 'button',
        text: 'Restore this version',
        onclick: () => { close(); restoreRevision(revision); }
      }));
    }
    pop.append(...items);

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = pop.hidden;
      document.querySelectorAll('.prj-menu-pop').forEach((other) => {
        if (other !== pop) {
          other.hidden = true;
          other.classList.remove('is-floating');
        }
      });
      document.querySelectorAll('.prj-menu-btn[aria-expanded="true"], .revision-edit-btn[aria-expanded="true"]').forEach((otherBtn) => {
        if (otherBtn !== btn) otherBtn.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        document.body.append(pop);
        pop.classList.add('is-floating');
        pop.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        positionFloatingPop();
      } else {
        close();
      }
    });
    document.addEventListener('click', (e) => {
      if (!pop.hidden && !wrap.contains(e.target) && !pop.contains(e.target)) close();
    });
    window.addEventListener('resize', close, { passive: true });
    window.addEventListener('scroll', (e) => {
      if (!pop.hidden && e.target !== pop && !pop.contains(e.target)) close();
    }, { capture: true, passive: true });

    wrap.append(btn, pop);
    return wrap;
  }

  function revisionCard(revision) {
    const card = h('article', { class: 'revision-card' });
    const header = h('div', { class: 'revision-card-head' },
      h('div', { class: 'revision-card-info' },
        h('div', { class: 'revision-card-title-row' },
          h('strong', { text: revision.label || revision.entityId }),
          chip(revision.type, 'approved')
        ),
        h('span', { class: 'revision-card-meta', text: `${formatDate(revision.createdAt)} · ${revision.actor}` })
      ),
      h('div', { class: 'revision-card-right' },
        buildRevisionActionMenu(revision)
      )
    );
    card.append(header);
    if (!revision.before) {
      card.append(h('p', { class: 'a-row-meta', style: 'margin:0;', text: 'Original creation snapshot — inspect details from the Edit menu.' }));
    }
    if (state.expandedRevisionId === revision.id) {
      card.append(renderRevisionDiff(revision));
    }
    return card;
  }

  function renderRevisionDiff(revision) {
    const before = revision.before || {};
    const after = revision.after || {};
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
    const value = (item) => {
      const text = item === undefined ? '—' : typeof item === 'string' ? item : JSON.stringify(item, null, 2);
      return String(text).slice(0, 700);
    };
    return h('div', { class: 'revision-diff' }, ...keys.map((key) => h('div', { class: 'revision-diff-row' },
      h('strong', { text: key }),
      h('pre', { text: `Before\n${value(before[key])}` }),
      h('pre', { text: `After\n${value(after[key])}` })
    )));
  }

  async function restoreRevision(revision) {
    const currentPassword = window.prompt('Enter your current password to restore this revision.');
    if (currentPassword === null) return;
    const confirmation = window.prompt('This will replace the current version. Type RESTORE to continue.');
    if (confirmation === null) return;
    try {
      await api(`/api/admin/revisions/${revision.id}/restore`, { method: 'POST', body: JSON.stringify({ currentPassword, confirmation }) });
      toast('Revision restored.');
      state.expandedRevisionId = null;
      await loadData(); renderTab();
    } catch (err) { toast(err.message, true); }
  }

  function renderBackups() {
    const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'a-input' });
    const message = h('p', { class: 'auth-note', text: 'A content backup contains projects, services, reviews, comments, media references and site settings. It does not include admin credentials or the media files themselves.' });
    const restoreButton = h('button', { class: 'a-btn danger', type: 'button', text: 'Restore selected backup' });
    restoreButton.addEventListener('click', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) { toast('Choose a backup JSON file first.', true); return; }
      if (file.size > 7.5 * 1024 * 1024) { toast('Backup must be smaller than 7.5 MB.', true); return; }
      const currentPassword = window.prompt('Enter your current password to restore the backup.');
      if (currentPassword === null) return;
      const confirmation = window.prompt('This replaces site content and customer feedback. Type RESTORE to continue.');
      if (confirmation === null) return;
      restoreButton.disabled = true;
      try {
        const backup = JSON.parse(await file.text());
        const result = await api('/api/admin/backup/restore', { method: 'POST', body: JSON.stringify({ backup, currentPassword, confirmation }) });
        toast(`Backup restored: ${result.counts.projects} projects and ${result.counts.services} services.`);
        await loadData(); renderTab();
      } catch (err) {
        toast(err instanceof SyntaxError ? 'The selected file is not valid JSON.' : err.message, true);
      } finally { restoreButton.disabled = false; }
    });
    dashContent.append(
      h('section', { class: 'a-card' },
        h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Download backup' }), h('p', { text: 'Save a point-in-time copy outside the website before major changes.' }))),
        message,
        h('div', { class: 'a-actions' }, h('a', { class: 'a-btn primary', href: '/api/admin/backup' }, 'Download content backup'))
      ),
      h('section', { class: 'a-card' },
        h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Restore backup' }), h('p', { text: 'Restore overwrites current projects, services, reviews, comments and site settings. Admin accounts and sessions are preserved.' }))),
        h('div', { class: 'a-form' },
          field('Backup JSON file', fileInput),
          h('div', { class: 'a-actions' }, restoreButton)
        )
      )
    );
  }

  /* -------------------------------- account -------------------------------- */

  function renderAccount() {
    const admin = state.data.admin;
    const current = input('currentPassword', '', { type: 'password', autocomplete: 'current-password' });
    const next = input('newPassword', '', { type: 'password', autocomplete: 'new-password' });
    const confirm = input('confirmPassword', '', { type: 'password', autocomplete: 'new-password' });
    const pwMessage = h('p', { class: 'auth-note', 'aria-live': 'polite', text: '' });

    const updatePwBtn = h('button', { class: 'a-btn primary', type: 'submit', text: 'Update password' });
    const pwForm = h('form', { class: 'a-form' },
      field('Current password', current, null, true),
      h('div', { class: 'row' }, field('New password', next, 'At least 12 characters with upper case, lower case and a number.', true), field('Confirm new password', confirm, null, true)),
      pwMessage,
      h('div', { class: 'a-actions' }, updatePwBtn)
    );

    pwForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (updatePwBtn.disabled) return;
      pwMessage.textContent = '';
      if (next.value !== confirm.value) {
        pwMessage.textContent = 'Passwords do not match.';
        return;
      }
      updatePwBtn.disabled = true;
      updatePwBtn.textContent = 'Updating…';
      try {
        await api('/api/admin/account/password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword: current.value, newPassword: next.value })
        });
        pwForm.reset();
        toast('Password updated successfully. Other sessions were signed out.');
        await loadData();
        renderTab();
      } catch (err) {
        pwMessage.textContent = err.message;
      } finally {
        updatePwBtn.disabled = false;
        updatePwBtn.textContent = 'Update password';
      }
    });

    const mfaHost = h('div', {});
    const resetMfa = h('button', { class: 'a-btn', type: 'button', text: 'Reset authenticator' });
    resetMfa.addEventListener('click', async () => {
      if (!confirmAction('Reset the authenticator? You will need to add the new secret before your next sign-in.')) return;
      const currentPassword = window.prompt('Enter your current password to reset MFA.');
      if (currentPassword === null) return;
      try {
        const result = await api('/api/admin/account/mfa/start', { method: 'POST', body: JSON.stringify({ currentPassword }) });
        mfaHost.textContent = '';
        const code = input('code', '', { inputmode: 'numeric', maxlength: '6', placeholder: '6-digit code' });
        const msg = h('p', { class: 'auth-note', text: '' });
        mfaHost.append(
          window.createAuthenticatorQr(result.otpauthUri),
          h('p', { class: 'auth-note', text: 'Scan the QR code, or enter the setup key below manually. Then confirm with the current code:' }),
          h('div', { class: 'secret-box', text: result.secret }),
          h('div', { class: 'a-actions' },
            h('a', { class: 'a-btn a-btn-sm', href: result.otpauthUri, text: 'Open in app' }),
            h('button', {
              class: 'a-btn a-btn-sm',
              type: 'button',
              text: 'Copy',
              onclick: async () => {
                try {
                  await navigator.clipboard.writeText(result.secret);
                  toast('Secret copied.');
                } catch (err) {
                  toast('Copy failed — select the text manually.', true);
                }
              }
            })
          ),
          field('Authenticator code', code),
          msg,
          h('button', {
            class: 'a-btn primary',
            type: 'button',
            text: 'Confirm new authenticator',
            onclick: async () => {
              const confirmPassword = window.prompt('Confirm your current password to finish the MFA reset.');
              if (confirmPassword === null) return;
              try {
                await api('/api/admin/account/mfa/confirm', { method: 'POST', body: JSON.stringify({ code: code.value.trim(), currentPassword: confirmPassword }) });
                toast('Authenticator updated. Other sessions were signed out.');
                await loadData();
                renderTab();
              } catch (err) {
                msg.textContent = err.message;
              }
            }
          })
        );
      } catch (err) {
        toast(err.message, true);
      }
    });

    const sessionsTable = h('div', { class: 'a-table-wrap' },
      h('table', { class: 'a-table' },
        h('thead', {}, h('tr', {}, h('th', { text: 'Session' }), h('th', { text: 'Started' }), h('th', { text: 'Last seen' }), h('th', { text: 'IP' }), h('th', { text: '' }))),
        h('tbody', {}, ...state.data.sessions.map((session) =>
          h('tr', {},
            h('td', {}, h('strong', { text: session.current ? 'This device' : 'Signed in' }), h('div', { class: 'media-meta', text: session.userAgent || '' })),
            h('td', { text: formatDate(session.createdAt) }),
            h('td', { text: formatDate(session.lastSeenAt) }),
            h('td', { text: session.ip || '—' }),
            h('td', {}, session.current
              ? null
              : h('button', { class: 'a-btn a-btn-sm', type: 'button', text: 'Revoke', onclick: () => revokeSession(session.id) })
            )
          )
        ))
      )
    );

    const overview = h('section', { class: 'a-card account-security-overview' },
      h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Security overview' }), h('p', { text: 'Key security checks for your admin account.' }))),
      h('div', { class: 'a-grid cols-3' }, metric('•', 'Admin email'), metric(admin.mfaEnabled ? '✓' : '—', `Two-factor · ${admin.mfaEnabled ? 'enabled' : 'disabled'}`), metric(String(state.data.sessions.length), 'Active sessions'))
    );
    const profile = h('section', { class: 'a-card account-profile-card' },
      h('div', { class: 'account-profile-avatar', text: 'KM' }),
      h('div', { class: 'account-profile-copy' }, h('h3', { text: admin.displayName || 'Administrator' }), h('p', { text: admin.email }), h('p', { text: `Last sign-in · ${formatDate(admin.lastLoginAt)}` }))
    );
    const passwordCard = h('section', { class: 'a-card' }, h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Email & password' }), h('p', { text: 'Change the password for your administrator account.' }))), pwForm);
    const mfaCard = h('section', { class: 'a-card' },
      h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Two-factor authentication' }), h('p', { text: 'Manage your authenticator app. Codes are verified on the server.' }))),
      h('p', { class: 'auth-note', text: `Authenticator status: ${admin.mfaEnabled ? 'enabled' : 'disabled'}.` }),
      h('div', { class: 'a-actions' }, resetMfa), mfaHost
    );
    const sessionsCard = h('section', { class: 'a-card account-session-table' },
      h('div', { class: 'a-card-head' }, h('div', {}, h('h2', { text: 'Active sessions & devices' }), h('p', { text: 'Sessions expire after 8 hours. Revoke any device you do not recognise.' }))),
      sessionsTable
    );
    dashContent.append(
      h('div', { class: 'account-page-heading' }, h('div', {}, h('p', { class: 'overview-eyebrow', text: 'SETTINGS / ACCOUNT' }), h('h2', { text: 'Account & Security' }), h('p', { text: 'Manage your profile, login and security.' })), h('span', { class: 'a-btn', text: 'Admin account' })),
      h('div', { class: 'account-dashboard' }, overview,
        h('div', { class: 'account-column' }, profile, passwordCard, mfaCard),
        h('div', { class: 'account-column' }, sessionsCard)
      )
    );
  }

  async function revokeSession(id) {
    if (!confirmAction('Revoke this session?')) return;
    try {
      await api(`/api/admin/sessions/${id}/revoke`, { method: 'POST', body: '{}' });
      toast('Session revoked.');
      await loadData();
      renderTab();
    } catch (err) {
      toast(err.message, true);
    }
  }

  /* -------------------------------- activity ------------------------------- */

  function renderActivity() {
    const activity = [...state.data.activity].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const projects = state.data.projects || [];
    const media = state.data.media || [];
    const sessions = state.data.sessions || [];
    let selectedId = activity[0]?.id || '';
    let currentPage = 1;
    const pageSize = 8;
    const categoryOf = (entry) => {
      const action = String(entry.action || '').toLowerCase();
      if (/^admin\.|account\./.test(action)) return 'Security';
      if (/^media\./.test(action)) return 'Media';
      if (/^(review|comment)\./.test(action)) return 'Feedback';
      if (/^(project|service)\./.test(action)) return 'Projects';
      if (/^(content|navigation|seo)\./.test(action)) return 'Website';
      if (/^(backup|revision)\./.test(action)) return 'System';
      return 'Other';
    };
    const actionLabel = (action) => String(action || 'Activity').split(/[._-]/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(' ');
    const formatClock = (value) => {
      const date = new Date(value);
      if (!Number.isFinite(date.getTime())) return 'Time unavailable';
      return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
    };
    const startOfDay = (value) => { const date = new Date(value); date.setHours(0, 0, 0, 0); return date; };
    const today = startOfDay(new Date());
    const dayMs = 24 * 60 * 60 * 1000;
    const daysAgo = (days) => new Date(today.getTime() - days * dayMs);
    const within = (entry, start, end = new Date()) => {
      const time = Date.parse(entry.at);
      return Number.isFinite(time) && time >= start.getTime() && time < end.getTime();
    };
    const categoryCount = (category, entries = activity) => entries.filter((entry) => categoryOf(entry) === category).length;

    const header = h('div', { class: 'activity-heading' },
      h('div', {},
        h('p', { class: 'overview-eyebrow', text: 'MONITORING' }),
        h('h2', { text: 'Activity History' }),
        h('p', { text: 'Review changes, publishing actions and account events across your portfolio.' })
      ),
      h('div', { class: 'activity-heading-actions' },
        h('span', { class: 'dash-session-pill' }, h('i', { 'aria-hidden': 'true' }), 'Secure session'),
        h('button', { class: 'a-btn', type: 'button', text: '↓ Export logs', onclick: () => {
          const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
          const csv = [['Time', 'Action', 'Category', 'Entity', 'Entity ID', 'Details', 'Actor'], ...activity.map((entry) => [entry.at, actionLabel(entry.action), categoryOf(entry), entry.entity, entry.entityId, entry.meta, entry.actor])]
            .map((row) => row.map(quote).join(',')).join('\r\n');
          const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
          const link = h('a', { href: url, download: `portfolio-activity-${new Date().toISOString().slice(0, 10)}.csv` });
          document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
        } }),
        h('button', { class: 'a-btn', type: 'button', text: '▤ Backup history', onclick: () => { state.tab = 'backups'; renderNav(); renderTab(); } }),
        h('a', { class: 'a-btn', href: '/#work', target: '_blank', rel: 'noopener', text: 'Public site ↗' })
      )
    );

    const recent7 = activity.filter((entry) => within(entry, daysAgo(7)));
    const previous7 = activity.filter((entry) => within(entry, daysAgo(14), daysAgo(7)));
    const difference = (category) => categoryCount(category, recent7) - categoryCount(category, previous7);
    const trendText = (category) => {
      const amount = difference(category);
      return `${amount > 0 ? '+' : ''}${amount} this week`;
    };
    const metricCard = (iconName, value, label, note) => h('div', { class: 'activity-metric' },
      h('span', { class: 'activity-metric-icon', 'aria-hidden': 'true' }, icon(iconName)),
      h('span', { class: 'activity-metric-value', text: String(value) }),
      h('span', { class: 'activity-metric-label', text: label }),
      h('span', { class: 'activity-metric-note', text: note })
    );
    const metrics = h('div', { class: 'activity-metrics' },
      metricCard('activity', activity.length, 'Logged events', 'Latest audit entries'),
      metricCard('content', categoryCount('Projects') + categoryCount('Website'), 'Content changes', trendText('Projects')),
      metricCard('backups', categoryCount('Media'), 'Media events', trendText('Media')),
      metricCard('account', categoryCount('Security'), 'Security events', `${sessions.length} active sessions`),
      metricCard('projects', categoryCount('Feedback'), 'Feedback events', 'Reviews and comments')
    );

    const chart = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chart.setAttribute('viewBox', '0 0 760 190');
    chart.setAttribute('role', 'img');
    chart.setAttribute('aria-label', 'Activity events per day for the last 30 days');
    const timeline = Array.from({ length: 30 }, (_, index) => {
      const day = new Date(today.getTime() - (29 - index) * dayMs);
      return { day, count: activity.filter((entry) => startOfDay(new Date(entry.at)).getTime() === day.getTime()).length };
    });
    const maxCount = Math.max(4, ...timeline.map((item) => item.count));
    const chartLeft = 36, chartTop = 12, chartBottom = 148, chartWidth = 708;
    [0, 1, 2, 3].forEach((index) => {
      const y = chartTop + (chartBottom - chartTop) * index / 3;
      const line = document.createElementNS(chart.namespaceURI, 'line');
      line.setAttribute('x1', chartLeft); line.setAttribute('x2', chartLeft + chartWidth);
      line.setAttribute('y1', y); line.setAttribute('y2', y); line.setAttribute('class', 'activity-chart-gridline');
      chart.append(line);
      const label = document.createElementNS(chart.namespaceURI, 'text');
      label.setAttribute('x', '0'); label.setAttribute('y', y + 4); label.setAttribute('class', 'activity-chart-axis');
      label.textContent = String(Math.ceil(maxCount * (3 - index) / 3)); chart.append(label);
    });
    const points = timeline.map((item, index) => ({
      x: chartLeft + index * chartWidth / (timeline.length - 1),
      y: chartBottom - item.count / maxCount * (chartBottom - chartTop),
      day: item.day
    }));
    const linePath = points.map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
    const area = document.createElementNS(chart.namespaceURI, 'path');
    area.setAttribute('d', `${linePath} L${chartLeft + chartWidth},${chartBottom} L${chartLeft},${chartBottom} Z`);
    area.setAttribute('class', 'activity-chart-area'); chart.append(area);
    const stroke = document.createElementNS(chart.namespaceURI, 'path');
    stroke.setAttribute('d', linePath); stroke.setAttribute('class', 'activity-chart-line'); chart.append(stroke);
    [0, 5, 10, 15, 20, 25, 29].forEach((index) => {
      const point = points[index];
      const label = document.createElementNS(chart.namespaceURI, 'text');
      label.setAttribute('x', point.x); label.setAttribute('y', '178'); label.setAttribute('text-anchor', index === 0 ? 'start' : index === 29 ? 'end' : 'middle'); label.setAttribute('class', 'activity-chart-axis');
      label.textContent = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short' }).format(point.day); chart.append(label);
    });
    const chartPanel = h('section', { class: 'a-card activity-chart-panel' },
      h('div', { class: 'activity-panel-heading' }, h('h3', { text: 'Activity overview' }), h('span', { class: 'activity-range-label', text: 'Last 30 days' })), chart
    );

    const donutColors = ['#D8AA80', '#9C6F52', '#6D4E3A', '#E8D0B8', '#8D7B6E', '#57463B'];
    const categories = ['Projects', 'Media', 'Security', 'Feedback', 'Website', 'System'];
    const donutTotal = categories.reduce((sum, category) => sum + categoryCount(category), 0);
    let angle = 0;
    const segments = categories.map((category, index) => {
      const count = categoryCount(category);
      const from = angle;
      angle += donutTotal ? count / donutTotal * 360 : 0;
      return `${donutColors[index]} ${from.toFixed(1)}deg ${angle.toFixed(1)}deg`;
    });
    const donutGradient = donutTotal ? `conic-gradient(${segments.join(', ')})` : 'conic-gradient(rgba(255,255,255,.08) 0 360deg)';
    const donut = h('div', { class: 'activity-donut', style: `--activity-donut: ${donutGradient}` },
      h('span', {}, h('strong', { text: String(donutTotal) }), h('small', { text: 'Events' }))
    );
    const legend = h('div', { class: 'activity-legend' }, ...categories.map((category, index) => {
      const count = categoryCount(category);
      const percent = donutTotal ? Math.round(count / donutTotal * 100) : 0;
      return h('div', { class: 'activity-legend-item' }, h('i', { style: `--legend-color:${donutColors[index]}` }), h('span', { text: category }), h('strong', { text: `${percent}%` }));
    }));
    const typePanel = h('section', { class: 'a-card activity-type-panel' }, h('div', { class: 'activity-panel-heading' }, h('h3', { text: 'Activity by type' })), h('div', { class: 'activity-type-content' }, donut, legend));
    const trendItems = [
      ['Projects', 'Projects updated', 'projects'], ['Media', 'Media changes', 'media'], ['Security', 'Security events', 'account']
    ];
    const trendPanel = h('section', { class: 'a-card activity-trends-panel' },
      h('div', { class: 'activity-panel-heading' }, h('h3', { text: 'Recent trends' })),
      h('div', { class: 'activity-trend-list' }, ...trendItems.map(([category, label, iconName]) => h('div', { class: 'activity-trend-item' },
        h('span', { class: 'activity-trend-icon', 'aria-hidden': 'true' }, icon(iconName)),
        h('span', { text: label }),
        h('strong', { class: difference(category) < 0 ? 'is-down' : '', text: trendText(category) })
      )))
    );
    const summaries = h('div', { class: 'activity-summary-grid' }, chartPanel, typePanel, trendPanel);

    const search = input('activitySearch', '', { type: 'search', placeholder: 'Search activity, project, user…', 'aria-label': 'Search activities' });
    const range = select('activityRange', '30', [{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: 'all', label: 'All available' }]);
    const categoryFilter = select('activityCategory', 'all', [{ value: 'all', label: 'All categories' }, ...categories.map((value) => ({ value, label: value }))]);
    const actors = [...new Set(activity.map((entry) => String(entry.actor || 'System')))].sort((a, b) => a.localeCompare(b));
    const userFilter = select('activityUser', 'all', [{ value: 'all', label: 'All users' }, ...actors.map((value) => ({ value, label: value === 'visitor' ? 'Visitor' : value }))]);
    const reset = h('button', { class: 'a-btn activity-reset', type: 'button', text: '↻ Reset', onclick: () => { search.value = ''; range.value = '30'; categoryFilter.value = 'all'; userFilter.value = 'all'; currentPage = 1; renderRows(); } });
    const tableBody = h('tbody', {});
    const pageSummary = h('span', { class: 'activity-pagination-summary' });
    const pageControls = h('div', { class: 'activity-pagination-controls' });
    const tableWrap = h('div', { class: 'a-table-wrap activity-table-wrap' }, h('table', { class: 'a-table activity-table' },
      h('thead', {}, h('tr', {}, h('th', { text: 'TIME' }), h('th', { text: 'ACTIVITY' }), h('th', { text: 'USER / ROLE' }), h('th', { text: 'AFFECTED ITEM' }), h('th', { text: '' }))), tableBody));
    const details = h('aside', { class: 'activity-details-panel', 'aria-live': 'polite' });
    const tableCard = h('section', { class: 'a-card activity-log-card' },
      h('div', { class: 'activity-panel-heading' }, h('div', {}, h('h3', { text: 'Activity log' }), h('p', { text: 'Select an event to view its audit details.' }))),
      h('div', { class: 'activity-filterbar' }, field('Search', search), field('Date range', range), field('Category', categoryFilter), field('User', userFilter), reset),
      h('div', { class: 'activity-results-layout' }, tableWrap, details),
      h('div', { class: 'activity-pagination' }, pageSummary, pageControls)
    );

    const imageFor = (entry) => {
      const target = entry.entity === 'project'
        ? projects.find((project) => project.id === entry.entityId || project.slug === entry.meta)
        : entry.entity === 'media' ? media.find((item) => item.id === entry.entityId) : null;
      return target?.cover || target?.url || (entry.entity === 'project' ? target?.cover : '') || '';
    };
    const renderDetails = (entry) => {
      if (!entry) { details.replaceChildren(h('p', { class: 'a-empty', text: 'Choose an activity to see its details.' })); return; }
      const category = categoryOf(entry);
      const imageUrl = imageFor(entry);
      const thumb = h('span', { class: 'activity-detail-thumb' });
      if (imageUrl) {
        const image = h('img', { src: adminMediaUrl(imageUrl), alt: '', loading: 'lazy' });
        image.addEventListener('error', () => { image.remove(); thumb.classList.add('is-empty'); }, { once: true });
        thumb.append(image);
      } else { thumb.classList.add('is-empty'); thumb.append(h('span', { 'aria-hidden': 'true', text: (entry.entity || '•').slice(0, 1).toUpperCase() })); }
      details.replaceChildren(
        h('div', { class: 'activity-details-head' }, h('h3', { text: 'Activity details' }), h('button', { class: 'dash-icon-btn', type: 'button', text: '×', 'aria-label': 'Clear selected activity', onclick: () => { selectedId = ''; renderDetails(null); } })),
        h('div', { class: 'activity-selected-event' },
          h('span', { class: `activity-event-icon is-${category.toLowerCase()}`, 'aria-hidden': 'true' }, icon(category === 'Security' ? 'account' : category === 'Media' ? 'media' : category === 'System' ? 'backups' : category === 'Website' ? 'content' : 'projects')),
          h('div', {}, h('strong', { text: actionLabel(entry.action) }), h('span', { text: `${formatDate(entry.at)} · ${formatClock(entry.at)}` })),
          h('span', { class: `activity-category-badge is-${category.toLowerCase()}`, text: category })
        ),
        h('div', { class: 'activity-detail-media' }, thumb, h('div', {}, h('span', { class: 'activity-detail-label', text: 'Affected item' }), h('strong', { text: entry.meta || entry.entity || '—' }), h('span', { text: `${entry.entity || 'System'}${entry.entityId ? ` · ${entry.entityId}` : ''}` }))),
        h('div', { class: 'activity-detail-row' }, h('span', { text: 'User / role' }), h('strong', { text: `${entry.actor || 'System'} · ${entry.actor === 'visitor' ? 'Visitor' : 'Admin'}` })),
        h('div', { class: 'activity-detail-row' }, h('span', { text: 'Event ID' }), h('strong', { class: 'activity-id', text: entry.id || '—' })),
        h('p', { class: 'activity-detail-note', text: 'This audit event records the action and target. Device and IP details are not attached to this event.' })
      );
    };
    const renderRows = () => {
      const query = search.value.trim().toLocaleLowerCase();
      const days = range.value === 'all' ? 0 : Number(range.value);
      const cutoff = days ? daysAgo(days) : null;
      const filtered = activity.filter((entry) => {
        const category = categoryOf(entry);
        const target = projects.find((project) => project.id === entry.entityId);
        const haystack = `${entry.action} ${category} ${entry.actor} ${entry.entity} ${entry.entityId} ${entry.meta} ${target?.title || ''}`.toLocaleLowerCase();
        return (!cutoff || within(entry, cutoff)) && (categoryFilter.value === 'all' || categoryFilter.value === category) && (userFilter.value === 'all' || userFilter.value === entry.actor) && (!query || haystack.includes(query));
      });
      const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
      currentPage = Math.min(currentPage, pageCount);
      const pageEntries = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
      if (!pageEntries.some((entry) => entry.id === selectedId)) selectedId = pageEntries[0]?.id || '';
      tableBody.replaceChildren(...(pageEntries.length ? pageEntries.map((entry) => {
        const category = categoryOf(entry);
        const thumb = h('span', { class: 'activity-row-thumb' });
        const imageUrl = imageFor(entry);
        if (imageUrl) {
          const image = h('img', { src: adminMediaUrl(imageUrl), alt: '', loading: 'lazy' });
          image.addEventListener('error', () => { image.remove(); thumb.classList.add('is-empty'); }, { once: true });
          thumb.append(image);
        } else { thumb.classList.add('is-empty'); thumb.append(h('span', { 'aria-hidden': 'true', text: (entry.entity || '•').slice(0, 1).toUpperCase() })); }
        const date = new Date(entry.at);
        const row = h('tr', { class: `activity-log-row${selectedId === entry.id ? ' is-selected' : ''}`, tabindex: '0', 'aria-selected': selectedId === entry.id ? 'true' : 'false', onclick: () => { selectedId = entry.id; renderRows(); } },
          h('td', {}, h('span', { class: 'activity-date', text: Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short', year: 'numeric' }).format(date) : '—' }), h('span', { class: 'activity-time', text: formatClock(entry.at) })),
          h('td', {}, h('div', { class: 'activity-action-cell' }, h('span', { class: `activity-event-icon is-${category.toLowerCase()}`, 'aria-hidden': 'true' }, icon(category === 'Security' ? 'account' : category === 'Media' ? 'media' : category === 'System' ? 'backups' : category === 'Website' ? 'content' : 'projects')), h('span', {}, h('strong', { text: actionLabel(entry.action) }), h('small', { text: entry.meta || `${entry.entity || 'System'} event` })))),
          h('td', {}, h('span', { class: 'activity-actor-avatar', text: (entry.actor || 'S').slice(0, 2).toUpperCase() }), h('span', { class: 'activity-actor-copy' }, h('strong', { text: entry.actor || 'System' }), h('small', { text: entry.actor === 'visitor' ? 'Visitor' : 'Admin' }))),
          h('td', {}, h('div', { class: 'activity-target-cell' }, thumb, h('span', {}, h('strong', { text: entry.entity === 'project' ? (projects.find((project) => project.id === entry.entityId)?.title || entry.meta || 'Project') : entry.meta || entry.entity || '—' }), h('small', { text: entry.entity || 'System' })))),
          h('td', { class: 'activity-row-arrow', text: '›', 'aria-hidden': 'true' })
        );
        row.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectedId = entry.id; renderRows(); } });
        return row;
      }) : [h('tr', {}, h('td', { colspan: '5', class: 'activity-empty-cell', text: activity.length ? 'No events match these filters.' : 'No activity has been recorded yet.' }))]));
      pageSummary.textContent = `Showing ${filtered.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, filtered.length)} of ${filtered.length} events`;
      pageControls.replaceChildren();
      if (pageCount > 1) pageControls.append(
        h('button', { class: 'a-btn a-btn-sm', type: 'button', text: '←', disabled: currentPage <= 1, 'aria-label': 'Previous page', onclick: () => { currentPage -= 1; renderRows(); } }),
        h('span', { class: 'activity-page-number', text: `${currentPage} / ${pageCount}` }),
        h('button', { class: 'a-btn a-btn-sm', type: 'button', text: '→', disabled: currentPage >= pageCount, 'aria-label': 'Next page', onclick: () => { currentPage += 1; renderRows(); } })
      );
      renderDetails(activity.find((entry) => entry.id === selectedId));
    };
    [search, range, categoryFilter, userFilter].forEach((control) => control.addEventListener(control === search ? 'input' : 'change', () => { currentPage = 1; renderRows(); }));
    renderRows();
    dashContent.replaceChildren(header, metrics, summaries, tableCard);
  }

  /* --------------------------------- boot --------------------------------- */

  logoutBtn?.addEventListener('click', async () => {
    if (!confirmProjectExit()) return;
    state.projectDirty = false;
    try {
      await api('/api/admin/logout', { method: 'POST', body: '{}' });
      location.replace(LOGIN_URL);
    } catch (err) {
      toast('Could not sign out. Please try again.', true);
    }
  });

  window.addEventListener('beforeunload', (event) => {
    if (!state.projectDirty) return;
    event.preventDefault();
    event.returnValue = '';
  });

  document.querySelectorAll('[data-admin-icon]').forEach((node) => node.replaceChildren(icon(node.dataset.adminIcon)));

  function setMobileNavigation(open) {
    dashSidebar?.classList.toggle('is-open', open);
    dashView?.classList.toggle('mobile-nav-open', open);
    mobileNavToggle?.setAttribute('aria-expanded', String(open));
    mobileNavToggle?.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    mobileNavToggle?.replaceChildren(icon(open ? 'close' : 'menu'));
  }

  sidebarToggle?.addEventListener('click', () => {
    const collapsed = dashView.classList.toggle('is-collapsed');
    sidebarToggle.setAttribute('aria-pressed', collapsed ? 'true' : 'false');
    sidebarToggle.setAttribute('aria-label', collapsed ? 'Expand navigation' : 'Collapse navigation');
    sidebarToggle.title = collapsed ? 'Expand navigation' : 'Collapse navigation';
    sidebarToggle.replaceChildren(icon(collapsed ? 'chevron-right' : 'chevron-left'));
    try { localStorage.setItem('km-admin-sidebar-collapsed', collapsed ? '1' : '0'); } catch {}
  });

  mobileNavToggle?.addEventListener('click', () => {
    setMobileNavigation(!dashSidebar.classList.contains('is-open'));
  });

  dashView?.addEventListener('click', (event) => {
    if (event.target !== dashView || !dashSidebar?.classList.contains('is-open')) return;
    setMobileNavigation(false);
    mobileNavToggle?.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dashSidebar?.classList.contains('is-open')) {
      setMobileNavigation(false);
      mobileNavToggle?.focus();
    }
  });

  try {
    if (dashView && localStorage.getItem('km-admin-sidebar-collapsed') === '1' && window.matchMedia('(min-width: 961px)').matches) {
      dashView.classList.add('is-collapsed');
      sidebarToggle?.setAttribute('aria-pressed', 'true');
      sidebarToggle?.setAttribute('aria-label', 'Expand navigation');
      if (sidebarToggle) sidebarToggle.replaceChildren(icon('chevron-right'));
    }
  } catch {}

  async function boot() {
    if (!isLoginPage) {
      await enterDashboard();
      return;
    }
    try {
      await api('/api/admin/session');
      location.replace(DASHBOARD_URL);
      return;
    } catch (err) {
      if (err.status !== 401) {
        // fall through to sign-in; server errors are shown after submit
      }
    }
    try {
      const status = await api('/api/admin/status');
      if (status.hasAdmin) showLogin();
      else showSetup();
    } catch (err) {
      showLogin('The server could not be reached. Make sure it is running.');
    }
  }

  boot();
})();

