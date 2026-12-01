(() => {
  'use strict';

  if (location.protocol === 'file:') return;
  const rawPath = String(location.pathname || '/');
  if (rawPath.startsWith('/admin')) return;
  if (/googlebot|bingbot|yandex|baiduspider|duckduckbot|slurp|petalbot|semrushbot/i.test(navigator.userAgent || '')) return;

  const cleanPath = (rawPath.replace(/\/+$/, '') || '/').slice(0, 180);

  function randomId(prefix) {
    try {
      if (crypto && crypto.randomUUID) return prefix + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    } catch {}
    return prefix + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  }

  let visitorId = '';
  let isNewVisitor = false;
  try {
    visitorId = localStorage.getItem('km_vid') || '';
    if (!visitorId) {
      visitorId = randomId('v_');
      localStorage.setItem('km_vid', visitorId);
      isNewVisitor = true;
    }
  } catch {
    visitorId = randomId('v_');
  }

  let sessionId = '';
  let isNewSession = false;
  try {
    sessionId = sessionStorage.getItem('km_sid') || '';
    if (!sessionId) {
      sessionId = randomId('s_');
      sessionStorage.setItem('km_sid', sessionId);
      isNewSession = true;
    }
  } catch {
    sessionId = randomId('s_');
  }

  function detectDevice() {
    const ua = navigator.userAgent || '';
    const w = window.innerWidth || screen.width || 1280;
    if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua) || (w >= 640 && w <= 1024 && 'ontouchstart' in window && /android|ipad/i.test(ua))) {
      return 'tablet';
    }
    if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua) || w < 640) {
      return 'mobile';
    }
    return 'desktop';
  }

  function detectBrowser() {
    const ua = navigator.userAgent || '';
    if (/edg\//i.test(ua)) return 'Edge';
    if (/opr\//i.test(ua) || /opera/i.test(ua)) return 'Opera';
    if (/chrome|crios/i.test(ua)) return 'Chrome';
    if (/firefox|fxios/i.test(ua)) return 'Firefox';
    if (/safari/i.test(ua)) return 'Safari';
    return 'Other';
  }

  function detectOs() {
    const ua = navigator.userAgent || '';
    if (/iphone|ipad|ipod/i.test(ua)) return 'iOS';
    if (/android/i.test(ua)) return 'Android';
    if (/windows/i.test(ua)) return 'Windows';
    if (/mac os x|macintosh/i.test(ua)) return 'macOS';
    if (/linux/i.test(ua)) return 'Linux';
    return 'Other';
  }

  function classifySource() {
    const ref = String(document.referrer || '').trim();
    const params = new URLSearchParams(location.search || '');
    const utm = (params.get('utm_source') || '').toLowerCase();
    const sourceText = utm || ref.toLowerCase();
    if (!sourceText) return 'Direct';
    try {
      if (ref && new URL(ref).origin === location.origin && !utm) return '';
    } catch {}
    if (/google\.|gclid|youtube\./i.test(sourceText)) return 'Google';
    if (/instagram\.|l\.instagram/i.test(sourceText)) return 'Instagram';
    if (/linkedin\.|lnkd\.in/i.test(sourceText)) return 'LinkedIn';
    if (/behance\.net/i.test(sourceText)) return 'Behance';
    if (/dribbble|pinterest|twitter|x\.com|facebook|fb\.|t\.co|bing|yahoo|github/i.test(sourceText)) return 'Other';
    return ref || utm ? 'Other' : 'Direct';
  }

  const baseMeta = {
    path: cleanPath,
    vid: visitorId,
    sid: sessionId,
    device: detectDevice(),
    browser: detectBrowser(),
    os: detectOs(),
    source: classifySource(),
    newVisitor: isNewVisitor,
    newSession: isNewSession
  };

  function send(event, extra = {}, useBeacon = false) {
    const payload = JSON.stringify({
      ...baseMeta,
      event,
      ...extra
    });
    try {
      if (useBeacon && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'application/json' });
        if (navigator.sendBeacon('/api/analytics/event', blob)) return;
      }
      fetch('/api/analytics/event', {
        method: 'POST',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: payload
      }).catch(() => {});
    } catch {}
  }

  // Initial page or case study view
  const initialEvent = /^\/project\/[a-z0-9-]+$/.test(cleanPath) ? 'project_view' : 'page_view';
  send(initialEvent, { title: String(document.title || '').slice(0, 90) });

  // Track interactive clicks across nav, projects, CTAs, social links, resume, and buttons
  document.addEventListener('click', (event) => {
    const target = event.target && event.target.closest ? event.target.closest('a, button, [role="button"]') : null;
    if (!target) return;

    const href = target.getAttribute('href') || '';
    const rawLabel = (target.getAttribute('aria-label') || target.textContent || '').replace(/\s+/g, ' ').trim();
    const label = rawLabel.slice(0, 60) || (href ? href.slice(0, 60) : target.tagName.toLowerCase());

    if (href.startsWith('mailto:') || href.startsWith('tel:') || /wa\.me|whatsapp\.com/i.test(href)) {
      send('contact_intent', { label, href: href.split('?')[0].slice(0, 100) });
      return;
    }
    if (href === '#contact' || href === '/#contact' || href === 'contact.html' || href === '/contact') {
      send('cta_click', { label: label || 'Contact CTA', href: '#contact' });
      return;
    }
    if (/\.pdf($|\?)/i.test(href) || /resume|cv/i.test(label)) {
      send('button_click', { label: label || 'Resume PDF', category: 'resume' });
      return;
    }
    if (/instagram\.com|behance\.net|linkedin\.com|dribbble\.com/i.test(href)) {
      send('button_click', { label, category: 'social' });
      return;
    }
    if (target.closest('.project, .case-more-card') || /^\/?project(\/|\.html)/i.test(href)) {
      send('button_click', { label, category: 'project' });
      return;
    }
    send('button_click', { label, category: target.closest('header, nav') ? 'nav' : 'ui' });
  }, true);

  // Track video playback interactions
  document.addEventListener('play', (event) => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement)) return;
    if (video.dataset.analyticsTracked === '1') return;
    video.dataset.analyticsTracked = '1';
    send('video_play', { label: (video.getAttribute('aria-label') || cleanPath).slice(0, 60) });
  }, true);

  // Scroll depth milestones (25%, 50%, 75%, 100%)
  const reachedScrolls = new Set();
  let scrollTick = null;
  function checkScrollDepth() {
    scrollTick = null;
    const doc = document.documentElement;
    const total = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0) - window.innerHeight;
    if (total <= 60) return;
    const pct = Math.min(100, Math.round((window.scrollY / total) * 100));
    [25, 50, 75, 100].forEach((mark) => {
      if (pct >= mark && !reachedScrolls.has(mark)) {
        reachedScrolls.add(mark);
        send('scroll_milestone', { milestone: mark });
      }
    });
  }
  window.addEventListener('scroll', () => {
    if (!scrollTick) scrollTick = window.setTimeout(checkScrollDepth, 400);
  }, { passive: true });

  // Engagement time tracking (active visible seconds)
  let visibleStart = document.hidden ? 0 : Date.now();
  let accumulatedMs = 0;
  function flushEngagement(useBeacon = false) {
    if (visibleStart) {
      accumulatedMs += Math.max(0, Date.now() - visibleStart);
      visibleStart = document.hidden ? 0 : Date.now();
    }
    const seconds = Math.round(accumulatedMs / 1000);
    if (seconds >= 2) {
      accumulatedMs = 0;
      send('engagement_ping', { durationSec: Math.min(seconds, 1800) }, useBeacon);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      flushEngagement(true);
    } else {
      visibleStart = Date.now();
    }
  });
  window.addEventListener('pagehide', () => flushEngagement(true));

  // Contact form intent fallback
  document.getElementById('contactForm')?.addEventListener('submit', () => {
    const valid = [
      (document.getElementById('name')?.value.trim().length || 0) >= 2,
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(document.getElementById('email')?.value.trim() || ''),
      document.getElementById('service')?.value,
      document.getElementById('budget')?.value,
      (document.getElementById('message')?.value.trim().length || 0) >= 3
    ].every(Boolean);
    if (valid) send('contact_intent', { label: 'Contact form submit' });
  }, true);
})();
