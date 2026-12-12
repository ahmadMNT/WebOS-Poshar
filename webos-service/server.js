/** A very small web server that only carries messages between phones and the app. */
var http = require('http');
var os = require('os');

var FIRST_PORT = 8765;
var MAX_BODY = 16 * 1024;
// Adding a playlist or searching a big one can take a while.
var GIVE_UP_AFTER = 70000;

/** This TV's address on the home network, or empty when it has none. */
function address() {
  var networks = os.networkInterfaces();
  var found = '';
  Object.keys(networks).forEach(function (name) {
    networks[name].forEach(function (a) {
      if (!found && !a.internal && (a.family === 'IPv4' || a.family === 4)) found = a.address;
    });
  });
  return found;
}

module.exports = function createServer() {
  var server = null;
  var waiting = {};
  var nextId = 1;
  var deliver = function () {};

  function handle(request, response) {
    if (request.method !== 'POST' || request.url !== '/remote') {
      response.writeHead(404, { Connection: 'close' });
      response.end();
      return;
    }
    var chunks = [];
    var size = 0;
    request.on('data', function (chunk) {
      size += chunk.length;
      if (size > MAX_BODY) request.destroy();
      else chunks.push(chunk);
    });
    request.on('end', function () {
      var id = nextId++;
      var timer = setTimeout(function () {
        delete waiting[id];
        response.writeHead(504, { Connection: 'close' });
        response.end();
      }, GIVE_UP_AFTER);
      waiting[id] = function (body) {
        clearTimeout(timer);
        delete waiting[id];
        response.writeHead(200, { 'Content-Type': 'application/json', Connection: 'close' });
        response.end(body);
      };
      deliver(id, Buffer.concat(chunks).toString('utf8'));
    });
  }

  return {
    /** `onMessage(id, body)` gets each message; `done(error, port, address)` says where to reach us. */
    listen: function (onMessage, done) {
      deliver = onMessage;
      if (server) return done(null, server.address().port, address());
      var port = FIRST_PORT;
      var next = http.createServer(handle);
      next.on('error', function (error) {
        if (error.code === 'EADDRINUSE' && port < FIRST_PORT + 9) next.listen(++port);
        else done(error);
      });
      next.once('listening', function () {
        server = next;
        done(null, next.address().port, address());
      });
      next.listen(port);
    },
    reply: function (id, body) {
      if (waiting[id]) waiting[id](body);
    },
    close: function () {
      if (server) server.close();
      server = null;
    },
  };
};
