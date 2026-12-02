/* ==========================================================================
   Public site content loader.
   - Static HTML stays as the no-JS fallback.
   - Published content from /api/site replaces editable copy, projects,
     services and navigation.
   ========================================================================== */
(() => {
  'use strict';

  const FALLBACK_IMAGE =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 1000"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000000"/><stop offset="1" stop-color="#1B1410"/></linearGradient></defs><rect width="1400" height="1000" fill="url(#g)"/><g fill="none" stroke="#8E664C" stroke-opacity=".28"><rect x="70" y="70" width="1260" height="860"/><path d="M70 250h1260M70 760h1260"/></g><text x="700" y="540" text-anchor="middle" font-family="Manrope, Arial" font-size="72" font-weight="800" fill="#F7F3F0" opacity=".85">KM</text></svg>`
    );

  const ARROW =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5" /></svg>';

  const SERVICE_ICONS = [
    '<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="m11 2.5 8.5 5v10L11 22l-8.5-4.5v-10L11 2.5Z" /><path d="M2.5 7.5 11 12.4l8.5-4.9M11 12.4V22" /></svg>',
    '<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="3.8" width="18" height="14.4" rx="2" /><path d="M2 8.2h18M5 6h.01M7.4 6h.01" stroke-linecap="round" /></svg>',
    '<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="11" cy="11" r="8.6" /><path d="m15.2 6.8-2.4 6-6 2.4 2.4-6 6-2.4Z" stroke-linejoin="round" /></svg>',
    '<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="m11 2.2 7.5 4.2v7.2L11 17.8 2.5 13.6V6.4L11 2.2Z" /><path d="M2.5 6.4 10 10.6l7.5-4.2M10 10.6v7.2" /></svg>',
    '<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="11" cy="11" r="8.6" /><path d="M11 6.4v9.2M6.4 11h9.2" stroke-linecap="round" /></svg>',
    '<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M3 4h16v14H3z" /><path d="M3 8h16M7 12h8M7 15h5" stroke-linecap="round" /></svg>'
  ];

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'html') node.innerHTML = value;
      else node.setAttribute(key, value);
    });
    children.filter(Boolean).forEach((child) => node.append(child.nodeType ? child : document.createTextNode(String(child))));
    return node;
  }

  function mediaElement(src, alt, playback = null, kind = '') {
    if (!src) return image(src, alt);
    const clean = src;
    if (kind === 'video' || /\.(mp4|webm|mov|ogg|m4v)($|\?)/i.test(clean)) {
      const cfg = playback && typeof playback === 'object' ? playback : {};
      const shouldLoop = cfg.loop !== undefined ? cfg.loop === true : true;
      const shouldMute = cfg.muted !== undefined ? cfg.muted !== false : true;
      const shouldAutoplay = cfg.autoplay !== undefined ? cfg.autoplay === true : true;
      const video = el('video', {
        src: clean,
        muted: shouldMute ? 'muted' : null,
        loop: shouldLoop ? 'loop' : null,
        autoplay: shouldAutoplay && shouldMute ? 'autoplay' : null,
        controls: cfg.controls === true && !shouldAutoplay ? 'controls' : null,
        playsinline: 'playsinline',
        preload: cfg.preload || 'metadata',
        poster: cfg.poster || null,
        'aria-label': alt || ''
      });
      video.muted = shouldMute;
      video.loop = shouldLoop;
      video.playsInline = true;
      if (shouldAutoplay && shouldMute) {
        video.autoplay = true;
        video.addEventListener('canplay', () => { video.play().catch(() => {}); }, { once: true });
      }
      if (cfg.playbackRate) {
        video.addEventListener('loadedmetadata', () => { video.playbackRate = Number(cfg.playbackRate) || 1; }, { once: true });
      }
      return video;
    }
    return image(clean, alt);
  }

  function image(src, alt) {
    const clean = src;
    const img = el('img', { src: clean || FALLBACK_IMAGE, alt: alt || '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { img.src = FALLBACK_IMAGE; }, { once: true });
    return img;
  }

  function bindText(key, value) {
    if (value === undefined || value === null) return;
    document.querySelectorAll(`[data-bind="${key}"]`).forEach((node) => {
      node.textContent = String(value);
    });
  }

  function applyContent(content) {
    if (!content) return;
    const hero = content.hero || {};
    bindText('hero.eyebrow', hero.eyebrow);
    bindText('hero.titleLead', hero.titleLead);
    bindText('hero.titleBreak', hero.titleBreak);
    bindText('hero.titleAccent', hero.titleAccent);
    bindText('hero.lede', hero.lede);
    bindText('hero.primaryCtaLabel', hero.primaryCtaLabel);
    bindText('hero.secondaryCtaLabel', hero.secondaryCtaLabel);
    document.querySelectorAll('.hero-actions').forEach((group) => {
      const links = group.querySelectorAll('a');
      if (links[0] && hero.primaryCtaHref) links[0].setAttribute('href', hero.primaryCtaHref);
      if (links[1] && hero.secondaryCtaHref) links[1].setAttribute('href', hero.secondaryCtaHref);
    });

    const statsHost = document.querySelector('.hero-stats');
    if (statsHost && Array.isArray(hero.stats) && hero.stats.length) {
      statsHost.textContent = '';
      hero.stats.forEach((stat) => {
        const strong = el('strong', { text: stat.value });
        const match = /^(.*[0-9])(\+)$/.exec(stat.value || '');
        if (match) {
          strong.textContent = match[1];
          strong.append(el('em', { text: '+' }));
        }
        statsHost.append(el('div', { class: 'stat' }, el('dt', {}, strong), el('dd', { text: stat.label })));
      });
    }

    const about = content.about || {};
    bindText('about.label', about.label);
    bindText('about.titleLead', about.titleLead);
    bindText('about.titleAccent', about.titleAccent);
    bindText('about.lede', about.lede);
    bindText('about.quote', about.quote);
    bindText('about.signature', about.signature);
    bindText('about.note', about.note);
    const infoValues = document.querySelectorAll('.about-info .info-row');
    if (infoValues[0]) infoValues[0].lastElementChild.textContent = about.based || '';
    if (infoValues[1]) infoValues[1].lastElementChild.textContent = about.focus || '';
    if (infoValues[2]) {
      const cell = infoValues[2].lastElementChild;
      cell.textContent = '';
      cell.append(el('i', { class: 'dot', 'aria-hidden': 'true' }), document.createTextNode(` ${about.status || ''}`));
    }

    const contact = content.contact || {};
    const contactHeading = document.querySelector('.contact-info h2');
    if (contactHeading && contact.heading) contactHeading.textContent = contact.heading;
    const contactCopy = document.querySelector('.contact-info > p');
    if (contactCopy && contact.copy) contactCopy.textContent = contact.copy;
    const contactLines = document.querySelectorAll('.contact-details .contact-line');
    if (contactLines[0]) {
      const link = contactLines[0].querySelector('a');
      if (link && contact.email) {
        link.textContent = contact.email;
        link.href = `mailto:${contact.email}`;
      }
    }
    if (contactLines[1] && contact.location) contactLines[1].lastElementChild.textContent = contact.location;
    if (contactLines[2] && contact.responseTime) contactLines[2].lastElementChild.textContent = contact.responseTime;
    document.querySelectorAll('.contact-meta').forEach((node) => {
      if (contact.availability) {
        node.textContent = '';
        node.append(el('span', { class: 'dot', 'aria-hidden': 'true' }), document.createTextNode(` ${contact.availability}`));
      }
    });
    const contactNote = document.querySelector('#contact .section-head .section-note');
    if (contactNote && contact.note) contactNote.textContent = contact.note;

    const footer = content.footer || {};
    const footerDesc = document.querySelector('.footer-brand > p');
    if (footerDesc && footer.description) footerDesc.textContent = footer.description;
    const footerLoc = document.querySelector('.footer-loc');
    if (footerLoc && footer.location) footerLoc.textContent = footer.location;
    const statement = document.querySelector('.footer-statement p');
    if (statement && (footer.statementLead || footer.statementAccent)) {
      statement.textContent = `${footer.statementLead || ''} `;
      statement.append(el('span', { class: 'lime', text: footer.statementAccent || '' }));
    }
    const statementNote = document.querySelector('.footer-statement > span');
    if (statementNote && footer.statementNote) statementNote.textContent = footer.statementNote;
    const footerBottom = document.querySelectorAll('.footer-bottom > span');
    if (footerBottom[0] && footer.copyright) footerBottom[0].textContent = footer.copyright;
    if (footerBottom[1] && footer.builtNote) footerBottom[1].textContent = footer.builtNote;
  }

  function applySeo(seo) {
    if (!seo) return;
    if (seo.title) document.title = seo.title;
    let desc = document.querySelector('meta[name="description"]');
    if (!desc) {
      desc = el('meta', { name: 'description' });
      document.head.append(desc);
    }
    if (seo.description) desc.setAttribute('content', seo.description);
    if (seo.noindex) {
      let robots = document.querySelector('meta[name="robots"]');
      if (!robots) {
        robots = el('meta', { name: 'robots' });
        document.head.append(robots);
      }
      robots.setAttribute('content', 'noindex, nofollow');
    }
    if (seo.shareImage) {
      let og = document.querySelector('meta[property="og:image"]');
      if (!og) {
        og = el('meta', { property: 'og:image' });
        document.head.append(og);
      }
      og.setAttribute('content', new URL(seo.shareImage, location.origin).href);
    }
  }

  function renderNav(nav) {
    if (!nav) return;
    const isExcludedTopLink = (link) => {
      const label = String(link && link.label || '').trim().toLowerCase();
      const href = String(link && link.href || '').trim().toLowerCase();
      return label === 'client reviews' || href.includes('reviews');
    };
    const primaryLinks = (Array.isArray(nav.primary) ? nav.primary : []).filter((link) => {
      if (isExcludedTopLink(link)) return false;
      const label = String(link && link.label || '').trim().toLowerCase();
      const href = String(link && link.href || '').trim().toLowerCase();
      if (label === 'contact' || href.includes('contact')) return false;
      return true;
    });
    const primary = document.querySelector('.site-nav');
    if (primary) {
      primary.textContent = '';
      primaryLinks.forEach((link) => primary.append(el('a', { href: link.href, text: link.label })));
    }
    const mobile = document.querySelector('.mobile-menu nav');
    if (mobile) {
      mobile.textContent = '';
      const mobileLinks = primaryLinks.slice();
      mobileLinks.push({ label: 'Contact', href: '#contact' });
      mobileLinks.forEach((link, index) => {
        mobile.append(
          el('a', { class: 'menu-link', href: link.href }, document.createTextNode(link.label + ' '), el('span', { text: String(index + 1).padStart(2, '0') }))
        );
      });
    }
    const footerColumns = document.querySelector('.footer-top');
    if (footerColumns && Array.isArray(nav.footer)) {
      footerColumns.querySelectorAll('.footer-col').forEach((col) => col.remove());
      nav.footer.forEach((column) => {
        const list = el('ul');
        (column.links || []).filter((link) => !isExcludedTopLink(link)).forEach((link) => {
          const external = /^https?:/i.test(link.href);
          list.append(
            el('li', {},
              el('a', {
                href: link.href,
                ...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})
              }, link.label, external ? el('span', { 'aria-hidden': 'true', text: ' ↗' }) : null)
            )
          );
        });
        footerColumns.append(el('div', { class: 'footer-col' }, el('h3', { text: column.title }), list));
      });
    }
  }

  function findHoverGalleryImage(project) {
    const coverUrl = String((project && project.cover) || '').trim();
    const gallery = Array.isArray(project && project.gallery) ? project.gallery : [];
    const candidates = gallery
      .map((entry) => {
        if (!entry) return null;
        const url = typeof entry === 'string' ? entry : String(entry.url || '').trim();
        const kind = typeof entry === 'object' ? String(entry.kind || '').toLowerCase() : '';
        const alt = typeof entry === 'object' ? String(entry.alt || '').trim() : '';
        const isVideo = kind === 'video' || /\.(mp4|webm|mov|ogg|m4v)($|\?)/i.test(url);
        return url && !isVideo ? { url, alt } : null;
      })
      .filter(Boolean);
    return candidates.find((item) => item.url !== coverUrl) || null;
  }

  function projectCard(project) {
    const isClean = location.protocol.startsWith('http') && !location.pathname.endsWith('.html');
    const href = isClean ? `/project/${encodeURIComponent(project.slug)}` : `project.html?slug=${encodeURIComponent(project.slug)}`;
    const primaryMedia = mediaElement(project.cover, project.coverAlt || project.title, project.coverPlayback, project.coverKind);
    const hoverItem = findHoverGalleryImage(project);
    let hoverMedia = null;
    if (hoverItem && hoverItem.url) {
      hoverMedia = el('img', {
        class: 'project-hover-media',
        src: hoverItem.url,
        alt: '',
        'aria-hidden': 'true',
        loading: 'lazy',
        decoding: 'async'
      });
      hoverMedia.addEventListener('error', () => {
        hoverMedia.remove();
        card.classList.remove('has-hover-swap');
      }, { once: true });
    }
    const card = el('a', {
      class: `project${hoverMedia ? ' has-hover-swap' : ''}`,
      href: href,
      'data-project-slug': project.slug,
      'aria-label': 'Open ' + project.title + ' project',
      'data-reveal': ''
    }, el('div', { class: 'project-shell' }, el('div', { class: 'project-media' },
      primaryMedia,
      hoverMedia
    )));
    return card;
  }

  function renderProjects(projects) {
    if (!Array.isArray(projects)) return;
    const section = document.getElementById('work');
    if (!section) return;
    const grid = section.querySelector('.work-grid');
    const total = projects.length;
    if (grid) {
      grid.textContent = '';
      projects.forEach((project, index) => grid.append(projectCard(project, index, total)));
    }
    const note = section.querySelector('.work-note');
    if (note) note.hidden = projects.length === 0;
    dispatchUpdate(section);
    if (grid && section.getBoundingClientRect().top < (window.innerHeight || 800)) {
      grid.querySelectorAll('[data-reveal]').forEach((card) => card.classList.add('is-in'));
    }
  }

  function serviceCard(service, index) {
    const icon = SERVICE_ICONS[index % SERVICE_ICONS.length];
    const isClean = location.protocol.startsWith('http') && !location.pathname.endsWith('.html');
    const href = isClean ? `/services/${encodeURIComponent(service.slug)}` : `service.html?slug=${encodeURIComponent(service.slug)}`;
    const foot = el(
      'div',
      { class: 'service-foot' },
      el('span', { text: (service.included || []).slice(0, 3).join(' · ') }),
      el('a', { class: 'service-more', href }, 'Details', el('span', { 'aria-hidden': 'true', text: '↗' }))
    );
    return el(
      'article',
      { class: 'service-card', 'data-reveal': '', 'data-service-slug': service.slug },
      el('div', { class: 'service-top' },
        el('span', { class: 'service-icon', 'aria-hidden': 'true', html: icon }),
        el('span', { class: 'service-num mono', text: String(index + 1).padStart(2, '0') })
      ),
      el('h3', {}, el('a', { href }, service.name)),
      el('p', { text: service.summary }),
      foot
    );
  }

  function renderServices(services) {
    if (!Array.isArray(services)) return;
    const grid = document.querySelector('.services-grid');
    if (!grid) return;
    grid.textContent = '';
    services.forEach((service, index) => grid.append(serviceCard(service, index)));
    dispatchUpdate(grid.closest('section') || grid);
  }

  function toolCard(tool) {
    let cleanIcon = tool.icon && tool.icon.startsWith('/') ? tool.icon.slice(1) : tool.icon;
    if (cleanIcon && cleanIcon.startsWith('assets/tools/')) {
      cleanIcon = cleanIcon.split('?')[0] + '?v=20261201s';
    }
    let iconEl;
    if (cleanIcon) {
      iconEl = el('img', {
        class: 'tool-icon',
        src: cleanIcon,
        alt: tool.name || '',
        width: '38',
        height: '38',
        loading: 'lazy'
      });
    } else {
      const glyph = (tool.name || '').slice(0, 3).trim() || 'TL';
      iconEl = el('span', { class: 'tool-glyph', 'aria-hidden': 'true', text: glyph });
    }
    const info = el('span', {},
      el('span', { class: 'tool-name', text: tool.name || '' }),
      el('span', { class: 'tool-cat', text: (tool.category || 'TOOL').toUpperCase() })
    );
    return el('div', { class: 'tool', 'data-reveal': '' }, iconEl, info);
  }

  function isCodeTool(tool) {
    if (!tool) return false;
    if (String(tool.group || '').toLowerCase() === 'code') return true;
    const cat = String(tool.category || '').toUpperCase();
    const name = String(tool.name || '').toLowerCase();
    return /^(CODE|MARKUP|STYLING|FRONTEND|BACKEND|VERSION|DEV|WEB|ENGINEERING)$/i.test(cat) ||
      ['html', 'css', 'javascript', 'react', 'node', 'git', 'typescript', 'next', 'tailwind'].some((kw) => name.includes(kw));
  }

  function renderTools(tools) {
    if (!Array.isArray(tools) || !tools.length) return;
    const designGrid = document.querySelector('.tools-grid--design');
    const codeGrid = document.querySelector('.tools-grid--code');
    if (designGrid && codeGrid) {
      const designTools = tools.filter((t) => !isCodeTool(t));
      const codeTools = tools.filter((t) => isCodeTool(t));
      if (designTools.length) {
        designGrid.textContent = '';
        designTools.forEach((tool) => designGrid.append(toolCard(tool)));
      }
      if (codeTools.length) {
        codeGrid.textContent = '';
        codeTools.forEach((tool) => codeGrid.append(toolCard(tool)));
      }
      dispatchUpdate(document.getElementById('toolkit') || designGrid);
      return;
    }
    const grid = document.querySelector('.tools-grid');
    if (!grid) return;
    grid.textContent = '';
    tools.forEach((tool) => grid.append(toolCard(tool)));
    dispatchUpdate(grid.closest('section') || grid);
  }

  function dispatchUpdate(root) {
    window.dispatchEvent(new CustomEvent('km:cms-updated', { detail: { root } }));
  }

  async function init() {
    let data = null;
    const workGrid = document.querySelector('#work .work-grid');
    if (location.protocol !== 'file:') {
      if (workGrid) {
        workGrid.style.transition = 'opacity .25s ease';
        workGrid.style.opacity = '0';
      }
      try {
        const response = await fetch('/api/site', { cache: 'no-store', headers: { Accept: 'application/json' } });
        if (response.ok) data = await response.json();
      } catch (err) {}
    }
    if (!data) data = window.PORTFOLIO_DATA;
    if (workGrid) workGrid.style.opacity = '1';
    if (!data) return;

    applyContent(data.content);
    applySeo(data.seo);

    const isHome = location.pathname === '/' || location.pathname.endsWith('/index.html') || location.pathname === '';
    const isFile = location.protocol === 'file:';
    const homePrefix = isHome ? '' : (isFile ? 'index.html' : '/');
    const contactTarget = `${homePrefix}#contact`;
    const workTarget = `${homePrefix}#work`;
    const aboutTarget = `${homePrefix}#about`;

    const destination = (href) => ({
      '/services': isFile ? 'services.html' : '/services',
      '#services': isFile ? 'services.html' : '/services',
      '/#services': isFile ? 'services.html' : '/services',
      '/contact': contactTarget,
      'contact.html': contactTarget,
      '#contact': contactTarget,
      '/#contact': contactTarget,
      '/reviews': isFile ? 'reviews.html' : '/reviews',
      '#work': workTarget,
      '/#work': workTarget,
      '#about': aboutTarget,
      '/#about': aboutTarget,
      '/': isFile ? 'index.html' : '/'
    }[href] || href);

    if (data.nav) {
      (data.nav.primary || []).forEach((link) => (link.href = destination(link.href)));
      (data.nav.footer || []).forEach((column) => (column.links || []).forEach((link) => (link.href = destination(link.href))));
    }
    renderNav(data.nav);
    document.querySelectorAll('a[href]').forEach((link) => {
      const target = link.getAttribute('href');
      if (destination(target) !== target) link.setAttribute('href', destination(target));
    });

    const serviceSelect = document.getElementById('service');
    if (serviceSelect) {
      serviceSelect.replaceChildren(el('option', { value: '', disabled: 'disabled', selected: 'selected', text: 'Select a service' }));
      (data.services || []).forEach((service) => serviceSelect.append(el('option', { text: service.name })));
      serviceSelect.append(el('option', { text: 'Something else' }));
    }
    renderProjects(data.projects);
    renderServices(data.services);
    renderTools(data.tools);
    document.documentElement.dataset.cms = 'ready';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
