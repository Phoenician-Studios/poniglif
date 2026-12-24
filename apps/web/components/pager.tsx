import { ButtonLink, ButtonRow } from "./button";

type PagerProps = {
  page: number;
  lastPage: number;
  hrefOf: (page: number) => string;
};

/** Previous and Next below a long list. Nothing if it fits on one page. */
export const Pager = ({ page, lastPage, hrefOf }: PagerProps) =>
  lastPage > 1 && (
    <nav aria-label="Pages" className="mt-12 grid justify-items-center">
      <ButtonRow>
        {page > 1 && (
          <ButtonLink variant="secondary" href={hrefOf(page - 1)}>
            Previous
          </ButtonLink>
        )}
        {page < lastPage && (
          <ButtonLink variant="secondary" href={hrefOf(page + 1)}>
            Next
          </ButtonLink>
        )}
      </ButtonRow>
    </nav>
  );
