import type { ReactNode } from "react";

/* Made-up drawings, because we don't have card images yet. */

const Orange = () => (
  <>
    <circle cx="50" cy="58" r="35" fill="#D98D4C" />
    <path d="M66 27a35 35 0 1 1-46 49c26 10 52-14 46-49z" fill="#C4743E" />
    <path d="M50 30c-4-10-2-18 5-24l5 3c-5 5-6 11-5 20z" fill="#5B3A1A" />
    <path d="M54 22c10-14 26-14 36-8-6 14-22 18-36 8z" fill="#74A884" />
    <path d="M54 22c14-2 24-4 36-8-6 14-22 18-36 8z" fill="#558A68" />
  </>
);

const Sun = () => (
  <>
    <path
      d="M50 2l7 20-14 0zM50 98l7-20-14 0zM2 50l20-7 0 14zM98 50l-20-7 0 14zM16 16l19 9-10 10zM84 16l-19 9 10 10zM16 84l19-9-10-10zM84 84l-19-9 10-10z"
      fill="#FFF"
    />
    <circle cx="50" cy="50" r="25" fill="#EBC46C" />
    <path d="M50 25a25 25 0 0 1 0 50 34 34 0 0 0 0-50z" fill="#D89A52" />
  </>
);

const Hat = () => (
  <>
    <ellipse cx="50" cy="64" rx="44" ry="15" fill="#A6743A" />
    <ellipse cx="50" cy="60" rx="44" ry="15" fill="#E8BE66" />
    <path
      d="M24 58C22 30 34 18 50 18s28 12 26 40c-10 7-42 7-52 0z"
      fill="#F0D084"
    />
    <path
      d="M60 19c12 4 18 16 16 39-4 3-9 4-14 5 5-14 5-31-2-44z"
      fill="#D39F4B"
    />
    <path d="M24 48c14 7 38 7 52 0l.2 10c-12 7-40 7-52.4 0z" fill="#B24A48" />
  </>
);

type FanCardProps = {
  name: string;
  number: string;
  rarity: string;
  look: string;
  place: string;
  children: ReactNode;
};

const FanCard = ({
  name,
  number,
  rarity,
  look,
  place,
  children,
}: FanCardProps) => (
  <div
    className={`absolute top-4 left-1/2 -ml-24.5 aspect-[63/88] w-49 origin-[50%_130%] overflow-hidden rounded-[10px] border-7 border-ink bg-ink shadow-[0_10px_24px_-8px_#1c243359] ${place}`}
  >
    <div className={`absolute inset-0 overflow-hidden rounded-md ${look}`}>
      <svg viewBox="0 0 100 100" className="absolute top-[7%] left-[5%] w-9/10">
        {children}
      </svg>
      <div className="absolute inset-x-0 bottom-0 bg-ink px-3 pt-3 pb-2.5 text-white [clip-path:polygon(0_18%,100%_0,100%_100%,0_100%)]">
        <p className="display mt-1.5 text-[17px]">{name}</p>
        <p className="flex justify-between text-[13px] font-bold">
          <span>{number}</span>
          <span>{rarity}</span>
        </p>
      </div>
    </div>
  </div>
);

/** Three cards held like a hand. Only a decoration. */
export const CardFan = () => (
  <div aria-hidden="true" className="relative h-82.5 animate-rise">
    <FanCard
      name="Nami"
      number="OP01-016"
      rarity="R"
      look="bg-[repeating-conic-gradient(from_0deg_at_50%_40%,#6FB0A8_0_11deg,#87C1B9_0_22deg)]"
      place="-translate-x-7.5 rotate-[-17deg]"
    >
      <Orange />
    </FanCard>
    <FanCard
      name="Monkey.D.Luffy"
      number="OP05-119"
      rarity="SEC"
      look="bg-[repeating-conic-gradient(from_0deg_at_50%_40%,#6A9FC0_0_11deg,#9CC3D8_0_22deg)]"
      place="translate-x-7.5 rotate-[17deg]"
    >
      <Hat />
    </FanCard>
    <FanCard
      name="Monkey.D.Luffy"
      number="OP13-118"
      rarity="SEC"
      look="bg-[repeating-conic-gradient(from_0deg_at_50%_40%,#CF8294_0_11deg,#DA98A7_0_22deg)]"
      place=""
    >
      <Sun />
    </FanCard>
  </div>
);
