/* "Back to the previous page" link.
   - Arriving from another page of the site in the same language: go back to it
     (history.back(), so that page keeps its scroll position).
   - Switching language (IT <-> EN): keep the link, pointing to the previous page
     in the new language.
   The previous page of each page and the IT/EN pairs of the pages visited are kept
   in sessionStorage, for this browser tab only. */
(function () {
  var a = document.querySelector('.back-link');
  if (!a) return;

  var store;
  try { store = window.sessionStorage; } catch (e) { store = null; }
  function load(k) { try { return JSON.parse(store.getItem(k)) || {}; } catch (e) { return {}; } }
  function save(k, v) { try { store.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function lang(p) { return p.indexOf('/it/') === 0 || p === '/it' ? 'it' : 'en'; }
  var here = location.pathname, myLang = lang(here);

  // IT/EN pair of this page, from its hreflang links
  var pairs = load('lt-pairs'), mine = {};
  document.querySelectorAll('link[rel="alternate"][hreflang="it"], link[rel="alternate"][hreflang="en"]').forEach(function (l) {
    try { mine[l.hreflang] = new URL(l.href).pathname; } catch (e) {}
  });
  if (mine.it && mine.en) { pairs[mine.it] = mine; pairs[mine.en] = mine; save('lt-pairs', pairs); }

  function inLang(p, lg) {
    if (lang(p) === lg) return p;
    if (p === '/' || p === '/it/') return lg === 'it' ? '/it/' : '/';
    return pairs[p] ? pairs[p][lg] : null;
  }

  var backs = load('lt-back'), target = null, useHistory = false, ref = null;
  try { ref = document.referrer ? new URL(document.referrer) : null; } catch (e) {}

  if (ref && ref.host === location.host && ref.pathname !== here) {
    if (lang(ref.pathname) === myLang) {
      // Normal click from another page in the same language
      target = ref.pathname; useHistory = true;
    } else {
      // Language switch: carry over the previous page of the page we switched from
      var prev = backs[ref.pathname];
      if (prev) target = inLang(prev, myLang);
    }
  } else if (!ref && backs[here]) {
    // Reload or return to this page in the same tab
    target = backs[here];
  }

  if (!target || target === here) return;
  backs[here] = target; save('lt-back', backs);

  a.href = target;
  a.hidden = false;
  a.addEventListener('click', function (e) {
    if (useHistory && window.history.length > 1) { e.preventDefault(); window.history.back(); }
  });
})();
