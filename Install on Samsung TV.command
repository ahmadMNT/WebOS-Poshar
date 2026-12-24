#!/bin/zsh -l
# Double-click to build JPtv, sign it, install it on the Samsung TV and open it.
cd "${0:A:h}" && source scripts/install-common.zsh || exit 1

APP=JPtvTvApp1.JPtv
# Remembers the TV's address. Not part of the project's history.
SAVED=.samsung-tv
STUDIO="${TIZEN_STUDIO:-$HOME/tizen-studio}"
TIZEN="$STUDIO/tools/ide/bin/tizen"
SDB="$STUDIO/tools/sdb"
HELP="https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html"

print -P "%BJPtv for Samsung TV%b"
print "Before you go on: the TV is on, on the same Wi-Fi as this Mac, and Developer mode is on."
need_node

if [[ ! -x "$TIZEN" || ! -x "$SDB" ]]; then
  open "$HELP"
  stop "Samsung's tools aren't on this Mac.
1. Install Tizen Studio from the page that just opened.
2. In its Package Manager, add TV Extensions and Samsung Certificate Extension.
3. Open this file again.
If Tizen Studio isn't in $STUDIO, move it there."
fi

step "Looking for the TV"
connected() {
  patiently 20 "$SDB" connect "$1:26101" >"$LOG" 2>&1
  "$SDB" devices 2>/dev/null | grep -F "$1:26101" | grep -qw device
}
[[ -f $SAVED ]] && IP=$(<$SAVED)
valid_ip "$IP" || IP=""
until [[ -n "$IP" ]] && connected "$IP"; do
  if [[ -n "$IP" ]]; then
    tail -3 "$LOG"
    print "The TV isn't answering at $IP."
  fi
  MAC=$(ipconfig getifaddr en0 || ipconfig getifaddr en1)
  print "On the TV open Apps and type 12345 on the remote. Turn Developer mode on, and enter this Mac's address: ${MAC:-see System Settings, Wi-Fi}."
  print "Then restart the TV. Its own address is in Settings, under Network Status."
  ask_ip "Type the TV's IP address, or press Enter to stop: " || stop "The TV wasn't found."
done
print -r -- "$IP" >$SAVED
TV="$IP:26101"
print "Found it at $IP."

# The certificate chosen in Certificate Manager.
PROFILES="$HOME/tizen-studio-data/profile/profiles.xml"
PROFILE=$(sed -nE 's/.*<profiles[^>]* active="([^"]+)".*/\1/p' "$PROFILES" 2>/dev/null | head -1)
if [[ -z "$PROFILE" ]]; then
  open "$STUDIO/tools/certificate-manager/Certificate-manager.app" 2>/dev/null
  stop "There is no Samsung certificate on this Mac yet, or none is selected.
In Tizen Studio's Certificate Manager press +, choose Samsung, then TV, and sign in with a free Samsung account.
The TV is connected now, so its ID is filled in for you. Then open this file again."
fi

step "Building the app"
quietly npm run build:tizen || stop "The app didn't build."

step "Signing it with your certificate \"$PROFILE\""
quietly "$TIZEN" package -t wgt -s "$PROFILE" -- "$PWD/dist-tizen"
WGT=(dist-tizen/*.wgt(N))
[[ -n "$WGT[1]" ]] || { tail -25 "$LOG"; stop "The app could not be signed. The certificate may have expired, or its password isn't saved." }

step "Installing it on the TV"
# Needed once for each TV. Newer tools do it by themselves, so a failure here doesn't matter.
patiently 60 "$TIZEN" install-permit -s "$TV" >/dev/null 2>&1
patiently 240 "$TIZEN" install -n "${WGT[1]:t}" -s "$TV" -- "$PWD/dist-tizen" >"$LOG" 2>&1
RESULT=$?
# This tool can fail and still report success, so its words count too.
if (( RESULT )) || grep -qiE "fail|error" "$LOG"; then
  tail -25 "$LOG"
  stop "The TV didn't accept the app. If it mentions the certificate, make one that includes this TV in Certificate Manager. If JPtv was installed with another certificate, delete it from the TV first."
fi

step "Opening it"
quietly patiently 60 "$TIZEN" run -p $APP -s "$TV" || stop "JPtv is installed, but it didn't open. Open it from the TV's Apps."

print -P "\n%F{green}%BDone.%b%f JPtv is open on your Samsung TV."
finish 0
