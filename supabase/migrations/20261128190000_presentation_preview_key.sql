-- Presentation previews (the home page card images) move to S3. The row keeps
-- only the object key; see lib/presentationPreviews.ts.
--
-- preview_image (an inline data URL) stays for now as the fallback for rows
-- not yet moved. The preview route clears it when it sets a key, and
-- scripts/slimPresentations.ts moves the rest. Drop it once that has run in
-- every environment.
alter table presentations add column if not exists preview_key text;
