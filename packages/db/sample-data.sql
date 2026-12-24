-- Everything here is made up: the sets, cards, people and sales.
-- Market sales are dated from today, so there's always a price to show.

insert into user (id, name, email, email_verified, created_at, updated_at) values
  ('sample-collector', 'Sample Collector', 'sample.collector@example.com', 1, 1767225600000, 1767225600000);

insert into card_set (code, name, released_on) values
  ('TS01', 'Sample Set: Lantern Sea', '2026-01-16'),
  ('TS02', 'Sample Set: Teapot Isles', '2026-06-19');

insert into card (number, name, type, colors, cost, power, counter, attribute, traits, effect, block_number) values
  ('TS01-001', 'Mira Saltwind', 'leader', '["Red"]', null, 5000, null, 'Slash', '["Lantern Crew"]', 'Once per turn, give one of your characters +1000 power.', 4),
  ('TS01-002', 'Tobin Reed', 'character', '["Red"]', 4, 6000, 1000, 'Strike', '["Lantern Crew"]', 'When played, draw 1 card.', 4),
  ('TS01-003', 'Commodore Philippa Ashgrove-Wetherby of the Nineteenth Lantern Fleet', 'character', '["Red","Blue"]', 7, 8000, null, 'Wisdom', '["Lantern Crew","Navigator"]', null, 4),
  ('TS01-004', 'Raise the Lanterns!', 'event', '["Red"]', 2, null, null, null, '["Lantern Crew"]', 'Give one of your characters +3000 power this turn.', 4),
  ('TS02-001', 'Old Barnaby', 'character', '["Green"]', 1, 2000, 2000, 'Special', '["Teapot Isles"]', null, 5),
  ('TS02-002', 'The Drifting Teapot', 'stage', '["Green"]', 1, null, null, null, '["Teapot Isles"]', 'Your Teapot Isles characters cost 1 less.', 5);

-- The pictures are made-up drawings in apps/web/public. Two printings have none,
-- to show what a missing picture looks like.
insert into printing (id, card_number, set_code, rarity, variant, language, image_ref, provider, provider_id) values
  ('mira-regular', 'TS01-001', 'TS01', 'L', 'Regular', 'en', '/sample-cards/mira-regular.svg', 'sample', 'mira-regular'),
  ('mira-parallel', 'TS01-001', 'TS01', 'L', 'Parallel', 'en', '/sample-cards/mira-parallel.svg', 'sample', 'mira-parallel'),
  ('tobin-regular', 'TS01-002', 'TS01', 'SR', 'Regular', 'en', '/sample-cards/tobin-regular.svg', 'sample', 'tobin-regular'),
  ('tobin-parallel', 'TS01-002', 'TS01', 'SR', 'Parallel', 'en', '/sample-cards/tobin-parallel.svg', 'sample', 'tobin-parallel'),
  ('tobin-alternate', 'TS01-002', 'TS01', 'SR', 'Alternate Art', 'en', '/sample-cards/tobin-alternate.svg', 'sample', 'tobin-alternate'),
  ('tobin-reprint', 'TS01-002', 'TS02', 'SR', 'Reprint', 'en', null, 'sample', 'tobin-reprint'),
  ('philippa-regular', 'TS01-003', 'TS01', 'R', 'Regular', 'en', '/sample-cards/philippa-regular.svg', 'sample', 'philippa-regular'),
  ('lanterns-regular', 'TS01-004', 'TS01', 'UC', 'Regular', 'en', '/sample-cards/lanterns-regular.svg', 'sample', 'lanterns-regular'),
  ('barnaby-regular', 'TS02-001', 'TS02', 'C', 'Regular', 'en', '/sample-cards/barnaby-regular.svg', 'sample', 'barnaby-regular'),
  ('teapot-regular', 'TS02-002', 'TS02', 'C', 'Regular', 'en', null, 'sample', 'teapot-regular');

insert into purchase (id, user_id, printing_id, quantity, remaining_quantity, cost_cents, purchased_on, created_at) values
  -- The worked example in OP-7: 3 of these 4 copies are sold below.
  ('tobin-first', 'sample-collector', 'tobin-regular', 2, 0, 500, '2026-02-07', 1770422400000),
  ('tobin-second', 'sample-collector', 'tobin-regular', 2, 1, 800, '2026-03-14', 1773446400000),
  ('tobin-alternate-one', 'sample-collector', 'tobin-alternate', 1, 1, 21000, '2026-04-18', 1776470400000),
  -- A pull, which cost nothing.
  ('mira-pull', 'sample-collector', 'mira-regular', 1, 1, 0, '2026-01-16', 1768521600000),
  -- No market sales, so there's no price to compare the cost with.
  ('mira-parallel-one', 'sample-collector', 'mira-parallel', 1, 1, 9500, '2026-05-02', 1777680000000),
  -- The cost isn't known.
  ('barnaby-unknown-cost', 'sample-collector', 'barnaby-regular', 4, 4, null, '2026-06-19', 1781827200000);

insert into disposal (id, user_id, printing_id, quantity, price_cents, fee_cents, sold_on, created_at) values
  ('tobin-sold', 'sample-collector', 'tobin-regular', 3, 1000, 300, '2026-08-22', 1787356800000);

insert into disposal_allocation (disposal_id, purchase_id, quantity) values
  ('tobin-sold', 'tobin-first', 2),
  ('tobin-sold', 'tobin-second', 1);

-- mira-parallel, tobin-reprint and teapot-regular have never sold.
insert into market_sale (id, printing_id, price_cents, sold_on, title, provider, provider_id) values
  -- The $40 sale is unusually high, so the price rule in OP-6 should ignore it.
  ('sale-01', 'tobin-regular', 1000, date('now', '-21 days'), 'Tobin Reed TS01-002 SR', 'sample', 'sale-01'),
  ('sale-02', 'tobin-regular', 1200, date('now', '-12 days'), 'Tobin Reed TS01-002 SR near mint', 'sample', 'sale-02'),
  ('sale-03', 'tobin-regular', 1400, date('now', '-5 days'), 'TS01-002 Tobin Reed Super Rare', 'sample', 'sale-03'),
  ('sale-04', 'tobin-regular', 4000, date('now', '-2 days'), 'Tobin Reed TS01-002 SR fast shipping', 'sample', 'sale-04'),
  -- Too old to count towards the price.
  ('sale-05', 'tobin-regular', 700, date('now', '-50 days'), 'Tobin Reed TS01-002', 'sample', 'sale-05'),
  ('sale-06', 'tobin-parallel', 8200, date('now', '-18 days'), 'Tobin Reed TS01-002 parallel', 'sample', 'sale-06'),
  ('sale-07', 'tobin-parallel', 8800, date('now', '-9 days'), 'Tobin Reed parallel foil TS01-002', 'sample', 'sale-07'),
  ('sale-08', 'tobin-parallel', 9100, date('now', '-3 days'), 'Tobin Reed TS01-002 parallel SR', 'sample', 'sale-08'),
  -- Two sales, which is too few for a dependable price.
  ('sale-09', 'mira-regular', 150, date('now', '-16 days'), 'Mira Saltwind TS01-001 leader', 'sample', 'sale-09'),
  ('sale-10', 'mira-regular', 250, date('now', '-4 days'), 'TS01-001 Mira Saltwind', 'sample', 'sale-10'),
  -- One sale.
  ('sale-11', 'tobin-alternate', 24500, date('now', '-7 days'), 'Tobin Reed alternate art TS01-002', 'sample', 'sale-11'),
  -- Only old sales, so there's a last known price but no current one.
  ('sale-12', 'philippa-regular', 325, date('now', '-64 days'), 'Commodore Philippa TS01-003', 'sample', 'sale-12'),
  ('sale-13', 'philippa-regular', 375, date('now', '-41 days'), 'TS01-003 Commodore Philippa rare', 'sample', 'sale-13'),
  ('sale-14', 'lanterns-regular', 45, date('now', '-10 days'), 'Raise the Lanterns! TS01-004', 'sample', 'sale-14'),
  ('sale-15', 'lanterns-regular', 60, date('now', '-8 days'), 'TS01-004 Raise the Lanterns event', 'sample', 'sale-15'),
  ('sale-16', 'lanterns-regular', 50, date('now', '-1 days'), 'Raise the Lanterns! uncommon', 'sample', 'sale-16'),
  ('sale-17', 'barnaby-regular', 20, date('now', '-14 days'), 'Old Barnaby TS02-001', 'sample', 'sale-17'),
  ('sale-18', 'barnaby-regular', 25, date('now', '-11 days'), 'TS02-001 Old Barnaby common', 'sample', 'sale-18'),
  ('sale-19', 'barnaby-regular', 30, date('now', '-6 days'), 'Old Barnaby playset single', 'sample', 'sale-19');
