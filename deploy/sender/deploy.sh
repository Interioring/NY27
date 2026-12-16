#!/usr/bin/env bash
# Runs on the server as the deploy user, from CI (.github/workflows/sender.yml) or by hand:
#   deploy.sh <image>      pull <image>, start it, wait for health; on failure go back to the last good one
#   deploy.sh rollback     start the previous good image again
# Keeps the image now running in ./current and the one before in ./previous.
set -euo pipefail
cd "$(dirname "$0")"
# Its own registry login, apart from ~/.docker, which holds the server's other stack's.
export DOCKER_CONFIG=$PWD/.docker
[[ -f .env ]] || { echo "deploy: /opt/ny27/.env is missing (see env.example)" >&2; exit 1; }

up() {
  SENDER_IMAGE=$1 docker compose up -d --remove-orphans --wait --wait-timeout 90
}
healthy() {
  for _ in $(seq 1 30); do
    [[ $(docker inspect -f '{{.State.Health.Status}}' ny27-sender 2>/dev/null) == healthy ]] && return 0
    sleep 2
  done
  return 1
}

if [[ ${1:-} == rollback ]]; then
  prev=$(cat previous 2>/dev/null || true)
  [[ -n $prev ]] || { echo "deploy: no previous image" >&2; exit 1; }
  up "$prev" && healthy
  cp current previous 2>/dev/null || true
  echo "$prev" > current
  echo "deploy: rolled back to $prev"
  exit 0
fi

image=${1:?usage: deploy.sh <image> | rollback}
[[ $image =~ ^[a-z0-9./_-]+(:[A-Za-z0-9_.-]+)?(@sha256:[a-f0-9]{64})?$ ]] || { echo "deploy: bad image: $image" >&2; exit 1; }
# An image built on the server (tag local-*) is used as is.
[[ $image == *:local-* ]] || docker pull -q "$image"
last=$(cat current 2>/dev/null || true)
if up "$image" && healthy; then
  [[ -n $last && $last != "$image" ]] && echo "$last" > previous
  echo "$image" > current
  echo "deploy: $image is live"
  docker image prune -f --filter "label=org.opencontainers.image.source=https://github.com/Interioring/NY27" >/dev/null || true
else
  echo "deploy: $image failed its health check" >&2
  docker logs --tail 50 ny27-sender >&2 || true
  if [[ -n $last ]]; then up "$last" && healthy && echo "deploy: back on $last" >&2; fi
  exit 1
fi
