import { Platform } from "react-native";

// Paseo desktop and web share the Markdown renderer. Keep native message nodes,
// actions and selections intact. Only the plugin's own stylesheet is touched.
declare const document: {
  head: { appendChild(node: StyleNode): void };
  createElement(tag: "style"): StyleNode;
};
interface StyleNode {
  textContent: string;
  remove(): void;
  setAttribute(name: string, value: string): void;
}

const user = '[data-testid="user-message"]';
const answer = '[data-testid="assistant-message"]';
const md = answer + " [data-paseo-markdown-image-sources]";

// light-dark() follows Paseo's active palette even if the OS is in another mode.
// Avoid generated classes. Missing attributes after a client update leave the
// corresponding native components alone.
const rules = `
@media screen and (forced-colors: none) {
  @supports (color: light-dark(black, white)) {
    :is(${user}, ${answer}) {
      color-scheme: var(--color-scheme, light dark);
      --cc-text: light-dark(#303341, #dcdce0);
      --cc-prompt: light-dark(#143c66, #acd7ff);
      --cc-bubble: light-dark(#e6f1fc, #233447);
      --cc-edge: light-dark(#b6cfec, #385574);
      --cc-heading: light-dark(#855c05, #f9e2af);
      --cc-strong: light-dark(#b4234f, #f38ba8);
      --cc-code: light-dark(#00637a, #89ddff);
      --cc-chip: light-dark(#e5f3f7, #21323e);
      --cc-link: light-dark(#2059b9, #89b4fa);
      --cc-mark: light-dark(#245da2, #61afef);
    }
    /* Paseo 0.22: the prompt and the trailing timestamp are siblings.
       Restrict the tint to the bubble that actually contains prompt text. */
    ${user} > div:first-child > div:first-child:has([data-message-text]) {
      background-color: var(--cc-bubble) !important;
      box-shadow: inset 0 0 0 1px var(--cc-edge);
    }
    ${user} [data-message-text] {
      color: var(--cc-prompt) !important;
    }
    ${md} :is(p, ol, ul, li, td) {
      color: var(--cc-text) !important;
    }
    ${md} :is(h1, h2, h3, h4, h5, h6, th) {
      color: var(--cc-heading) !important;
    }
    ${md} :is(strong, b) {
      color: var(--cc-strong) !important;
    }
    ${md} :is(h1, h2, h3, h4, h5, h6, th) :is(strong, b) {
      color: inherit !important;
    }
    ${md} li::marker {
      color: var(--cc-mark);
    }
    ${md} code:not(pre *, [data-paseo-markdown-tag="pre"] *) {
      color: var(--cc-code) !important;
      background-color: var(--cc-chip) !important;
    }
    ${md} :is(a[href], a[href] code, a[href] strong, a[href] b) {
      color: var(--cc-link) !important;
    }
    ${md} a[href] {
      text-decoration: underline solid currentColor 1px !important;
      text-underline-offset: 3px !important;
    }
    ${md} a[href]:is(:hover, :focus-visible) {
      --cc-link: light-dark(#12428e, #b5d3ff);
      text-decoration-thickness: 2px !important;
    }
    ${md} blockquote {
      border-inline-start-color: var(--cc-mark) !important;
    }
  }
}`;

export function mountChatColors() {
  if (Platform.OS !== "web" || typeof document === "undefined" || !document.head) {
    return () => {};
  }
  const style = document.createElement("style");
  style.setAttribute("data-paseo-carbon-chat", "");
  style.textContent = rules;
  document.head.appendChild(style);
  return () => style.remove();
}
