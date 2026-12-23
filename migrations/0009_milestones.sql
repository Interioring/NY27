-- A studio's own numbers on its greeting (the user's request, 22 Dec 2026): "148 homes finished",
-- "12 years of design". JSON, checked on the way in and out by shared/milestones.ts:
--   {"items":[{"value":"148","label":"Homes finished"}, …up to four],"note":"Hyderabad · Since 2014"}
-- Only a business's greeting in the film made of them (look 'sky:milestones') has any.
ALTER TABLE greetings ADD COLUMN milestones TEXT;
