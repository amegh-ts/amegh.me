/** the address of a gzip copy of a file, made by the build (vite.config.ts) */
declare module '*?gz' {
  const url: string;
  export default url;
}
declare module '*?packed' {
  const url: string;
  export default url;
}
