import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Email-confirmation landing: exchanges the code in the confirmation link
 * for a session, then sends new players to adoption. The redirect target is
 * a fixed local path — never taken from user input (no open redirect).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}/home`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=confirmation`);
}
