/*
 * Native mode objects for the tests (development only, not shipped): what a shell may set as
 * window.HourglassNative (docs/design/bridge.md, section 3), sound and damaged, and at each limit
 * of a field's length and just past it.
 *
 * The object is tested in three places, which must agree: app.js's readNative(); the last lines
 * of index.html, which run when app.js is not there; and index.html's keptSettings(), which runs
 * before any other script and puts the settings the shell kept back. app-bridge holds the first
 * to this table in a browser, check-shell holds the other two to the first on it, in Node, and
 * app-bundled loads the page with each object of it.
 *
 *   var nativeTable = require('./lib/native-table.js').nativeTable;
 *   nativeTable() -> { refused: [[name, object], ...],          each counts as not there
 *                      taken: [[name, object, as read], ...] }  each is taken, read as its third
 *
 * Two more that a table cannot hold are made where they are tried: an object with a getter that
 * throws, and no object at all.
 */
'use strict';

function nativeTable() {
  var text = '{"theme":"sahara","volume":0.8}', long = '{"a":"' + new Array(99994).join('x') + '"}';
  var good = { contract: 1, platform: 'ios', version: '1.25.0', build: '42' };
  function withField(k, v) { var o = {}, q; for (q in good) o[q] = good[q]; if (v === undefined) delete o[k]; else o[k] = v; return o; }
  var refused = [
    ['a string', 'ios'], ['a number', 42], ['null', null], ['an array', [1]], ['an array that has the fields', Object.assign([], good)], ['an empty object', {}],
    ['no contract', withField('contract')], ['contract "1"', withField('contract', '1')], ['contract 1.5', withField('contract', 1.5)],
    ['contract 0', withField('contract', 0)], ['contract -1', withField('contract', -1)], ['contract 10000', withField('contract', 10000)],
    ['no platform', withField('platform')], ['platform "iOS"', withField('platform', 'iOS')], ['platform "i"', withField('platform', 'i')],
    ['platform ""', withField('platform', '')], ['platform 5', withField('platform', 5)], ['platform with a space', withField('platform', 'i os')],
    ['no version', withField('version')], ['version 1.25 (a number)', withField('version', 1.25)], ['version "1.25.0.1"', withField('version', '1.25.0.1')],
    ['version "v1"', withField('version', 'v1')], ['version "1.x"', withField('version', '1.x')], ['version ""', withField('version', '')],
    ['no build', withField('build')], ['build 42 (a number)', withField('build', 42)], ['build "42a"', withField('build', '42a')], ['build ""', withField('build', '')],
    ['osBuild "23B 85"', withField('osBuild', '23B 85')], ['osBuild 23', withField('osBuild', 23)], ['osBuild ""', withField('osBuild', '')],
    ['settings an object', withField('settings', { theme: 'sahara' })], ['settings a list that holds the text', withField('settings', [text])], ['settings not JSON', withField('settings', '{theme')],
    ['settings the JSON of an array', withField('settings', '[1,2]')], ['settings the JSON of a string', withField('settings', '"sahara"')],
    ['settings the JSON of null', withField('settings', 'null')], ['settings 5', withField('settings', 5)], ['settings longer than 100,000', withField('settings', long)], ['settings ""', withField('settings', '')],
    // one past each limit
    ['contract NaN', withField('contract', NaN)], ['contract Infinity', withField('contract', Infinity)],
    ['platform of 17 characters', withField('platform', 'abcdefghijklmnopq')], ['version with a part of 5 digits', withField('version', '1.20261.0')],
    ['build with a part of 10 digits', withField('build', '1.1234567890')], ['build of four numbers', withField('build', '1.2.3.4')],
    ['osBuild of 17 characters', withField('osBuild', '23B85abcdefghijkl')]
  ];
  // at each limit: the longest of every field, the settings' text of just 100,000 characters
  var most = { contract: 9999, platform: 'abcdefghijklmnop', version: '2026.1234.9999', build: '123456789.123456789.123456789', osBuild: '23B85abcdefghijk',
               settings: '{"a":"' + new Array(99993).join('x') + '"}' };
  var taken = [
    ['the four fields alone', good, { contract: 1, platform: 'ios', version: '1.25.0', build: '42', osBuild: null, settings: null }],
    ['osBuild and settings null', { contract: 1, platform: 'ios', version: '1.25.0', build: '42', osBuild: null, settings: null }, { contract: 1, platform: 'ios', version: '1.25.0', build: '42', osBuild: null, settings: null }],
    ['all six', { contract: 1, platform: 'ios', version: '1.25.0', build: '42', osBuild: '23B85', settings: text }, { contract: 1, platform: 'ios', version: '1.25.0', build: '42', osBuild: '23B85', settings: text }],
    ['a later contract, a build of three numbers, a version of one', { contract: 2, platform: 'visionos', version: '2', build: '1.2.3' }, { contract: 2, platform: 'visionos', version: '2', build: '1.2.3', osBuild: null, settings: null }],
    ['a field the contract does not name', { contract: 1, platform: 'ios', version: '1.0', build: '7', colour: 'red', settings: '{}' }, { contract: 1, platform: 'ios', version: '1.0', build: '7', osBuild: null, settings: '{}' }],
    ['every field at its limit', most, most],
    ['a platform of two letters, an osBuild of one', { contract: 1, platform: 'os', version: '1', build: '1', osBuild: '2' }, { contract: 1, platform: 'os', version: '1', build: '1', osBuild: '2', settings: null }]
  ];
  return { refused: refused, taken: taken };
}

module.exports = { nativeTable: nativeTable };
