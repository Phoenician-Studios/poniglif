import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChoosePassword } from "../../../components/account/choose-password";
import { getAuth } from "../../../server/app-auth";
import { emailForResetLink } from "../../../server/auth";

export const metadata: Metadata = { title: "Choose a new password" };

const ChoosePasswordPage = async ({
  searchParams,
}: PageProps<"/choose-password">) => {
  const { token } = await searchParams;
  const { auth } = await getAuth();
  const email =
    typeof token === "string"
      ? await emailForResetLink(auth, token)
      : undefined;
  if (typeof token !== "string" || !email) redirect("/link-expired");

  return <ChoosePassword email={email} token={token} />;
};

export default ChoosePasswordPage;
