/* ==========================================================================
   Case study page — fetches published project, renders detail + approved
   reviews, and submits new reviews to the server (pending moderation).
   ========================================================================== */
(() => {
  'use strict';

  const root = document.getElementById('caseStudy');
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const FALLBACK_IMAGE =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B171B"/><stop offset="1" stop-color="#162A2C"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><g fill="none" stroke="#C9FF20" stroke-opacity=".35"><rect x="60" y="60" width="1080" height="680"/><path d="M60 200h1080M60 600h1080"/></g><text x="600" y="420" text-anchor="middle" font-family="Manrope, Arial" font-size="64" font-weight="800" fill="#F4F7F3" opacity=".85">KM</text></svg>`
    );

  const STAR =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9L12 2.6Z"/></svg>';

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    });
    children.filter(Boolean).forEach((child) => {
      node.append(child.nodeType ? child : document.createTextNode(String(child)));
    });
    return node;
  }

  function img(src, alt, className) {
    const image = el('img', { src: src || FALLBACK_IMAGE, alt: alt || '', class: className || '', loading: 'lazy', decoding: 'async' });
    image.addEventListener('error', () => {
      image.src = FALLBACK_IMAGE;
    }, { once: true });
    return image;
  }

  function stars(rating, label) {
    const wrap = el('span', { class: 'stars', role: 'img', 'aria-label': `${rating} out of 5 stars` });
    for (let i = 1; i <= 5; i += 1) {
      const star = el('span');
      star.innerHTML = STAR;
      star.firstChild.classList.toggle('star-empty', i > rating);
      if (label) star.setAttribute('aria-hidden', 'true');
      wrap.append(star);
    }
    return wrap;
  }

  function setMeta(project) {
    document.title = project.seoTitle || `${project.title} — Kuldeep Malviya`;
    let desc = document.querySelector('meta[name="description"]');
    if (!desc) {
      desc = el('meta', { name: 'description' });
      document.head.append(desc);
    }
    desc.setAttribute('content', project.seoDescription || project.shortDescription || '');
    const canonical = el('link', { rel: 'canonical', href: location.origin + location.pathname });
    document.head.append(canonical);
  }

  function section(title, ...content) {
    return el('div', { class: 'case-block' }, el('h2', { text: title }), ...content);
  }

  function renderReviews(container, data) {
    const reviews = data.reviews || [];
    const rating = data.rating || { average: 0, count: 0 };
    const project = data.project;

    const summary = el(
      'div',
      {},
      el('h2', { text: 'Client feedback' }),
      el(
        'div',
        { class: 'rating-summary' },
        rating.count
          ? el(
              'div',
              {},
              el('div', { class: 'rating-score', text: String(rating.average) }),
              el('div', { class: 'mono', text: `${rating.count} approved review${rating.count === 1 ? '' : 's'}` })
            )
          : null,
        rating.count ? stars(Math.round(rating.average)) : null
      ),
      reviews.length
        ? el(
            'div',
            { class: 'review-list' },
            ...reviews.map((review) =>
              el(
                'article',
                { class: 'review-card' },
                el(
                  'header',
                  {},
                  el('span', { class: 'review-name', text: review.displayName }),
                  stars(review.rating)
                ),
                el('p', { class: 'review-text', text: review.text }),
                el('span', { class: 'review-project', text: `${review.projectTitle} · ${new Date(review.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short' })}` })
              )
            )
          )
        : el('p', { class: 'reviews-empty', text: 'No approved client feedback yet. If you worked on this project, you can share feedback below — reviews are published after moderation.' })
    );

    const form = buildReviewForm(project);
    container.append(el('section', { class: 'reviews', id: 'feedback' }, summary, form));
  }

  function renderImageComments(container, data) {
    const project = data.project;
    const comments = data.comments || [];
    const cards = comments.length ? el('div', { class: 'review-list' }, ...comments.map((comment) => {
      const card = el('article', { class: 'review-card image-comment-card' });
      card.append(img(comment.mediaUrl, '', 'image-comment-preview'),
        el('header', {}, el('span', { class: 'review-name', text: comment.displayName }), el('span', { class: 'review-date', text: project.title })),
        el('p', { class: 'review-text', text: comment.text }));
      if (comment.reply) card.append(el('p', { class: 'image-comment-reply' }, el('strong', { text: 'Kuldeep replied: ' }), comment.reply));
      return card;
    })) : el('p', { class: 'reviews-empty', text: 'No approved image comments for this project yet.' });
    container.append(
      el('section', { class: 'case-comments-section', id: 'artwork-comments' },
        el('h2', { text: 'Comments on the artwork' }),
        cards,
        el('div', { class: 'case-comments-actions' },
          el('a', { class: 'btn btn-primary', href: `/reviews?project=${encodeURIComponent(project.slug)}#imageCommentsTitle` }, 'Comment on a project image', el('span', { class: 'arr', 'aria-hidden': 'true', text: '↗' }))
        )
      )
    );
  }

  function buildReviewForm(project) {
    const status = el('div', { class: 'form-status', role: 'status', 'aria-live': 'polite', hidden: 'hidden' });
    const ratingFieldset = el('fieldset', { class: 'rating-input' }, el('legend', { text: 'Your rating' }));
    for (let i = 1; i <= 5; i += 1) {
      const input = el('input', { type: 'radio', name: 'rating', value: String(i), id: `rating-${i}`, required: 'required', 'aria-label': `${i} star${i === 1 ? '' : 's'}` });
      const label = el('label', { for: `rating-${i}`, title: `${i} star${i === 1 ? '' : 's'}` });
      const svg = el('span');
      svg.innerHTML = STAR;
      label.append(input, svg);
      input.addEventListener('change', () => {
        ratingFieldset.querySelectorAll('label').forEach((l, index) => l.classList.toggle('is-on', index < i));
      });
      ratingFieldset.append(label);
    }

    const nameInput = el('input', {
      type: 'text',
      id: 'reviewName',
      name: 'displayName',
      maxlength: '40',
      required: 'required',
      autocomplete: 'nickname',
      placeholder: 'Public display name (no email or phone)'
    });
    const textInput = el('textarea', {
      id: 'reviewText',
      name: 'text',
      rows: '4',
      maxlength: '1200',
      minlength: '10',
      required: 'required',
      placeholder: 'What was it like working on this project?'
    });
    const consent = el('input', { type: 'checkbox', id: 'reviewConsent', required: 'required' });
    const honeypot = el('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', class: 'hp-field', 'aria-hidden': 'true' });
    const submit = el('button', { class: 'btn btn-primary', type: 'submit' }, 'Submit feedback', el('span', { class: 'arr', 'aria-hidden': 'true', text: '↗' }));

    const form = el(
      'form',
      { class: 'review-form', novalidate: 'novalidate', 'aria-labelledby': 'reviewFormTitle' },
      el('h2', { id: 'reviewFormTitle', text: 'Share your feedback' }),
      el('p', { text: 'Your review is private until it is approved. Only the display name you choose, your rating and your review are shown publicly.' }),
      ratingFieldset,
      el('div', { class: 'field' }, el('label', { for: 'reviewName', text: 'Display name' }), nameInput),
      el('div', { class: 'field' }, el('label', { for: 'reviewText', text: 'Your review' }), textInput),
      el('label', { class: 'review-consent' }, consent, el('span', { text: 'I agree that this review and my display name may be published on this website after moderation.' })),
      el('p', { class: 'mono', text: `Project: ${project.title}` }),
      honeypot,
      submit,
      status
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      status.hidden = true;
      status.removeAttribute('data-state');
      const rating = form.querySelector('input[name="rating"]:checked');
      const name = nameInput.value.trim();
      const text = textInput.value.trim();

      if (!rating || name.length < 2 || text.length < 10 || !consent.checked) {
        status.hidden = false;
        status.dataset.state = 'error';
        status.textContent = !rating
          ? 'Please choose a star rating.'
          : name.length < 2
            ? 'Please enter a display name of at least 2 characters.'
            : text.length < 10
              ? 'Please write at least 10 characters.'
              : 'Please confirm that your review may be displayed publicly.';
        return;
      }

      submit.disabled = true;
      submit.textContent = 'Sending…';
      try {
        if (location.protocol.startsWith('http')) {
          const res = await fetch('/api/reviews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              projectSlug: project.slug,
              displayName: name,
              rating: Number(rating.value),
              text,
              consent: true,
              website: honeypot.value
            })
          });
          const resData = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(resData.error || 'Your review could not be submitted.');
        } else {
          let stored = [];
          try {
            stored = JSON.parse(localStorage.getItem('km_reviews_' + project.slug) || '[]');
          } catch (e) {}
          stored.unshift({
            displayName: name,
            rating: Number(rating.value),
            text,
            projectSlug: project.slug,
            projectTitle: project.title,
            createdAt: new Date().toISOString()
          });
          localStorage.setItem('km_reviews_' + project.slug, JSON.stringify(stored));
        }

        status.hidden = false;
        status.dataset.state = 'success';
        status.textContent = 'Thanks! Your review has been submitted and is awaiting moderation.';
        form.reset();
        ratingFieldset.querySelectorAll('label').forEach((l) => l.classList.remove('is-on'));
      } catch (err) {
        status.hidden = false;
        status.dataset.state = 'error';
        status.textContent = err.message || 'Your review could not be submitted. Please try again.';
      } finally {
        submit.disabled = false;
        submit.textContent = 'Submit feedback';
      }
    });

    return form;
  }

  function resolveServiceChip(service) {
    if (!service) return null;
    let slug = '';
    let name = '';
    if (typeof service === 'object' && service.slug) {
      slug = service.slug;
      name = service.name || slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    } else if (typeof service === 'string') {
      slug = service;
      const found = window.PORTFOLIO_DATA && Array.isArray(window.PORTFOLIO_DATA.services)
        ? window.PORTFOLIO_DATA.services.find((s) => s.slug === slug || s.id === slug)
        : null;
      name = found ? found.name : slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
    if (!slug) return null;
    const isClean = location.protocol.startsWith('http') && !location.pathname.endsWith('.html');
    const href = isClean ? `/services/${encodeURIComponent(slug)}` : `service.html?slug=${encodeURIComponent(slug)}`;
    return el('a', { class: 'case-chip', href }, name, el('span', { 'aria-hidden': 'true', text: ' ↗' }));
  }

  function render(data) {
    const project = data.project;
    document.body.dataset.pageLoading = 'false';
    setMeta(project);
    root.textContent = '';

    if (data.preview) {
      root.append(
        el(
          'div',
          { class: 'preview-banner' },
          el('span', { text: 'Draft preview — only visible to signed-in admins' }),
          el('a', { href: '/admin', text: 'Back to dashboard ↗' })
        )
      );
    }

    const facts = [];
    if (project.client) facts.push(el('div', {}, el('dt', { text: 'Client' }), el('dd', { text: project.client })));
    if (project.category) facts.push(el('div', {}, el('dt', { text: 'Discipline' }), el('dd', { text: project.category })));
    if (project.year) facts.push(el('div', {}, el('dt', { text: 'Year' }), el('dd', { text: project.year })));
    (project.facts || []).forEach((fact) =>
      facts.push(el('div', {}, el('dt', { text: fact.label }), el('dd', { text: fact.value })))
    );

    const hero = el(
      'section',
      { class: 'case-hero' },
      el(
        'div',
        {},
        el(
          'div',
          { class: 'case-meta mono' },
          el('span', { text: `Case study · ${project.category || 'Selected work'}` }),
          el('span', { class: 'dot', 'aria-hidden': 'true' }),
          el('span', { text: project.year || '' })
        ),
        el('h1', {}, project.title, project.subtitle ? el('span', { class: 'case-sub', text: project.subtitle }) : null),
        project.shortDescription ? el('p', { class: 'case-lede', text: project.shortDescription }) : null
      ),
      facts.length ? el('aside', { class: 'case-hero-side' }, el('dl', { class: 'case-facts' }, ...facts)) : el('div')
    );

    const showcase = el('div', { class: 'case-hero-showcase' }, window.KMArtwork.carousel(project));

    const side = el('div', { class: 'case-side' });
    if (project.services && project.services.length) {
      const chips = project.services.map(resolveServiceChip).filter(Boolean);
      if (chips.length) {
        side.append(
          section(
            'Relevant services',
            el('div', { class: 'case-services' }, ...chips)
          )
        );
      }
    }
    if (project.deliverables && project.deliverables.length) {
      side.append(
        section('Deliverables', el('ul', { class: 'case-list' }, ...project.deliverables.map((item) => el('li', { text: item }))))
      );
    }
    if (project.tags && project.tags.length) {
      side.append(section('Tags', el('div', { class: 'case-services' }, ...project.tags.map((tag) => el('span', { class: 'case-chip', text: tag })))));
    }

    const copy = el('div', { class: 'case-copy' });
    if (project.challenge) copy.append(el('h2', { text: 'The challenge' }), el('p', { text: project.challenge }));
    if (project.approach) copy.append(el('h2', { text: 'Approach & process' }), el('p', { text: project.approach }));
    if (project.outcome) {
      copy.append(el('div', { class: 'case-outcome' }, el('h2', { text: 'Outcome' }), el('p', { text: project.outcome })));
    }

    const storySection = el('div', { class: 'case-body case-story-layout' },
      side,
      copy
    );

    // Complete visual gallery for projects with multiple artworks
    const isVidUrl = (url) => /\.(mp4|webm|mov|ogg|m4v)($|\?)/i.test(String(url || ''));
    const rawArtList = [
      project.cover ? { url: project.cover, alt: project.coverAlt || project.title, kind: project.coverKind || (isVidUrl(project.cover) ? 'video' : 'image'), playback: project.coverPlayback || null } : null,
      ...((project.gallery || []).map((item) => {
        if (typeof item === 'string') return { url: item, alt: '', kind: isVidUrl(item) ? 'video' : 'image', playback: null };
        if (!item || !item.url) return null;
        return { url: item.url, alt: item.alt || '', kind: item.kind || (isVidUrl(item.url) ? 'video' : 'image'), playback: item.playback || null };
      }))
    ].filter((item) => item && item.url);
    const allArtworks = rawArtList.filter((item, index, self) => self.findIndex((other) => other.url === item.url) === index);

    let gallerySection = null;
    if (allArtworks.length > 1) {
      const galleryGrid = el('div', { class: 'case-artworks-grid' });
      allArtworks.forEach((art, idx) => {
        const isVid = art.kind === 'video' || isVidUrl(art.url);
        let mediaNode;
        if (isVid) {
          const pb = art.playback || {};
          mediaNode = el('video', {
            src: art.url,
            controls: pb.controls !== false ? 'controls' : null,
            loop: pb.loop === true ? 'loop' : null,
            muted: pb.muted !== false ? 'muted' : null,
            autoplay: pb.autoplay === true && pb.muted !== false ? 'autoplay' : null,
            playsinline: 'playsinline',
            preload: pb.preload || 'metadata',
            poster: pb.poster || null,
            'aria-label': art.alt || `${project.title} — video ${idx + 1}`
          });
          mediaNode.loop = pb.loop === true;
          mediaNode.muted = pb.muted !== false;
          mediaNode.controls = pb.controls !== false;
          mediaNode.playsInline = pb.playsInline !== false;
          if (pb.autoplay === true && mediaNode.muted) {
            mediaNode.autoplay = true;
            mediaNode.addEventListener('canplay', () => { mediaNode.play().catch(() => {}); }, { once: true });
          }
          if (pb.playbackRate) {
            mediaNode.addEventListener('loadedmetadata', () => { mediaNode.playbackRate = Number(pb.playbackRate) || 1; }, { once: true });
          }
          mediaNode.addEventListener('error', () => {
            mediaNode.replaceWith(el('div', { class: 'art-video-fallback' }, el('strong', { text: 'Video unavailable' }), el('span', { text: 'This video file could not be loaded.' })));
          }, { once: true });
        } else {
          mediaNode = el('img', {
            src: art.url,
            alt: art.alt || `${project.title} — artwork ${idx + 1}`,
            loading: 'lazy',
            decoding: 'async'
          });
        }
        const artCard = el('figure', { class: 'case-art-card' },
          el('div', { class: 'case-art-media' }, mediaNode),
          el('figcaption', { class: 'case-art-caption mono' },
            el('span', { text: `FIG. ${String(idx + 1).padStart(2, '0')}` }),
            el('span', { text: `${project.title}` })
          )
        );
        galleryGrid.append(artCard);
      });

      gallerySection = el('section', { class: 'case-gallery-block' },
        el('header', { class: 'case-gallery-head' },
          el('p', { class: 'section-label mono', text: `FULL VISUAL SHOWCASE · ${allArtworks.length} ARTWORKS` }),
          el('h2', { text: 'Complete deliverables & key visuals' })
        ),
        galleryGrid
      );
    }

    // All projects & more projects shelf (prefer live non-archived API list)
    const allProjects = Array.isArray(data.allProjects)
      ? data.allProjects
      : ((location.protocol === 'file:' && window.PORTFOLIO_DATA && Array.isArray(window.PORTFOLIO_DATA.projects))
        ? window.PORTFOLIO_DATA.projects
        : []);

    const isClean = location.protocol.startsWith('http') && !location.pathname.endsWith('.html');
    const projectUrl = (slug) => isClean ? `/project/${encodeURIComponent(slug)}` : `project.html?slug=${encodeURIComponent(slug)}`;

    // Prev / Next project navigation
    let navBlock = null;
    const currentIndex = allProjects.findIndex((p) => p.slug === project.slug);
    if (currentIndex !== -1 && allProjects.length > 1) {
      const prevProject = allProjects.length > 2 || currentIndex === allProjects.length - 1
        ? allProjects[(currentIndex - 1 + allProjects.length) % allProjects.length]
        : null;
      const nextProject = allProjects.length > 2 || currentIndex === 0
        ? allProjects[(currentIndex + 1) % allProjects.length]
        : null;
      const navButtons = [];
      if (prevProject) {
        navButtons.push(
          el('a', { class: 'case-nav-btn case-nav-prev', href: projectUrl(prevProject.slug) },
            el('span', { class: 'case-nav-label mono', text: '← Previous project' }),
            el('strong', { class: 'case-nav-title', text: prevProject.title })
          )
        );
      }
      if (nextProject && (!prevProject || nextProject.slug !== prevProject.slug)) {
        navButtons.push(
          el('a', { class: 'case-nav-btn case-nav-next', href: projectUrl(nextProject.slug) },
            el('span', { class: 'case-nav-label mono', text: 'Next project →' }),
            el('strong', { class: 'case-nav-title', text: nextProject.title })
          )
        );
      }
      if (navButtons.length) {
        navBlock = el('nav', { class: 'case-prev-next-nav', 'aria-label': 'Project navigation' }, ...navButtons);
      }
    }

    // More selected work grid (all other projects)
    let moreSection = null;
    const otherProjects = allProjects.filter((p) => p.slug !== project.slug);
    if (otherProjects.length > 0) {
      const moreGrid = el('div', { class: 'case-more-grid' });
      otherProjects.forEach((other) => {
        const card = el('a', {
          class: 'case-more-card',
          href: projectUrl(other.slug),
          'aria-label': `View ${other.title}`
        },
          el('div', { class: 'case-more-media' },
            (other.coverKind === 'video' || isVidUrl(other.cover))
              ? (() => {
                  const pb = other.coverPlayback || {};
                  const vid = el('video', {
                    src: other.cover,
                    muted: 'muted',
                    loop: pb.loop !== false ? 'loop' : null,
                    autoplay: pb.autoplay !== false ? 'autoplay' : null,
                    playsinline: 'playsinline',
                    preload: 'metadata',
                    'aria-label': other.title
                  });
                  vid.muted = true;
                  vid.loop = pb.loop !== false;
                  vid.playsInline = true;
                  if (pb.autoplay !== false) {
                    vid.autoplay = true;
                    vid.addEventListener('canplay', () => { vid.play().catch(() => {}); }, { once: true });
                  }
                  return vid;
                })()
              : el('img', {
                  src: other.cover,
                  alt: other.title,
                  loading: 'lazy',
                  decoding: 'async'
                })
          ),
          el('div', { class: 'case-more-info' },
            el('span', { class: 'case-more-cat mono', text: other.category || 'Selected work' }),
            el('h3', { class: 'case-more-title', text: other.title }),
            el('span', { class: 'case-more-link', text: 'View case study ↗' })
          )
        );
        moreGrid.append(card);
      });

      moreSection = el('section', { class: 'case-more-block' },
        el('header', { class: 'case-more-head' },
          el('p', { class: 'section-label mono', text: 'EXPLORE ALL WORK · SELECTED PROJECTS' }),
          el('h2', { text: 'More selected projects' }),
          el('p', { class: 'case-more-sub', text: 'Explore more brand systems, advertising campaigns, and visual direction by Kuldeep Malviya.' })
        ),
        moreGrid
      );
    }

    const reviewHost = el('div');
    root.append(
      ...[hero, showcase, storySection, gallerySection, navBlock, moreSection, reviewHost].filter(Boolean)
    );
    renderReviews(reviewHost, data);
    renderImageComments(reviewHost, data);
  }

  function renderMissing(message) {
    root.textContent = '';
    const isClean = location.protocol.startsWith('http') && !location.pathname.endsWith('.html');
    const backHref = isClean ? '/#work' : 'index.html#work';
    root.append(
      el(
        'div',
        { class: 'state-box' },
        el('h1', { text: 'Project not found' }),
        el('p', { text: message && message !== 'Project not found.' ? message : 'This case study is unavailable or has not been published.' }),
        el('a', { class: 'btn btn-primary', href: backHref }, 'View selected work', el('span', { class: 'arr', 'aria-hidden': 'true', text: '↗' }))
      )
    );
  }

  async function init() {
    document.body.dataset.pageLoading = 'true';
    const parts = location.pathname.split('/').filter(Boolean);
    const slug = new URLSearchParams(location.search).get('slug') || (parts[0] === 'project' ? parts[1] : null);
    if (!slug) {
      renderMissing('No project was specified.');
      return;
    }

    if (location.protocol !== 'file:') {
      try {
        const preview = new URLSearchParams(location.search).get('preview') === '1' ? '?preview=1' : '';
        const response = await fetch(`/api/projects/${encodeURIComponent(slug)}${preview}`, {
          cache: 'no-store',
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          renderMissing(payload.error);
          return;
        }
        const data = await response.json();
        render(data);
        return;
      } catch (err) {
        if (!window.PORTFOLIO_DATA) {
          renderMissing('The case study could not be loaded. Please try again.');
          return;
        }
      }
    }

    // Static standalone / offline fallback resolution
    if (window.PORTFOLIO_DATA && Array.isArray(window.PORTFOLIO_DATA.projects)) {
      const project = window.PORTFOLIO_DATA.projects.find((p) => p.slug === slug);
      if (project) {
        let storedReviews = [];
        try {
          storedReviews = JSON.parse(localStorage.getItem('km_reviews_' + slug) || '[]');
        } catch (e) {}
        const staticReviews = (window.PORTFOLIO_DATA.reviews || []).filter((r) => r.projectSlug === slug && r.status === 'approved');
        const allReviews = [...staticReviews, ...storedReviews];
        const comments = (window.PORTFOLIO_DATA.comments || []).filter((c) => c.projectSlug === slug && c.status === 'approved');
        const count = allReviews.length;
        const avg = count ? (allReviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / count).toFixed(1) : 0;
        render({ project, reviews: allReviews, comments, rating: { average: Number(avg), count } });
        return;
      }
    }
    renderMissing('The case study could not be loaded. Please try again.');
  }

  // Seamless back navigation to preserve exact scroll position on the portfolio
  document.querySelectorAll('.page-back, a[href="/#work"], a[href="index.html#work"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (window.history.length > 1 && document.referrer && document.referrer.includes(window.location.host)) {
        e.preventDefault();
        window.history.back();
      }
    });
  });

  init();
})();
