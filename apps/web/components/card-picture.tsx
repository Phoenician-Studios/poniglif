"use client";

import { useState, type PointerEvent, type ReactNode } from "react";

const MOST_TILT_DEGREES = { across: 15, down: 13 };

const tilt = ({
  currentTarget,
  clientX,
  clientY,
}: PointerEvent<HTMLElement>) => {
  const { left, top, width, height } = currentTarget.getBoundingClientRect();
  const x = (clientX - left) / width;
  const y = (clientY - top) / height;
  const { style } = currentTarget;
  style.setProperty("--tilt-y", `${(x * 2 - 1) * MOST_TILT_DEGREES.across}deg`);
  style.setProperty("--tilt-x", `${(1 - y * 2) * MOST_TILT_DEGREES.down}deg`);
  style.setProperty("--light-x", `${x * 100}%`);
  style.setProperty("--light-y", `${y * 100}%`);
};

type CardPictureProps = {
  imageUrl: string | null;
  /** What the picture shows, for screen readers. */
  description: string;
  cardNumber: string;
  /** Parallels and other special versions shine. */
  isFoil: boolean;
  /** The words on the dark band at the bottom of the card. */
  children: ReactNode;
};

/** The card itself. It leans towards the mouse, unless motion is turned off. */
export const CardPicture = ({
  imageUrl,
  description,
  cardNumber,
  isFoil,
  children,
}: CardPictureProps) => {
  const [failedUrl, setFailedUrl] = useState<string>();

  return (
    <div className="card-tilt" onPointerMove={tilt}>
      <div className={isFoil ? "card card-foil" : "card"}>
        <div className="card-art">
          {imageUrl && imageUrl !== failedUrl ? (
            // next/image adds inline styles, and Cloudflare would charge to resize.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={description}
              loading="lazy"
              onError={() => setFailedUrl(imageUrl)}
              // It can also fail before this code is running.
              ref={(image) => {
                if (image?.complete && image.naturalWidth === 0) {
                  setFailedUrl(imageUrl);
                }
              }}
            />
          ) : (
            <div
              role="img"
              aria-label={`No picture yet for ${description}`}
              className="card-no-picture"
            >
              <span className="display">{cardNumber}</span>
              <span>No picture yet</span>
            </div>
          )}
          <span className="card-rainbow" />
          <div className="card-caption">{children}</div>
        </div>
        <span className="card-light" />
      </div>
    </div>
  );
};
