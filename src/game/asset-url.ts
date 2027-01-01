/** Resolve a public path ('/assets/...') to a full URL under the folder the site
 *  is hosted from. Vite rewrites URLs in HTML and CSS only, not runtime strings,
 *  so every file loaded from public/ by code must go through here. */
export function assetUrl(publicPath: string): string {
    const relative = publicPath.replace(/^\/+/, '');
    return new URL(`${import.meta.env.BASE_URL}${relative}`, document.baseURI).href;
}
