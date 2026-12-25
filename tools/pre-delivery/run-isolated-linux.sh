#!/usr/bin/env bash
# Run only predefined test scripts in a fresh loopback-only network namespace.
# This is a fail-closed runner for Linux CI; it never obtains a vehicle credential.
set -euo pipefail
case "${1:-}" in
  browser) args=(run test:pre-delivery:browser);;
  visual) args=(run test:pre-delivery:visual);;
  regression) args=(test);;
  backup) args=(run test:backup);;
  backup-contract) args=(run test:backup:remote-contract);;
  *) printf 'Unsupported test scope\n' >&2; exit 64;;
esac
if [[ $(id -u) == 0 ]]; then echo 'Run as an ordinary user, not root.' >&2; exit 1; fi
command -v sudo >/dev/null
command -v unshare >/dev/null
command -v ip >/dev/null
command -v runuser >/dev/null || test -x /usr/sbin/runuser
user=$(id -un)
# No inherited CI secrets, OAuth config or token environment reaches the test process.
# The host runner remains connected for its logs, but the test process only has loopback.
sudo -n unshare --net -- /bin/bash -c '
  set -euo pipefail
  user=$1; home=$2; paths=$3; shift 3
  ip link set lo up
  if [[ $(ip -o link show | wc -l) -ne 1 ]] || [[ -n $(ip route show) ]] || [[ -n $(ip -6 route show default) ]]; then
    echo "Refusing test: network namespace is not loopback-only" >&2; exit 1
  fi
  echo "PASS isolated loopback-only network namespace"
  exec /usr/sbin/runuser -u "$user" -- /usr/bin/env -i HOME="$home" PATH="$paths" LANG=C.UTF-8 CI=true npm "$@"
' isolated "$user" "$HOME" "$PATH" "${args[@]}"
