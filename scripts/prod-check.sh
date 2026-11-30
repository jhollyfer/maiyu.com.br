#!/bin/sh
# Production check after the merge (`_standards/tooling.md` §8.3 and §10.1, DECISIONS.md #1147).
#
#   sh scripts/prod-check.sh <api-url> <web-url> <merge-sha>
#   sh scripts/prod-check.sh https://api.example.com https://example.com "$(git rev-parse origin/main)"
#
# Waits up to 2 minutes for the deploy and passes only when both apps answer `/health-check` with
# 200 AND the commit of the merge: the API in the `commit` of `GET /version`, the frontend in the
# body of `/revision.txt`. The body is what is compared, never the status alone: the old container
# also answers 200, and so does the SSR catch-all for a file that does not exist.
# Exit 0 when everything matches, 1 when the wait runs out (the last answer of each line is
# printed), 2 on a usage error. Paste the output in the report of the deploy.
# Needs only `sh` and `curl`. Nothing in the hook, the build or the deploy calls this script.
set -u

if [ "$#" -ne 3 ]; then
  echo "uso: sh scripts/prod-check.sh <url-da-api> <url-do-web> <sha-do-merge>" >&2
  exit 2
fi

API=${1%/}
WEB=${2%/}
SHA=$3
# Seconds. The defaults are the rule; the variables exist for the test of this script.
TIMEOUT=${PROD_CHECK_TIMEOUT:-120}
INTERVAL=${PROD_CHECK_INTERVAL:-5}

http_status() {
  curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$1" 2>/dev/null || true
}

http_body() {
  curl -fsS --max-time 10 "$1" 2>/dev/null || true
}

# One line of the report; returns 1 when the answer is not the expected one.
report() {
  got=$3
  if [ -z "$got" ]; then got='(vazio)'; fi
  if [ "$3" = "$4" ]; then
    printf '%-4s %-14s %s ok\n' "$1" "$2" "$got"
    return 0
  fi
  printf '%-4s %-14s %s FALHOU (esperado %s)\n' "$1" "$2" "$got" "$4"
  return 1
}

echo "prod-check: esperando o commit $SHA (até ${TIMEOUT}s)"
elapsed=0
while :; do
  api_health=$(http_status "$API/health-check")
  api_commit=$(http_body "$API/version" | sed -n 's/.*"commit"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)
  web_health=$(http_status "$WEB/health-check")
  # First line only, and never more than a SHA: an HTML page answered in place of the file is not printed whole.
  web_commit=$(http_body "$WEB/revision.txt" | head -n 1 | tr -d '[:space:]' | cut -c 1-64)

  if [ "$api_health" = 200 ] && [ "$api_commit" = "$SHA" ] && [ "$web_health" = 200 ] && [ "$web_commit" = "$SHA" ]; then
    break
  fi
  if [ "$elapsed" -ge "$TIMEOUT" ]; then
    break
  fi
  sleep "$INTERVAL"
  elapsed=$((elapsed + INTERVAL))
done

failed=0
report api /health-check "$api_health" 200 || failed=1
report api /version "$api_commit" "$SHA" || failed=1
report web /health-check "$web_health" 200 || failed=1
report web /revision.txt "$web_commit" "$SHA" || failed=1

if [ "$failed" -ne 0 ]; then
  echo "prod-check: FALHOU depois de ${elapsed}s"
  exit 1
fi
echo "prod-check: ok, os dois apps respondem o commit $SHA (${elapsed}s)"
