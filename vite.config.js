import { defineConfig } from "vite";

const repositoryBase =
  process.env.GITHUB_ACTIONS && process.env.GITHUB_REPOSITORY
    ? `/${process.env.GITHUB_REPOSITORY.split("/")[1]}/`
    : "/";

export default defineConfig({
  base: repositoryBase,
  build: { rollupOptions: { output: { manualChunks: { three: ["three"] } } } },
  plugins: [
    {
      name: "local-ip-fallback",
      configureServer(server) {
        server.middlewares.use("/api/ip", (req, res) => {
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          res.end(
            JSON.stringify({
              ip:
                req.socket.remoteAddress?.replace("::ffff:", "") || "无法获取",
              kind: "本地连接",
            }),
          );
        });
      },
    },
  ],
});
