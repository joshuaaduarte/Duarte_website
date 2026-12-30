/* Run after editing any toolbox file: node stamp.js
   Writes a fingerprint of the files into sw.js so that saved offline copies refresh. */
var fs = require('fs'), path = require('path'), hash = require('crypto').createHash('sha256');
var at = function (f) { return path.join(__dirname, f); };
['index.html', 'tools.css', 'calc.js', 'shop.js', 'work.js', 'deep.js', 'checks.js', 'pics.js', 'tools.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'].forEach(function (f) { hash.update(fs.readFileSync(at(f))); });
var v = hash.digest('hex').slice(0, 10), sw = fs.readFileSync(at('sw.js'), 'utf8');
fs.writeFileSync(at('sw.js'), sw.replace(/var VERSION = '[^']*';/, "var VERSION = '" + v + "';"));
console.log('sw.js version ' + v);
