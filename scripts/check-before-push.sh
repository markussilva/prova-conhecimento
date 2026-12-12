#!/bin/sh
# Local quality gate shared by the Git hook and manual execution.
set -eu

repo_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$repo_root"

fail() {
  printf 'pre-push: %s\n' "$1" >&2
  exit 1
}

for tool in node pnpm yarn; do
  command -v "$tool" >/dev/null 2>&1 || fail "$tool não encontrado no PATH. Configure Node 24, pnpm e Yarn antes do push."
done

[ "$(node -p 'process.versions.node.split(".")[0]')" = 24 ] || fail 'Use Node 24 (nvm use na raiz do repositório).'

expected_pnpm=$(node -p 'require("./nexo-assist-api/package.json").packageManager.split("@").pop()')
expected_yarn=$(node -p 'require("./nexo-assist/package.json").packageManager.split("@").pop()')
[ "$(pnpm --version)" = "$expected_pnpm" ] || fail "Use pnpm $expected_pnpm, conforme nexo-assist-api/package.json."
[ "$(yarn --version)" = "$expected_yarn" ] || fail "Use Yarn $expected_yarn, conforme nexo-assist/package.json."
[ -d nexo-assist-api/node_modules ] || fail 'Instale o backend: pnpm --dir nexo-assist-api install --frozen-lockfile.'
[ -d nexo-assist/node_modules ] || fail 'Instale o frontend: yarn --cwd nexo-assist install --frozen-lockfile.'

printf '\npre-push: verificando backend (lint, tipos, testes e build)...\n'
pnpm --dir "$repo_root/nexo-assist-api" check
pnpm --dir "$repo_root/nexo-assist-api" format:check

printf '\npre-push: verificando frontend (lint, tipos, testes e build)...\n'
yarn --cwd "$repo_root/nexo-assist" run check
yarn --cwd "$repo_root/nexo-assist" format:check

printf '\npre-push: todas as verificações locais passaram.\n'
