import solidPlugin from "@opentui/solid/bun-plugin";

await Bun.build({
  entrypoints: ["./index.tsx"],
  target: "bun",
  outdir: "./build",
  plugins: [solidPlugin],
  compile: {
    target: "bun-linux-x64",
    outfile: "ctimer",
  },
});
