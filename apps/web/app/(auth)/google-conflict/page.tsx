import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthBox, AuthFooter } from "../../../components/account/auth-box";
import { TextLink } from "../../../components/account/text-link";
import { ButtonLink } from "../../../components/button";

export const metadata: Metadata = { title: "You already have an account" };

/** Where Google sign-in lands when it doesn't work out. */
const GoogleConflictPage = async ({
  searchParams,
}: PageProps<"/google-conflict">) => {
  const { error } = await searchParams;
  if (error !== "account_not_linked") redirect("/sign-in?message=google");

  return (
    <AuthBox
      title="You already have an account"
      text="This email signs in with a password. Sign in that way first, then connect Google from your account page."
    >
      <ButtonLink href="/sign-in?next=/account">
        Sign in with my password
      </ButtonLink>
      <AuthFooter>
        <TextLink href="/reset-password">Forgot your password?</TextLink>
      </AuthFooter>
    </AuthBox>
  );
};

export default GoogleConflictPage;
