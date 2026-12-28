// Local test fixture. This is a separate plugin, loaded only by the test daemon.
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { negotiateProviderCapabilities, type ProviderEvent } from "@getpaseo/plugin/server/provider";

const catalog = {
  models: [{ id: "demo", label: "Demo" }],
  modes: [{ id: "default", label: "Default" }],
  defaultMode: "default",
  defaultModel: "demo",
};
const reply = [
  "## A safer retry policy",
  "Keep **three attempts** and use exponential backoff. Retry only on transient errors like `HTTP 503`.",
  "- Start with a delay of `250 ms`.\n- Add jitter to avoid a burst of retries.",
  "### Implementation",
  "Update [the retry guide](https://example.org/retry) alongside `src/retry.ts`.",
  "```ts\nconst delay = (attempt: number) => 250 * 2 ** attempt;\n```",
  "All **12 checks passed**. The timeout is unchanged.",
];
export default function setup(server: PluginServerContext) {
  server.registerProvider({
    id: "carbon-fixture",
    label: "Demo",
    async connect({ capabilities: supported }) {
      const capabilities = negotiateProviderCapabilities(supported, [
        "prompt.message",
        "prompt.output_schema",
      ]);
      const handlers = new Set<(e: ProviderEvent) => void>();
      const send = (e: ProviderEvent) => handlers.forEach((handler) => handler(e));
      return {
        version: 1,
        capabilities,
        onEvent(fn) {
          handlers.add(fn);
          return () => {
            handlers.delete(fn);
          };
        },
        async close() {
          handlers.clear();
        },
        async send(request) {
          if (request.type === "catalog") {
            send({ type: "catalog", requestId: request.requestId, catalog });
          } else if (request.type === "session.open") {
            const { requestId, sessionId, config } = request;
            send({
              type: "session.opened",
              requestId,
              sessionId,
              capabilities,
              restoration: "core",
              cwd: config.cwd,
              title: config.title,
            });
            send({
              type: "session.config",
              sessionId,
              config: { ...catalog, mode: "default", model: "demo", thinkingOptions: [] },
            });
            send({ type: "session.ready", sessionId, requestId });
          } else if (request.type === "session.prompt") {
            const { sessionId, prompt } = request;
            if (prompt.input.type !== "message") throw Error("Expected a demo message");
            const text = prompt.input.content.map((p) => (p.type === "text" ? p.text : "")).join("");
            const { clientMessageId } = prompt;
            const turnId = randomUUID();
            send({
              type: "timeline.item",
              sessionId,
              item: { type: "user_message", id: randomUUID(), clientMessageId, text },
            });
            send({
              type: "session.prompt_result",
              sessionId,
              clientMessageId,
              result: { type: "turn", turnId },
            });
            send({ type: "session.turn", sessionId, turnId, state: "started" });
            send({
              type: "timeline.item",
              sessionId,
              item: {
                type: "tool_call",
                id: randomUUID(),
                callId: randomUUID(),
                name: "shell",
                status: "completed",
                error: null,
                detail: {
                  type: "shell",
                  command: "npm test",
                  exitCode: 0,
                  output: "12 tests passed",
                },
              },
            });
            const id = randomUUID();
            const emitText = (text: string) =>
              send({
                type: "timeline.item",
                sessionId,
                item: { type: "assistant_message", id, text },
              });
            const finish = () =>
              send({ type: "session.turn", sessionId, turnId, state: "completed" });
            if (text.startsWith("Stream")) {
              const heading = "## Streaming preview";
              emitText(heading);
              void pause(3800).then(() => {
                emitText(heading + "\n\nUse **bounded retries** and `jitter`.");
                finish();
              });
            } else {
              emitText(reply.join("\n\n"));
              finish();
            }
          } else if (request.type === "session.close") {
            send({ type: "session.closed", sessionId: request.sessionId });
          } else if (request.type === "session.interrupt") {
            send({ type: "request.completed", requestId: request.requestId });
          }
        },
      };
    },
  });
  return () => {};
}
