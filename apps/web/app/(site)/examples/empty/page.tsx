import { ButtonLink } from "../../../../components/button";
import { EmptyMessage } from "../../../../components/messages";

const EmptyExample = () => (
  <EmptyMessage
    title="Your first pull goes here"
    text="Search for a card you own to add it."
    actions={<ButtonLink href="/search">Search cards</ButtonLink>}
  />
);

export default EmptyExample;
