/* ==========================================================================
   KULDEEP MALVIYA — 2026 CYBER LIME & GRAPHITE PORTFOLIO ENGINE
   - 3D interactive perspective tilt on portrait & cards
   - IntersectionObserver scroll reveal system
   - Motion toggle (On/Off) with state persistence
   - Interactive project dialog modal
   - Mobile menu toggle
   - Capabilities & process step interaction
   - Contact form instant validation
   ========================================================================== */
(() => {
  'use strict';

  // 1. MOTION ENGINE (ALWAYS ACTIVE)
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const motionActive = true;
  document.documentElement.setAttribute('data-motion', 'on');
  try { localStorage.removeItem('km-motion-state'); } catch (e) {}

  // 3. 3D PERSPECTIVE TILT ON PORTRAIT & CARDS
  const canTilt = window.matchMedia('(pointer: fine)').matches;
  function attachTilt(card) {
    if (!card || card.dataset.kmTilt === '1') return;
    card.dataset.kmTilt = '1';
    card.addEventListener('mousemove', (e) => {
      if (!motionActive) return;
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const maxDeg = 10;
      const rx = -((y - cy) / cy) * maxDeg;
      const ry = ((x - cx) / cx) * maxDeg;

      card.classList.add('is-tilting');
      card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    });

    card.addEventListener('mouseleave', () => {
      card.classList.remove('is-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  }
  if (canTilt) document.querySelectorAll('[data-tilt]').forEach(attachTilt);

  // 4. SCROLL STATE — header, progress rail, subtle parallax (one rAF loop)
  const header = document.getElementById('siteHeader');
  const progressBar = document.getElementById('scrollProgressBar');
  const parallaxElements = Array.from(document.querySelectorAll('[data-parallax]'));
  let scrollQueued = false;

  function resetParallax() {
    parallaxElements.forEach((el) => {
      el.style.setProperty('--py', '0px');
      el.style.setProperty('--parallax-y', '0px');
    });
  }

  // Active section in the primary nav (styling hook: [aria-current="true"])
  function syncNavSpy(y) {
    const links = document.querySelectorAll('.site-nav a[href^="#"]');
    if (!links.length) return;
    const line = y + window.innerHeight * 0.35;
    let activeId = '';
    links.forEach((link) => {
      const section = document.getElementById(link.getAttribute('href').slice(1));
      if (!section) return;
      if (section.offsetTop <= line && section.offsetTop + section.offsetHeight > line) activeId = section.id;
    });
    links.forEach((link) => {
      if (link.getAttribute('href') === `#${activeId}`) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }

  function renderScrollState() {
    scrollQueued = false;
    const y = window.scrollY;

    if (header) header.classList.toggle('is-scrolled', y > 40);

    if (progressBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressBar.style.transform = `scaleX(${p.toFixed(4)})`;
    }

    syncNavSpy(y);

    if (!motionActive || !finePointer) return;

    const vh = window.innerHeight;
    parallaxElements.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -120 || rect.top > vh + 120) return;
      const factor = parseFloat(el.getAttribute('data-parallax')) || 0;
      const center = rect.top + rect.height / 2 - vh / 2;
      const shift = Math.max(-10, Math.min(10, -center * factor));
      el.style.setProperty('--py', `${shift.toFixed(2)}px`);
      el.style.setProperty('--parallax-y', `${shift.toFixed(2)}px`);
    });
  }

  function queueScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(renderScrollState);
  }

  window.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', queueScroll, { passive: true });
  renderScrollState();

  // 5. SCROLL REVEAL — one-way per page session (scroll up never resets content)
  const revealElements = Array.from(document.querySelectorAll('[data-reveal]'));
  let revealObserver = null;

  if ('IntersectionObserver' in window) {
    // Hide + animate only once JS is running, so content stays readable without JS
    document.documentElement.classList.add('has-reveal');

    revealElements.forEach((el) => {
      const parent = el.closest('[data-stagger]');
      if (!parent) return;
      const siblings = Array.from(parent.querySelectorAll('[data-reveal]'));
      const sibIndex = siblings.indexOf(el);
      if (sibIndex > 0) {
        el.style.setProperty('--delay', `${Math.min(sibIndex * 55, 330)}ms`);
      }
    });

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '-5% 0px -8% 0px', threshold: 0.05 });
    revealObserver = observer;

    revealElements.forEach((el) => observer.observe(el));
  } else {
    revealElements.forEach((el) => el.classList.add('is-in'));
  }

  // CMS-rendered cards join the one-way reveal + tilt system
  window.addEventListener('km:cms-updated', (event) => {
    queueScroll();
    const host = (event.detail && event.detail.root) || document;
    host.querySelectorAll('[data-reveal]').forEach((el) => {
      if (el.classList.contains('is-in')) return;
      if (revealObserver) revealObserver.observe(el);
      else el.classList.add('is-in');
    });
    if (canTilt) host.querySelectorAll('[data-tilt]').forEach(attachTilt);
  });

  document.documentElement.classList.toggle('is-page-hidden', document.hidden);
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('is-page-hidden', document.hidden);
  });

  // Restore active state, clear scroll locks and resume animations when returning from bfcache / back navigation
  window.addEventListener('pageshow', () => {
    document.body.style.overflow = '';
    document.body.classList.remove('menu-open', 'dialog-open', 'art-open');
    document.documentElement.classList.remove('is-page-hidden');
    document.querySelectorAll('#work [data-reveal]').forEach((el) => {
      el.classList.add('is-in');
    });
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      card.classList.remove('is-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });

  // Pause orbital ambience once the hero leaves the viewport
  const heroStage = document.querySelector('.hero');
  if (heroStage && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      heroStage.classList.toggle('is-offscreen', !entry.isIntersecting);
    }, { rootMargin: '80px 0px' }).observe(heroStage);
  }

  // 6. MOBILE MENU
  const menuToggle = document.getElementById('menuToggle');
  const mobileMenu = document.getElementById('mobileMenu');
  if (menuToggle && mobileMenu) {
    function toggleMenu(open) {
      const isOpen = open !== undefined ? open : mobileMenu.getAttribute('data-open') !== 'true';
      mobileMenu.setAttribute('data-open', isOpen ? 'true' : 'false');
      mobileMenu.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      menuToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      document.body.style.overflow = isOpen ? 'hidden' : '';
    }

    menuToggle.addEventListener('click', () => toggleMenu());

    mobileMenu.addEventListener('click', (e) => {
      if (e.target.closest('a.menu-link')) toggleMenu(false);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileMenu.getAttribute('data-open') === 'true') {
        toggleMenu(false);
      }
    });
  }

  // 7. CAPABILITIES ACCORDION
  const capCards = Array.from(document.querySelectorAll('.cap-card'));
  capCards.forEach((card) => {
    const toggle = () => {
      const willOpen = !card.classList.contains('is-open');
      capCards.forEach((c) => {
        c.classList.remove('is-open');
        c.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        card.classList.add('is-open');
        card.setAttribute('aria-expanded', 'true');
      }
    };

    card.addEventListener('click', toggle);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  });

  // 8. PROCESS STEPS TRACK INTERACTION
  const processSteps = document.querySelectorAll('.process-step');
  processSteps.forEach((step) => {
    step.addEventListener('click', () => {
      processSteps.forEach((s) => s.classList.remove('is-active'));
      step.classList.add('is-active');
    });
  });

  // 10. CONTACT FORM CLIENT-SIDE VALIDATION
  const form = document.getElementById('contactForm');
  const formSuccess = document.getElementById('formSuccess');
  const sendAnother = document.getElementById('sendAnother');

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let hasError = false;

      const fields = [
        { id: 'name', errId: 'nameError', check: (v) => v.trim().length >= 2 },
        { id: 'email', errId: 'emailError', check: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) },
        { id: 'service', errId: 'serviceError', check: (v) => v !== '' && v !== null },
        { id: 'budget', errId: 'budgetError', check: (v) => v !== '' && v !== null },
        { id: 'message', errId: 'messageError', check: (v) => v.trim().length >= 3 }
      ];

      fields.forEach((f) => {
        const input = document.getElementById(f.id);
        const err = document.getElementById(f.errId);
        if (!input) return;
        const isValid = f.check(input.value);
        if (!isValid) {
          hasError = true;
          input.classList.add('has-error');
          if (err) err.style.display = 'block';
        } else {
          input.classList.remove('has-error');
          if (err) err.style.display = 'none';
        }
      });

      if (!hasError) {
        const nameVal = document.getElementById('name').value.trim();
        const emailVal = document.getElementById('email').value.trim();
        const serviceVal = document.getElementById('service').value;
        const budgetVal = document.getElementById('budget').value;
        const messageVal = document.getElementById('message').value.trim();
        const submitBtn = form.querySelector('button[type="submit"]');

        const payload = {
          name: nameVal,
          email: emailVal,
          service: serviceVal,
          budget: budgetVal,
          message: messageVal
        };

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.dataset.origText = submitBtn.textContent;
          submitBtn.textContent = 'Sending message…';
        }

        let formError = form.querySelector('.contact-submit-error');
        if (formError) formError.remove();

        const showSuccess = (isDirect) => {
          const successHeading = formSuccess ? formSuccess.querySelector('h3') : null;
          if (successHeading && isDirect) {
            successHeading.innerHTML = 'Enquiry received, <span id="successName">' + (nameVal || 'friend') + '</span>.';
          } else {
            const successName = document.getElementById('successName');
            if (successName) successName.textContent = nameVal || 'friend';
          }
          const successDesc = document.querySelector('.form-success p');
          if (successDesc && isDirect) {
            successDesc.innerHTML = 'Your project enquiry has been sent directly to Kuldeep’s dashboard. You will hear back within 24–48 hours at <strong>' + emailVal + '</strong>.';
          }
          form.style.display = 'none';
          if (formSuccess) formSuccess.style.display = 'block';
          if (isDirect) {
            showSiteToast('Successfully sent! Your enquiry has been delivered.');
          }
        };

        if (location.protocol.startsWith('http')) {
          fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          })
            .then(async (res) => {
              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                const err = new Error(data.error || 'Could not send enquiry. Please try again.');
                err.isValidation = res.status >= 400 && res.status < 500;
                throw err;
              }
              showSuccess(true);
            })
            .catch((err) => {
              if (err && err.isValidation) {
                const box = document.createElement('p');
                box.className = 'field-error contact-submit-error';
                box.style.display = 'block';
                box.style.marginTop = '12px';
                box.textContent = err.message;
                form.append(box);
                return;
              }
              const recipient = document.querySelector('.contact-details a[href^="mailto:"]');
              if (recipient) {
                const body = 'Name: ' + nameVal + '\nEmail: ' + emailVal + '\nService: ' + serviceVal + '\nBudget: ' + budgetVal + '\n\n' + messageVal;
                window.location.href = recipient.getAttribute('href').split('?')[0] + '?subject=' + encodeURIComponent('Project enquiry — ' + serviceVal) + '&body=' + encodeURIComponent(body);
              }
              showSuccess(false);
            })
            .finally(() => {
              if (submitBtn) {
                submitBtn.disabled = false;
                if (submitBtn.dataset.origText) submitBtn.textContent = submitBtn.dataset.origText;
              }
            });
        } else {
          const recipient = document.querySelector('.contact-details a[href^="mailto:"]');
          if (recipient) {
            const body = 'Name: ' + nameVal + '\nEmail: ' + emailVal + '\nService: ' + serviceVal + '\nBudget: ' + budgetVal + '\n\n' + messageVal;
            window.location.href = recipient.getAttribute('href').split('?')[0] + '?subject=' + encodeURIComponent('Project enquiry — ' + serviceVal) + '&body=' + encodeURIComponent(body);
          }
          showSuccess(false);
          if (submitBtn) {
            submitBtn.disabled = false;
            if (submitBtn.dataset.origText) submitBtn.textContent = submitBtn.dataset.origText;
          }
        }
      }
    });

    if (sendAnother) {
      sendAnother.addEventListener('click', () => {
        form.reset();
        form.style.display = 'block';
        if (formSuccess) formSuccess.style.display = 'none';
      });
    }
  }

  // 11. SMOOTH ANCHOR LINK NAVIGATION (EVENT DELEGATION FOR STATIC & CMS LINKS)
  document.addEventListener('click', (e) => {
    const anchor = e.target.closest('a[href]');
    if (!anchor) return;
    const rawHref = anchor.getAttribute('href') || '';
    if (!rawHref.includes('#')) return;
    let url;
    try {
      url = new URL(rawHref, location.href);
    } catch {
      return;
    }
    if (url.origin !== location.origin || url.pathname !== location.pathname) return;
    const targetId = url.hash;
    if (!targetId || targetId === '#') return;
    if (targetId === '#top') {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.querySelector(targetId);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
    }
  });

  // 12. BOTTOM-CENTER SITE TOAST & DYNAMIC YEAR
  let siteToastTimer = null;
  function showSiteToast(message, isError = false) {
    let el = document.getElementById('siteToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'siteToast';
      el.className = 'site-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.dataset.state = isError ? 'error' : 'ok';
    el.replaceChildren();
    const icon = document.createElement('span');
    icon.className = 'site-toast-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = isError ? '!' : '✓';
    const text = document.createElement('span');
    text.textContent = message;
    el.append(icon, text);
    el.hidden = false;
    clearTimeout(siteToastTimer);
    siteToastTimer = setTimeout(() => { el.hidden = true; }, 4500);
  }
  window.showSiteToast = showSiteToast;

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // 8. EDITORIAL CURTAIN PRELOADER (00 -> 100%)
  function initPreloader() {
    const preloader = document.getElementById('kmPreloader');
    const counterEl = document.getElementById('kmPreCounter');
    const barEl = document.getElementById('kmPreBar');
    const statusEl = document.getElementById('kmPreStatus');

    const cleanupImmediately = () => {
      document.documentElement.classList.remove('is-preloading');
      if (preloader) preloader.hidden = true;
    };

    if (!preloader || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cleanupImmediately();
      return;
    }

    document.documentElement.classList.add('is-preloading');

    let seenBefore = false;
    try { seenBefore = sessionStorage.getItem('km-seen-intro') === '1'; } catch {}
    const duration = seenBefore ? 780 : 1450;
    const start = performance.now();
    let fontsReady = false;
    let finished = false;

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { fontsReady = true; }).catch(() => { fontsReady = true; });
    } else {
      fontsReady = true;
    }

    const finishPreloader = () => {
      if (finished) return;
      finished = true;
      try { sessionStorage.setItem('km-seen-intro', '1'); } catch {}
      if (counterEl) counterEl.textContent = '100';
      if (barEl) barEl.style.transform = 'scaleX(1)';
      if (statusEl) statusEl.textContent = 'ENTERING STUDIO';
      preloader.classList.add('is-complete');
      setTimeout(() => {
        document.documentElement.classList.remove('is-preloading');
        document.querySelectorAll('.hero [data-reveal]').forEach((el) => el.classList.add('is-in'));
        preloader.classList.add('is-leaving');
      }, 240);
      setTimeout(() => {
        preloader.hidden = true;
      }, 1150);
    };

    const safetyTimer = setTimeout(finishPreloader, 3000);

    const tick = (now) => {
      if (finished) return;
      const elapsed = now - start;
      const raw = Math.min(1, elapsed / duration);
      // Smooth ease-out curve while holding around 96% briefly if fonts still loading (< 400ms max)
      let eased = 1 - Math.pow(1 - raw, 3);
      if (raw >= 1 && !fontsReady && elapsed < duration + 350) {
        eased = 0.97;
      }
      const pct = Math.min(100, Math.round(eased * 100));
      if (counterEl) counterEl.textContent = String(pct).padStart(2, '0');
      if (barEl) barEl.style.transform = `scaleX(${Math.max(0.02, eased).toFixed(4)})`;
      if (statusEl) {
        statusEl.textContent = pct < 45
          ? 'INITIALIZING VISUAL SYSTEM'
          : pct < 88
            ? 'CURATING PORTFOLIO'
            : 'ENTERING STUDIO';
      }
      if (pct >= 100 && (fontsReady || elapsed >= duration + 350)) {
        clearTimeout(safetyTimer);
        finishPreloader();
        return;
      }
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);

    window.addEventListener('pageshow', (e) => {
      if (e.persisted) cleanupImmediately();
    });
  }
  initPreloader();

  console.log('Kuldeep Malviya Portfolio Engine Initialized Successfully.');
})();
