if (window === window.top) {
   const guide = new URL('../services/docs', location.href);
   guide.hash = location.hash || 'reference';
   location.replace(guide.href);
}
