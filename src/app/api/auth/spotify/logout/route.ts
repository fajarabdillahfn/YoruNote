import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { getAppUrl, SPOTIFY_SESSION_COOKIE } from "@/lib/spotify";

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  cookieStore.delete(SPOTIFY_SESSION_COOKIE);

  return NextResponse.redirect(new URL("/", getAppUrl(request.nextUrl.origin)));
}