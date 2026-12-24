import { Box, BoxHeading } from "../box";
import { ButtonLink, ButtonRow } from "../button";

/** Tells signed-out visitors what an account is for. */
export const Invite = () => (
  <Box>
    <div className="flex flex-wrap items-center justify-between gap-4.5">
      <div className="grid flex-[1_1_280px] gap-1.5">
        <BoxHeading>Own any of these?</BoxHeading>
        <p>
          With a free account you can record what you paid and see your profit
          or loss.
        </p>
      </div>
      <ButtonLink href="/create-account">Create an account</ButtonLink>
    </div>
  </Box>
);

type OwnThisCardProps = {
  /** The card's page, to come back to after signing in. */
  returnTo: string;
};

/** The same on a card's own page. */
export const OwnThisCard = ({ returnTo }: OwnThisCardProps) => (
  <div className="rounded-[24px] bg-panel px-6 py-5.5">
    <h2 className="display text-[22px]">Own this card?</h2>
    <p className="mt-2 mb-4.5">
      Sign in to record what you paid and see your profit or loss.
    </p>
    <ButtonRow>
      <ButtonLink href="/create-account">Sign up</ButtonLink>
      <ButtonLink
        variant="secondary"
        href={`/sign-in?${new URLSearchParams({ next: returnTo })}`}
      >
        Sign in
      </ButtonLink>
    </ButtonRow>
  </div>
);
