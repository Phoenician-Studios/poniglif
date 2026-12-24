import { AppLink } from "../../../components/app-link";
import { PageHeader } from "../../../components/page-header";

const EXAMPLES = [
  ["/examples/loading", "Loading"],
  ["/examples/empty", "Nothing here yet"],
  ["/examples/two-buttons", "Nothing here yet, with two buttons"],
  ["/examples/error", "Something went wrong, and trying again works"],
  ["/examples/broken", "A page that really breaks, every time"],
  ["/examples/no-such-page", "Page not found"],
] as const;

const ExamplesPage = () => (
  <>
    <PageHeader
      title="Shared messages"
      text="One example of each, for checking. The public site won’t have this page."
    />
    <ul className="page-width pt-6">
      {EXAMPLES.map(([href, name]) => (
        <li key={href}>
          <AppLink
            href={href}
            className="inline-flex min-h-11 items-center font-bold underline underline-offset-3 hover:text-danger"
          >
            {name}
          </AppLink>
        </li>
      ))}
    </ul>
  </>
);

export default ExamplesPage;
