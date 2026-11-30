/* Shared artwork viewer. Images retain their natural aspect ratio. */
(() => {
  'use strict';
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const FALLBACK_IMAGE = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#101c1d"/><path d="M60 60h1080v680H60z" fill="none" stroke="#C9FF20" stroke-opacity=".32"/><text x="600" y="430" text-anchor="middle" font-family="Arial,sans-serif" font-size="64" font-weight="700" fill="#F4F7F3">KM · MEDIA UNAVAILABLE</text></svg>'
  );
  function carousel(project) {
    const rawGallery = Array.isArray(project.gallery) ? project.gallery : [];
    const normalizedGallery = rawGallery.map((item, idx) => {
      if (typeof item === 'string') return { url: item, alt: `${project.title} — image ${idx + 2}` };
      return item;
    });
    const coverItem = project.cover ? { url: project.cover, alt: project.coverAlt || project.title } : null;
    const rawItems = coverItem ? [coverItem, ...normalizedGallery] : normalizedGallery;
    const items = rawItems.filter((item, index, list) => item && item.url && list.findIndex(other => other.url === item.url) === index);
    const host = make('section', 'art-carousel');
    host.setAttribute('aria-label', project.title + ' media');
    const stage = make('figure', 'art-stage');
    let currentMedia = null;
    const caption = make('span', 'art-count');
    const controls = make('div', 'art-controls');
    const previous = make('button', 'art-prev', '‹');
    const next = make('button', 'art-next', '›');
    previous.type = next.type = 'button';
    previous.setAttribute('aria-label', 'Previous image');
    next.setAttribute('aria-label', 'Next image');
    caption.setAttribute('aria-live', 'polite');
    controls.append(previous, caption, next);
    controls.hidden = items.length < 2;
    controls.setAttribute('aria-label', 'Project image navigation');
    let current = 0;
    const show = delta => {
      if (!items.length) return;
      if (currentMedia instanceof HTMLVideoElement) {
        currentMedia.pause();
        currentMedia.removeAttribute('src');
        currentMedia.load();
      }
      current = (current + delta + items.length) % items.length;
      const item = items[current];
      const src = item.url;
      const playback = item.playback || {};
      const ratio = { '16:9': '16 / 9', '4:3': '4 / 3', '1:1': '1 / 1', '9:16': '9 / 16' }[playback.aspectRatio];
      stage.style.aspectRatio = ratio || '';
      stage.dataset.mediaUnavailable = 'false';
      const isVideo = item.kind === 'video' || /\.(mp4|webm|mov|ogg|m4v)($|\?)/i.test(src || '');
      if (isVideo) {
        const video = make('video');
        video.src = src;
        video.setAttribute('aria-label', item.alt || project.title + ' — video ' + (current + 1));
        video.controls = playback.controls !== false;
        video.loop = playback.loop === true;
        video.muted = playback.muted !== false;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        video.autoplay = playback.autoplay === true && video.muted && !reducedMotion;
        video.playsInline = playback.playsInline !== false;
        video.preload = ['none', 'metadata', 'auto'].includes(playback.preload) ? playback.preload : 'metadata';
        if (playback.poster) video.poster = playback.poster;
        video.style.width = '100%';
        video.style.height = 'auto';
        video.style.maxHeight = '85vh';
        video.style.objectFit = 'contain';
        video.style.display = 'block';
        video.style.objectPosition = playback.objectPosition || 'center';
        video.dataset.deviceVisibility = playback.desktop === false && playback.mobile === false ? 'none'
          : (playback.desktop === false ? 'mobile' : (playback.mobile === false ? 'desktop' : 'all'));
        video.addEventListener('click', () => {
          if (playback.clickToPlay !== true || playback.controls !== false) return;
          if (video.paused) video.play().catch(() => {});
          else video.pause();
        });
        video.addEventListener('loadedmetadata', () => {
          const rate = Number(playback.playbackRate);
          video.playbackRate = [0.5, 0.75, 1, 1.25, 1.5, 2].includes(rate) ? rate : 1;
        }, { once: true });
        if (playback.pauseOffscreen !== false && 'IntersectionObserver' in window) {
          const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) video.pause();
            else if (video.autoplay && video.muted) video.play().catch(() => {});
          }, { threshold: 0.2 });
          observer.observe(video);
          video.addEventListener('emptied', () => observer.disconnect(), { once: true });
        }
        currentMedia = video;
      } else {
        const image = make('img');
        image.decoding = 'async';
        image.src = src;
        image.alt = item.alt || project.title + ' — image ' + (current + 1);
        image.style.width = '100%';
        image.style.height = 'auto';
        image.style.maxHeight = '85vh';
        image.style.objectFit = 'contain';
        image.style.display = 'block';
        image.style.objectPosition = playback.objectPosition || 'center';
        image.dataset.deviceVisibility = playback.desktop === false && playback.mobile === false ? 'none'
          : (playback.desktop === false ? 'mobile' : (playback.mobile === false ? 'desktop' : 'all'));
        image.addEventListener('error', () => {
          image.src = FALLBACK_IMAGE;
          image.alt = 'Image unavailable — ' + project.title;
          stage.dataset.mediaUnavailable = 'true';
        }, { once: true });
        currentMedia = image;
      }
      stage.replaceChildren(currentMedia);
      caption.textContent = `${current + 1} / ${items.length}`;
    };
    previous.addEventListener('click', () => show(-1));
    next.addEventListener('click', () => show(1));
    host.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault(); show(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    host.tabIndex = 0;
    let touchX;
    stage.addEventListener('touchstart', event => { touchX = event.changedTouches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', event => {
      const dx = event.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 60) show(dx < 0 ? 1 : -1);
    }, { passive: true });
    host.append(stage, controls);
    show(0);
    return host;
  }
  window.KMArtwork = { carousel };

  let dialog, opener;
  const cache = new Map();
  document.addEventListener('click', async event => {
    if (location.protocol === 'file:') return;
    const link = event.target.closest('#work a[data-project-slug]');
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (!dialog) {
      dialog = make('dialog', 'art-dialog');
      dialog.setAttribute('aria-labelledby', 'artTitle');
      document.body.append(dialog);
      dialog.addEventListener('keydown', event => {
        if (event.defaultPrevented || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        const controls = dialog.querySelector('.art-controls');
        if (!controls || controls.hidden) return;
        event.preventDefault();
        controls.querySelector(event.key === 'ArrowLeft' ? 'button:first-child' : 'button:last-child').click();
      });
      dialog.addEventListener('close', () => {
        dialog.querySelectorAll('video').forEach(video => video.pause());
        document.body.classList.remove('art-open');
        opener?.focus({ preventScroll: true });
      });
      dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    }
    opener = link;
    const head = make('header', 'art-dialog-head');
    const title = make('h2', '', 'Loading project…'); title.id = 'artTitle';
    const close = make('button', 'art-close', '×'); close.type = 'button'; close.setAttribute('aria-label', 'Close project');
    close.addEventListener('click', () => dialog.close());
    head.append(title, close); dialog.replaceChildren(head);
    dialog.showModal(); document.body.classList.add('art-open');
    dialog.scrollTop = 0;
    const slug = link.dataset.projectSlug;
    try {
      let project = cache.get(slug);
      if (!project) {
        const response = await fetch('/api/projects/' + encodeURIComponent(slug));
        if (!response.ok) throw new Error('Project unavailable');
        project = (await response.json()).project; cache.set(slug, project);
      }
      if (!dialog.open || opener !== link) return;
      title.textContent = project.title;
      const details = make('div', 'art-description');
      details.append(make('p', '', project.shortDescription));
      const full = make('a', 'btn btn-primary', 'View full case study ↗'); full.href = '/project/' + encodeURIComponent(slug);
      details.append(full);
      dialog.append(carousel(project), details);
    } catch {
      title.textContent = 'Preview unavailable';
      const full = make('a', 'btn btn-primary', 'Open case study ↗'); full.href = '/project/' + encodeURIComponent(slug);
      dialog.append(full);
    }
  });
})();
