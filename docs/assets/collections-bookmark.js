/* Preserve original collection bookmarks after the two entrances were split. */
(() => {
  function openCollections() {
    if (location.hash !== '#collections') return;
    const collectionLink = document.querySelector('#collections a');
    if (collectionLink) location.replace(collectionLink.href);
  }
  openCollections();
  window.addEventListener('hashchange', openCollections);
})();
