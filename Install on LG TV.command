#!/bin/zsh -l
# Double-click to build JPtv, install it on the LG TV and open it.
cd "${0:A:h}" && source scripts/install-common.zsh || exit 1

DEVICE=tv
APP=com.lumotv.player

print -P "%BJPtv for LG TV%b"
print "Before you go on: the TV is on, on the same Wi-Fi as this Mac, and Dev Mode is on in its Developer Mode app."
need_node

saved_ip() {
  ares-setup-device --listfull 2>/dev/null | node -e '
    const text = require("fs").readFileSync(0, "utf8");
    const tv = JSON.parse(text.slice(text.indexOf("["))).find((d) => d.name === process.argv[1]);
    if (tv) console.log(tv.deviceinfo.ip);
  ' $DEVICE 2>/dev/null
}

get_key() {
  print "In the TV's Developer Mode app, turn on Key Server. Then type the passphrase it shows."
  ares-novacom --device $DEVICE --getkey
}

step "Looking for the TV"
IP=$(saved_ip)
if [[ -z "$IP" ]]; then
  print "This Mac doesn't know your TV yet. Its IP address is in the TV's Developer Mode app."
  ask_ip "IP address: " || stop "No address was given."
  quietly ares-setup-device --add $DEVICE -i "username=prisoner" -i "host=$IP" -i "port=9922" || stop "The TV could not be saved."
  get_key || stop "The TV didn't give its key. Check the passphrase, and that Key Server is on."
fi
until nc -z -G 5 "$IP" 9922 >/dev/null 2>&1; do
  print "The TV isn't answering at $IP. Check that it is on, and that Dev Mode is on and has time left."
  ask_ip "Type the IP address the TV shows now, or press Enter to stop: " || stop "The TV wasn't found."
  quietly ares-setup-device --modify $DEVICE -i "host=$IP" || stop "The new address could not be saved."
done
print "Found it at $IP."

step "Building the app"
quietly npm run package || stop "The app didn't build."

step "Installing it on the TV"
IPK=(out/$APP*.ipk(om))
if ! quietly patiently 180 ares-install --device $DEVICE "$IPK[1]"; then
  # Turning Dev Mode off and on again gives the TV a new key.
  print "\nThe TV may have a new key, so let's get it and try once more."
  get_key && quietly patiently 180 ares-install --device $DEVICE "$IPK[1]" || stop "The TV didn't accept the app."
fi

step "Opening it"
quietly patiently 60 ares-launch $APP --device $DEVICE || stop "JPtv is installed, but it didn't open. Open it from the TV's Home screen."

print -P "\n%F{green}%BDone.%b%f JPtv is open on your LG TV."
finish 0
