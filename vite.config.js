import { defineConfig } from "vite";

const repositoryBase =
  process.env.GITHUB_ACTIONS && process.env.GITHUB_REPOSITORY
    ? `/${process.env.GITHUB_REPOSITORY.split("/")[1]}/`
    : "/";

export default defineConfig({
  base: repositoryBase,
});
