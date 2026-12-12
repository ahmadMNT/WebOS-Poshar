/**
 * The phone remote on LG TVs. Web apps can't listen on the network, so this background service
 * does: each message a phone sends goes to the app, and the app's answer goes back to the phone.
 */
var Service = require('webos-service');
var createServer = require('./server');

var service = new Service('com.lumotv.player.remote');
var server = createServer();
var app = null; // The app's open subscription.
var keepAlive = null;

var start = service.register('start');
start.on('request', function (message) {
  app = message;
  // Without an activity, webOS closes a service a few seconds after its last call.
  if (!keepAlive) {
    service.activityManager.create('phone-remote', function (activity) {
      keepAlive = activity;
    });
  }
  server.listen(
    function (id, body) {
      if (app) app.respond({ returnValue: true, subscribed: true, requestId: id, body: body });
    },
    function (error, port, address) {
      if (error) message.respond({ returnValue: false, errorText: error.message });
      else message.respond({ returnValue: true, subscribed: true, port: port, address: address });
    }
  );
});
start.on('cancel', function () {
  app = null;
  server.close();
  if (keepAlive) {
    service.activityManager.complete(keepAlive);
    keepAlive = null;
  }
});

service.register('reply', function (message) {
  server.reply(message.payload.requestId, message.payload.body);
  message.respond({ returnValue: true });
});
