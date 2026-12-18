// Image captures, timing logs and comparison builds never take part in development reloads.
export default {
  server: { watch: { ignored: ['**/.bench/**'] } },
  optimizeDeps: { entries: ['index.html'] },
};
