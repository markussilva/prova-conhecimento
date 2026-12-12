import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const source = dirname(dirname(fileURLToPath(import.meta.url)));
const temporary = [];
afterEach(() => {
  for (const path of temporary.splice(0)) rmSync(path, { recursive: true });
});

function fixture() {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "nexo-hooks-")));
  temporary.push(directory);
  const root = join(directory, "repository with spaces");
  const bin = join(directory, "bin");
  const trace = join(directory, "commands.txt");
  for (const folder of [
    "scripts",
    ".githooks",
    "nexo-assist-api/node_modules",
    "nexo-assist/node_modules",
  ]) {
    mkdirSync(join(root, folder), { recursive: true });
  }
  mkdirSync(bin);
  for (const file of [
    "scripts/check-before-push.sh",
    "scripts/install-git-hooks.sh",
    ".githooks/pre-push",
    "nexo-assist-api/package.json",
    "nexo-assist/package.json",
  ]) {
    copyFileSync(join(source, file), join(root, file));
  }
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    HOOK_TEST_TRACE: trace,
    HOOK_TEST_FAIL: "",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
  };
  for (const key of [
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_INDEX_FILE",
    "GIT_CONFIG_COUNT",
    "GIT_COMMON_DIR",
  ])
    delete env[key];
  function run(command, args, options = {}) {
    return spawnSync(command, args, {
      cwd: root,
      env,
      encoding: "utf8",
      ...options,
    });
  }
  const initialized = run("git", ["init", "--quiet"]);
  assert.equal(initialized.status, 0, initialized.stderr);
  for (const [tool, project] of [
    ["pnpm", "nexo-assist-api"],
    ["yarn", "nexo-assist"],
  ]) {
    const version = JSON.parse(
      readFileSync(join(root, project, "package.json"), "utf8"),
    )
      .packageManager.split("@")
      .at(-1);
    const path = join(bin, tool);
    writeFileSync(
      path,
      `#!/bin/sh
set -eu
if [ "$1" = --version ]; then printf '%s\\n' '${version}'; exit 0; fi
printf '%s' '${tool}' >> "$HOOK_TEST_TRACE"
last=''
for argument do printf '|%s' "$argument" >> "$HOOK_TEST_TRACE"; last=$argument; done
printf '\\n' >> "$HOOK_TEST_TRACE"
if [ "$HOOK_TEST_FAIL" = "${tool}:$last" ]; then exit 7; fi
`,
    );
    chmodSync(path, 0o755);
  }
  return {
    root,
    bin,
    env,
    run,
    commands: () =>
      existsSync(trace) ? readFileSync(trace, "utf8").trim().split("\n") : [],
    check: () => run("sh", ["scripts/check-before-push.sh"]),
    install: () => run("sh", ["scripts/install-git-hooks.sh"]),
  };
}

test("executa os quatro gates na ordem, com pastas e gerenciadores independentes", () => {
  const f = fixture();
  const result = f.check();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(f.commands(), [
    `pnpm|--dir|${f.root}/nexo-assist-api|check`,
    `pnpm|--dir|${f.root}/nexo-assist-api|format:check`,
    `yarn|--cwd|${f.root}/nexo-assist|run|check`,
    `yarn|--cwd|${f.root}/nexo-assist|format:check`,
  ]);
});

for (const [failure, count] of [
  ["pnpm:check", 1],
  ["pnpm:format:check", 2],
  ["yarn:check", 3],
  ["yarn:format:check", 4],
]) {
  test(`falha em ${failure} interrompe o gate sem autorizar push`, () => {
    const f = fixture();
    f.env.HOOK_TEST_FAIL = failure;
    const result = f.check();
    assert.equal(result.status, 7);
    assert.equal(f.commands().length, count);
    assert.doesNotMatch(result.stdout, /todas as verificações locais passaram/);
  });
}

test("dependências ausentes falham em vez de pular a suíte", () => {
  const f = fixture();
  rmSync(join(f.root, "nexo-assist", "node_modules"), { recursive: true });
  const result = f.check();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Instale o frontend/);
  assert.deepEqual(f.commands(), []);
});

test("Node incompatível bloqueia antes de executar os projetos", () => {
  const f = fixture();
  const executable = join(f.bin, "node");
  writeFileSync(executable, '#!/bin/sh\nprintf "20\\n"\n');
  chmodSync(executable, 0o755);
  const result = f.check();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Use Node 24/);
  assert.deepEqual(f.commands(), []);
});

test("instalação é local e idempotente; Git dispara o hook a partir do frontend", () => {
  const f = fixture();
  assert.equal(f.install().status, 0);
  assert.equal(f.install().status, 0);
  assert.equal(
    f
      .run("git", ["config", "--local", "--get", "core.hooksPath"])
      .stdout.trim(),
    ".githooks",
  );
  const result = f.run("git", ["hook", "run", "pre-push"], {
    cwd: join(f.root, "nexo-assist"),
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(f.commands().length, 4);
});

test("falha da suíte é propagada pelo próprio Git, sem push remoto", () => {
  const f = fixture();
  assert.equal(f.install().status, 0);
  f.env.HOOK_TEST_FAIL = "yarn:check";
  const result = f.run("git", ["hook", "run", "pre-push"]);
  assert.notEqual(result.status, 0);
  assert.equal(f.commands().length, 3);
});

test("instalador preserva core.hooksPath já configurado", () => {
  const f = fixture();
  assert.equal(
    f.run("git", ["config", "--local", "core.hooksPath", ".custom-hooks"])
      .status,
    0,
  );
  assert.equal(f.install().status, 1);
  assert.equal(
    f
      .run("git", ["config", "--local", "--get", "core.hooksPath"])
      .stdout.trim(),
    ".custom-hooks",
  );
});

test("instalador preserva hooks executáveis no diretório padrão", () => {
  const f = fixture();
  const existing = join(f.root, ".git", "hooks", "pre-commit");
  writeFileSync(existing, "#!/bin/sh\nexit 0\n");
  chmodSync(existing, 0o755);
  assert.equal(f.install().status, 1);
  assert.equal(
    f.run("git", ["config", "--local", "--get", "core.hooksPath"]).status,
    1,
  );
  assert.equal(readFileSync(existing, "utf8"), "#!/bin/sh\nexit 0\n");
});
