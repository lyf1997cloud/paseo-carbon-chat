import type { PluginClientContext } from "@getpaseo/plugin/client";

import { mountChatColors } from "./client/web";

export default function contribute(client: PluginClientContext) {
  const unregister = client.addTheme({
    id: "carbon",
    name: "Carbon Chat",
    appearance: "dark",
    colors: {
      background: "#1c1d23",
      foreground: "#dcdce0",
      raised: "#24262d",
      control: "#2d2f38",
      border: "#393c47",
      accent: "#00ff9c",
      mutedForeground: "#a8a9b3",
      ring: "#61afef",
      sidebar: "#15161a",
      sidebarHover: "#24262d",
      sidebarSelected: "#30323c",
      surface3: "#283646",
      surface4: "#393c47",
      foregroundExtraMuted: "#9698a6",
    },
  });
  const unmount = mountChatColors();
  return () => {
    unmount();
    return unregister();
  };
}
