import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConfirmEmail } from "../../../components/account/confirm-email";

export const metadata: Metadata = { title: "Confirming your email" };

const ConfirmEmailPage = async ({
  searchParams,
}: PageProps<"/confirm-email">) => {
  const { token } = await searchParams;
  if (typeof token !== "string") redirect("/link-expired");

  return <ConfirmEmail token={token} />;
};

export default ConfirmEmailPage;
