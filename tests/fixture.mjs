import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, writeFile, mkdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = fileURLToPath(new URL("../", import.meta.url));
const plugin = "paseo-carbon-chat";
const fixture = "carbon-fixture";

export async function start() {
  const portPicker = createServer().listen(0, "127.0.0.1");
  await once(portPicker, "listening");
  const address = "127.0.0.1:" + portPicker.address().port;
  await new Promise((resolve) => portPicker.close(resolve));
  const base = await mkdtemp(join(tmpdir(), "carbon-chat-test-"));
  const home = join(base, "paseo");
  const workspace = join(base, "demo");
  const env = { ...process.env };
  for (const name in env) if (name.startsWith("PASEO_")) delete env[name];
  env.PASEO_HOME = home;
  const opts = { cwd: base, env, timeout: 90000 };
  const cli = async (...args) =>
    JSON.parse((await run("paseo", [...args, "--home", home, "--json"], opts)).stdout);
  await mkdir(home);
  await mkdir(workspace);
  const plugins = {};
  for (const [id, path] of [
    [fixture, join(root, "tests/provider")],
    [plugin, root],
  ]) {
    plugins[id] = { source: "directory", path, enabled: true };
  }
  const disabled = ["codex", "claude", "copilot", "opencode", "pi", "omp", "antigravity", "muse"];
  await writeFile(
    join(home, "config.json"),
    JSON.stringify({
      version: 1,
      pluginsEnabled: true,
      plugins,
      daemon: { listen: address, relay: { enabled: false } },
      features: {
        webUi: { enabled: true },
        voiceMode: { enabled: false },
        dictation: { enabled: false },
      },
      agents: {
        providers: Object.fromEntries(disabled.map((id) => [id, { enabled: false }])),
        metadataGeneration: { providers: [{ provider: fixture, model: "demo" }] },
      },
    }),
  );
  async function close() {
    const status = await cli("daemon", "status");
    if (status.localDaemon !== "stopped") {
      assert.equal(status.listen, address);
      await cli("daemon", "stop");
    }
    assert.equal((await cli("daemon", "status")).localDaemon, "stopped");
    await rm(base, { recursive: true, force: true, maxRetries: 4 });
  }
  try {
    const launcher = spawn("paseo", ["daemon", "start", "--home", home], {
      ...opts,
      stdio: ["ignore", "ignore", "inherit"],
    });
    assert.equal((await once(launcher, "exit"))[0], 0);
    const { serverId, listen } = await cli("daemon", "status");
    assert.equal(listen, address);
    for (const id of [fixture, plugin]) {
      const status = (await cli("plugin", "ls")).find((p) => p.id === id);
      assert.equal(status?.status, "running", status?.error ?? id);
    }
    const { workspaceId } = await cli(
      "workspace",
      "create",
      "--isolation",
      "local",
      "--path",
      workspace,
      "--title",
      "Demo",
    );
    const { agentId } = await cli(
      "run",
      "How should the client retry a failed request?",
      "--provider",
      fixture,
      "--workspace",
      workspaceId,
      "--title",
      "Retry policy",
      "--wait-timeout",
      "30s",
    );
    return { serverId, address, origin: "http://" + address, agentId, workspaceId, cli, close, home };
  } catch (err) {
    await close();
    throw err;
  }
}

export async function openDemo(browser, host, width, colorScheme) {
  const { address, serverId, origin } = host;
  const connection = { id: "direct:" + address, type: "directTcp", endpoint: address, useTls: false };
  const now = new Date().toISOString();
  const registry = [
    {
      label: "Local",
      serverId,
      connections: [connection],
      preferredConnectionId: connection.id,
      appearance: { color: "none", badgeDisplay: null },
      lifecycle: {},
      createdAt: now,
      updatedAt: now,
    },
  ];
  const page = await browser.newPage({
    colorScheme,
    viewport: { width, height: 850 },
    locale: "en-US",
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage: [{ name: "@paseo:daemon-registry", value: JSON.stringify(registry) }],
        },
      ],
    },
  });
  page.setDefaultTimeout(14000);
  const allow = page.getByRole("button", { name: "Allow", exact: true });
  await page.addLocatorHandler(allow, () => allow.click());
  await page.goto(origin);
  return page;
}
