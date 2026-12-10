-- Plans to the approved pricing contract (monetization/1.3): free plus four
-- subscription tiers and two credit packs. The first two migrations seeded the
-- old tier ids (pro-yearly, pack-50, pack-150); this replaces the whole set.
DELETE FROM plans;
INSERT INTO plans (id, name, price_usd, billing_period, cloud_credits) VALUES
  ('free',          'Free',          0,     'free',     0),
  ('pro',           'Pro',           9.90,  'monthly',  100),
  ('pro-annual',    'Pro annual',    99.00, 'yearly',   100),
  ('studio',        'Studio',        19.90, 'monthly',  345),
  ('studio-annual', 'Studio annual', 199.00,'yearly',   345),
  ('pack-100',      '100 Credits',   13.00, 'one_time', 100),
  ('pack-300',      '300 Credits',   30.00, 'one_time', 300);
