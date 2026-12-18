-- The approved pricing contract's tiers (content/pricing.json):
-- Free $0 on your device; Pro $8 a month with 20 cloud upscales; Pro yearly
-- $80 a year, the same 20 a month; Credit pack $3.99 one-time for 5 cloud
-- upscales that never expire. 0001 seeded an older tier set and 0003 a second
-- one; this replaces the whole table with the contract's four plans.
DELETE FROM plans;
INSERT INTO plans (id, name, price_usd, billing_period, cloud_credits) VALUES
  ('free',        'Free',        0,     'free',     0),
  ('pro',         'Pro',         8.00,  'monthly',  20),
  ('pro-annual',  'Pro yearly',  80.00, 'yearly',   20),
  ('credit-pack', 'Credit pack', 3.99,  'one_time', 5);
