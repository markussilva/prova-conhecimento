#!/bin/sh
set -eu

repo_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
[ "$(git -C "$repo_root" rev-parse --show-toplevel)" = "$repo_root" ] || {
  printf 'Execute este instalador na cópia completa do repositório.\n' >&2
  exit 1
}

configured_path=$(git -C "$repo_root" config --get core.hooksPath || true)
case "$configured_path" in
  ''|.githooks) ;;
  *)
    printf 'Já existe core.hooksPath=%s. Integre os hooks existentes antes de alterar esta configuração.\n' "$configured_path" >&2
    exit 1
    ;;
esac

if [ -z "$configured_path" ]; then
  hooks_dir=$(git -C "$repo_root" rev-parse --path-format=absolute --git-path hooks)
  for hook in "$hooks_dir"/*; do
    case "$hook" in *.sample) continue ;; esac
    if [ -f "$hook" ] && [ -x "$hook" ]; then
      printf 'Hook existente em %s. Integre-o antes de ativar .githooks.\n' "$hook" >&2
      exit 1
    fi
  done
fi

chmod +x "$repo_root/.githooks/pre-push"
git -C "$repo_root" config --local core.hooksPath .githooks
printf 'Hook pre-push ativado somente neste repositório.\n'
