# Shared by "Install on LG TV.command" and "Install on Samsung TV.command".
setopt no_nomatch pipe_fail
export PATH="$PWD/node_modules/.bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
LOG=$(mktemp -t jptv-install)

step() { print -P "\n%B$1%b" }

# Keeps the window open so the last message can be read.
finish() {
  print ""
  read -r "?Press Enter to finish. "
  exit $1
}

stop() {
  print -P "\n%F{red}%BStopped.%b%f"
  print -r -- "$1"
  finish 1
}

# Runs a command quietly, and shows what it said only when it fails.
quietly() {
  "$@" >"$LOG" 2>&1 && return 0
  tail -25 "$LOG"
  return 1
}

# Gives up on a TV that stops answering: patiently SECONDS command...
patiently() { perl -e 'alarm shift; exec @ARGV or exit 127' "$@" }

valid_ip() { [[ "$1" =~ '^([0-9]{1,3}\.){3}[0-9]{1,3}$' ]] }

# Leaves what was typed in $IP. Empty means the viewer gave up.
ask_ip() {
  while true; do
    read -r "IP?$1"
    [[ -z "$IP" ]] && return 1
    valid_ip "$IP" && return 0
    print "That isn't an IP address. It looks like 192.168.1.20."
  done
}

need_node() {
  command -v npm >/dev/null || { open "https://nodejs.org"; stop "Node.js is missing. Install it from the page that just opened, then open this file again." }
  [[ -d node_modules ]] && return
  step "Getting the building tools (only the first time)"
  quietly npm install || stop "They could not be downloaded. Check the internet connection."
}
