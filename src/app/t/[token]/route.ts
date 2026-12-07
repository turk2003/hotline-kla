import { NextResponse } from "next/server";

// Old team links (/t/<token>) still work: the app is open now, so just go to the home page.
export async function GET(request: Request) {
  return NextResponse.redirect(new URL("/", request.url));
}
