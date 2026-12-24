import { ButtonLink } from "../../../../components/button";
import { EmptyMessage } from "../../../../components/messages";

const TwoButtonsExample = () => (
  <EmptyMessage
    title="Nothing to sort yet"
    text="Two buttons that belong together stay on one line."
    actions={
      <>
        <ButtonLink href="/search">Search cards</ButtonLink>
        <ButtonLink href="/collection" variant="secondary">
          My collection
        </ButtonLink>
      </>
    }
  />
);

export default TwoButtonsExample;
