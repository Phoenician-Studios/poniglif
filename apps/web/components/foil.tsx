/** The soft colored background. Its parent needs a position. */
export const Foil = () => (
  <div className="foil" aria-hidden="true">
    <span className="foil-facets" />
    <span className="foil-shine" />
    <span className="foil-dots" />
  </div>
);
