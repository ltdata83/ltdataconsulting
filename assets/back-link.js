/* Shows "back to previous page" when the visitor arrived from another page of the site
   in the same language; uses history.back() so the previous page keeps its scroll position. */
(function () {
  var a = document.querySelector('.back-link');
  if (!a || !document.referrer) return;
  try {
    var r = new URL(document.referrer);
    var lang = function (p) { return p.indexOf('/it/') === 0 ? 'it' : 'en'; };
    if (r.host !== location.host || r.pathname === location.pathname || lang(r.pathname) !== lang(location.pathname)) return;
    a.href = r.href;
    a.hidden = false;
    a.addEventListener('click', function (e) {
      if (window.history.length > 1) { e.preventDefault(); window.history.back(); }
    });
  } catch (e) {}
})();
