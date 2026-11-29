# People directory profile photos

Open the public demo at `/portal`, then select Pupils, Parents & guardians or
Staff under People. Every row displays a headshot. Select the eye-shaped **View
record** action to see a full profile, larger photograph and **Upload photograph**
(or **Change photograph**) control. Save a newly created person first, then open
View record to attach a photograph.

Fourteen bundled fictional AI-generated Black headshots are used as demo defaults:
six pupils (younger, primary-age and teenage girls/boys) and eight adults with
varied ages, hairstyles and clothing. Stable record IDs choose among suitable
portraits, with school-stage-aware choices for pupils. Portraits are still reused
across a large directory; they are not unique identities for every sample person. They do not identify the named sample
people. `photoUrl` is optional so existing browser snapshots and newly added
records receive a default without resetting the demonstration or losing edits.

Replacement files may be JPEG, PNG or WebP, up to 5 MB / 40 megapixels. Browser
canvas processing centre-crops to a 256×256 JPEG, strips metadata and bounds the
stored result. The upload control reports decode/type/size errors and preserves
the previous photograph. Restore demo photo removes only the custom photograph.

Custom photos are held in the existing browser-local demo snapshot; no photo or
person record is uploaded to Supabase. Reset demonstration restores sample data.
If localStorage is full or unavailable, a warning says changes may not survive a
refresh. Do not use confidential pupil photos in the public demo. Authenticated
private storage, consent/access/retention controls and real school photographs
remain separate production work.

Checks: `node tests/profile-photos.cjs`, `npm run typecheck`, `npm run build`.
