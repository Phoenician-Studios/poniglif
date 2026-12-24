import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BesideCards } from "../../../components/account/beside-cards";
import { SignUp } from "../../../components/account/sign-up-form";
import { getCollector, getSignInOptions } from "../../../server/app-auth";

export const metadata: Metadata = { title: "Create an account" };

const CreateAccountPage = async () => {
  if (await getCollector()) redirect("/collection");

  return (
    <BesideCards>
      <SignUp {...await getSignInOptions()} />
    </BesideCards>
  );
};

export default CreateAccountPage;
