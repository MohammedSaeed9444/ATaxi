// Generates the app's PNG icons into public/icons/. Run: node scripts/generate-icons.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { ImageResponse } from "next/og.js";
import React from "react";

const h = React.createElement;

/** @param {number} size @param {boolean} maskable extra padding so Android can crop to a circle */
function icon(size, maskable) {
  const inner = maskable ? size * 0.62 : size * 0.86;
  return h(
    "div",
    {
      style: {
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: maskable ? "#facc15" : "transparent",
      },
    },
    h(
      "div",
      {
        style: {
          width: inner,
          height: inner,
          borderRadius: maskable ? 0 : inner * 0.22,
          background: "#facc15",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          color: "#111",
          fontWeight: 800,
        },
      },
      h("div", { style: { fontSize: inner * 0.56, lineHeight: 1 } }, "A"),
      h(
        "div",
        {
          style: {
            marginTop: inner * 0.03,
            fontSize: inner * 0.15,
            letterSpacing: inner * 0.02,
            background: "#111",
            color: "#facc15",
            padding: `${inner * 0.015}px ${inner * 0.06}px`,
            borderRadius: inner * 0.03,
          },
        },
        "TAXI",
      ),
    ),
  );
}

const outputs = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true], // iOS adds its own rounded corners
];

await mkdir("public/icons", { recursive: true });
for (const [name, size, maskable] of outputs) {
  const res = new ImageResponse(icon(size, maskable), { width: size, height: size });
  await writeFile(`public/icons/${name}`, Buffer.from(await res.arrayBuffer()));
  console.log("wrote", name);
}
