#!/bin/sh
set -eu
action=${1:?action required}
lab=${2:?test directory required}
primary=${3:-55442}
standby=${4:-55443}
bin=${AGENTIBE_TEST_PG_BIN:-/usr/lib/postgresql/16/bin}
case "$lab" in /tmp/agentibe-pg-lab-*) ;; *) echo 'Unsafe test directory'; exit 1;; esac
test "$(realpath -m "$lab")" = "$lab"
test ! -L "$lab"
case "$primary:$standby" in *[!0-9:]*|:*) exit 1;; esac
test "$primary" -ge 10000 && test "$primary" -le 60000
test "$standby" -ge 10000 && test "$standby" -le 60000
test "$primary" != "$standby"
if test "$action" = start; then
 test ! -e "$lab"
 mkdir -m 700 "$lab"
 id -u > "$lab/owner"
 "$bin/initdb" -D "$lab/primary" -U agentibe_lab --auth-local=trust --auth-host=trust --no-locale --encoding=UTF8 > "$lab/init.log"
 "$bin/pg_ctl" -D "$lab/primary" -l "$lab/primary.log" -o "-h 127.0.0.1 -p $primary -k $lab" -w start
 exit 0
fi
test "$(cat "$lab/owner")" = "$(id -u)"
test -f "$lab/primary/PG_VERSION"
case "$action" in
 replica)
  test "$("$bin/psql" -h 127.0.0.1 -p "$primary" -U agentibe_lab -d postgres -Atc 'SHOW data_directory')" = "$lab/primary"
  test ! -e "$lab/standby"
  "$bin/pg_basebackup" -h 127.0.0.1 -p "$primary" -U agentibe_lab -D "$lab/standby" -X stream -R
  "$bin/pg_ctl" -D "$lab/standby" -l "$lab/standby.log" -o "-h 127.0.0.1 -p $standby -k $lab" -w start
  ;;
 promote)
  test -f "$lab/standby/standby.signal"
  test "$("$bin/psql" -h 127.0.0.1 -p "$primary" -U agentibe_lab -d postgres -Atc 'SHOW data_directory')" = "$lab/primary"
  "$bin/pg_ctl" -D "$lab/primary" -m fast -w stop
  "$bin/pg_ctl" -D "$lab/standby" -w promote
  ;;
 stop)
  for name in standby primary; do
   if test -f "$lab/$name/PG_VERSION" && "$bin/pg_ctl" -D "$lab/$name" status >/dev/null 2>&1; then "$bin/pg_ctl" -D "$lab/$name" -m fast -w stop; fi
  done
  ;;
 *) echo 'Unknown lab action'; exit 1;;
esac
