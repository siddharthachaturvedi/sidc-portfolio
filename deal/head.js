'use strict';

/*
 * Runs in the head, before the page paints. It marks the page as scripted so
 * the stylesheet may hide the start state of scroll reveals. If app.js never
 * arrives (blocked, failed, slow), the mark is removed again so nothing stays
 * hidden.
 */
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  setTimeout(function () {
    if (!root.classList.contains('app-ready')) root.classList.remove('js');
  }, 3000);
})();
