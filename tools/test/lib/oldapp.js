/*
 * An older app.js over today's page, for a control (development only, not shipped).
 *
 * A control shows a check failing on the app as it was before a fix: app.js of an older commit is
 * served in place of the tree's, and everything else stays as it is. That app.js was written for
 * its own page, and takes elements of it without asking whether they are there ($('opt-chime')
 * .addEventListener, ...). Where today's page has lost one, the script would throw half way, and
 * the control would fail because the app never started: for a wrong reason, which nobody sees.
 *
 * So the old script is served with a few lines in front. They run in the page just before it, and
 * for every id that commit's index.html has and this page has not, they add an empty element of
 * the same tag (and type) with that id, all in one box that is hidden and that nothing else names.
 * Each stands in an element of its own there, because an old script may show or hide what its
 * element stands in (9426982 shows the parent of #grains): the box itself stays hidden.
 * A page that has them all gets nothing. The old index.html is not served: only the script is old.
 *
 *   var OLDAPP = require('./lib/oldapp.js');
 *   routes: [OLDAPP.serveOld(env, '9426982')]              a route for env.open's `routes`
 *   OLDAPP.serveOld(env, rev, function (src) { ... })      the same, the old text changed first
 *                                                          (it returns the text to serve)
 *   OLDAPP.elements(html)                                  [[id, tag, type], ...] of a page's text
 *   OLDAPP.source(rev, change, bare)                       the text served; bare: without the lines
 *                                                          in front (app-patterns' control, OLD APP)
 *   OLDAPP.BOX                                             the box's selector, for a check of it
 *
 * app-patterns holds this (OLD APP): on a page without the elements the old scripts take, each
 * starts with these lines and throws without them.
 */
'use strict';
var base = require('./base.js');
var paths = require('./paths.js');

var BOX = 'div[data-old-page]';

/** Every element with an id in a page's text (its comments and scripts left out): [id, tag, type], type '' where it has none. */
function elements(html) {
  var text = html.replace(/<!--[\s\S]*?-->/g, '').replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/g, '$1');
  var tag = /<([a-zA-Z][\w-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*\/?>/g, out = [], m, id, type;
  while ((m = tag.exec(text))) {
    id = /\sid\s*=\s*["']([^"']+)["']/.exec(m[2]);
    type = /\stype\s*=\s*["']([^"']+)["']/.exec(m[2]);
    if (id) out.push([id[1], m[1].toLowerCase(), type ? type[1] : '']);
  }
  return out;
}

/** In the page, before the old script: what it may look for and this page has lost. */
function addMissing(want) {
  var box = null, own, i, el;
  for (i = 0; i < want.length; i++) {
    if (document.getElementById(want[i][0])) continue;
    if (!box) {
      box = document.createElement('div');
      box.hidden = true;
      box.setAttribute('data-old-page', '');
      document.body.appendChild(box);
    }
    el = want[i][1] === 'svg' ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : document.createElement(want[i][1]);
    if (want[i][2]) el.setAttribute('type', want[i][2]);
    el.id = want[i][0];
    own = document.createElement('div');
    own.appendChild(el);
    box.appendChild(own);
  }
}

var kept = {};
function source(rev, change, bare) {
  if (!kept[rev]) kept[rev] = { app: base.show(rev, 'app.js'), want: elements(base.show(rev, 'index.html')) };
  var k = kept[rev], src = change ? change(k.app) : k.app;
  if (!k.want.length) throw new Error('oldapp: no element with an id in index.html at ' + rev);
  return bare ? src : '(' + addMissing + ')(' + JSON.stringify(k.want) + ');\n' + src;
}

/** A route that serves app.js as it was at `rev` in place of the tree's. */
function serveOld(env, rev, change) {
  var body = source(rev, change), origin = env.url.replace(/\/$/, ''), at = '/' + paths.script('app.js', env.root);
  return { url: function (u) { return u.origin === origin && u.pathname === at; }, handler: function (route) {
    route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: body });
  } };
}

module.exports = { BOX: BOX, elements: elements, source: source, serveOld: serveOld };
