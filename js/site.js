const toggle = document.querySelector('#toggle');
const menu = document.querySelector('#menu');
toggle.hidden = false;
function openMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  toggle.textContent = open ? '×' : '☰';
  if (open) menu.querySelector('a').focus();
}
toggle.addEventListener('click', () => openMenu(toggle.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', e => {
  if (toggle.getAttribute('aria-expanded') === 'true' && !toggle.contains(e.target)) openMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
    openMenu(false);
    toggle.focus();
  }
});
document.querySelector('header').addEventListener('focusout', e => {
  if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) openMenu(false);
});

document.querySelector('.player a').addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const frame = document.createElement('iframe');
  frame.title = 'Wide Awake in Dreamland promotional video';
  frame.src = 'https://www.youtube-nocookie.com/embed/8cdzTf6oxWA?autoplay=1&rel=0';
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  const direct = document.createElement('a');
  direct.href = e.currentTarget.href;
  direct.className = 'watch-direct';
  direct.textContent = 'Watch directly on YouTube';
  e.currentTarget.parentElement.after(direct);
  e.currentTarget.replaceWith(frame);
  frame.focus();
});

// Keep ordinary links functional until the gallery libraries are ready.
function loadLibrary(file) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.onload = resolve;
    script.onerror = reject;
    script.src = 'js/' + file + '.umd.min.js';
    document.head.append(script);
  });
}
Promise.all(['photoswipe', 'photoswipe-lightbox'].map(loadLibrary)).then(() => {
  const lightbox = new PhotoSwipeLightbox({
    // The bundled PhotoSwipe stylesheet scopes the overlay and controls to .pswp.brx.
    mainClass: 'brx',
    gallery: '.photos', children: 'a', pswpModule: PhotoSwipe5,
    showHideAnimationType: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'zoom'
  });
  lightbox.init();
}).catch(() => console.warn('Using direct photo links.'));

function refreshDates() {
  const now = new Date();
  document.querySelector('#year').textContent = now.getFullYear();
  let upcoming = 0;
  document.querySelectorAll('.event').forEach(card => {
    const today = new Intl.DateTimeFormat('sv-SE', {
      timeZone: card.dataset.zone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(now);
    card.hidden = card.dataset.date < today;
    if (card.hidden) card.querySelector('script')?.remove();
    else upcoming++;
  });
  document.querySelector('.empty').hidden = upcoming > 0;
}
refreshDates();
setInterval(refreshDates, 60000);
document.addEventListener('visibilitychange', refreshDates);
