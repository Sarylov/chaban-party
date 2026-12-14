const $ = (q) => document.querySelector(q),
  $$ = (q) => [...document.querySelectorAll(q)];
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

export { $, $$, esc };
