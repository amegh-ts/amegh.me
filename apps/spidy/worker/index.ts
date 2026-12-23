// Sends http visitors to https, then serves the static page.
interface Env {
  /** Static files from dist/, bound by wrangler.jsonc. */
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Cloudflare sets cf-visitor to the scheme the visitor used. Local runs have no such header.
    if (request.headers.get("cf-visitor")?.includes('"scheme":"http"')) {
      const url = new URL(request.url);
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
