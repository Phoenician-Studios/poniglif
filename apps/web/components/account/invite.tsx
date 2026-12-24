import { Box, BoxHeading } from "../box";
import { ButtonLink } from "../button";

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
