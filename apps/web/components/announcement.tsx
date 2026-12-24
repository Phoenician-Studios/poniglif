"use client";

import { useEffect, useState } from "react";

type AnnouncementProps = {
  text: string;
  delayMs?: number;
};

/**
 * Has a screen reader read out a message that just appeared. Screen readers
 * only notice text that changes, so it starts empty and is filled in after.
 */
export const Announcement = ({ text, delayMs = 50 }: AnnouncementProps) => {
  const [announced, setAnnounced] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setAnnounced(text), delayMs);
    return () => clearTimeout(timer);
  }, [text, delayMs]);

  return (
    <p role="status" className="sr-only">
      {announced}
    </p>
  );
};
