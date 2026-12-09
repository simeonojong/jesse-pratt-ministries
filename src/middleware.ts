import { NextRequest, NextResponse } from "next/server";

const CANONICAL_HOST = "www.jesseprattministries.com";

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || "").toLowerCase();

  // Redirect any *.vercel.app URL permanently to the official custom domain
  if (host.endsWith(".vercel.app")) {
    const url = req.nextUrl.clone();
    url.protocol = "https:";
    url.host = CANONICAL_HOST;
    url.port = "";
    return NextResponse.redirect(url, 308);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Run on all paths including pages and API routes so *.vercel.app
     * always redirects cleanly to https://www.jesseprattministries.com
     */
    "/(.*)",
  ],
};
