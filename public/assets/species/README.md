# Pet sprite assets

Naming scheme: `{species-id}_{state}.png` (or `.svg` while placeholders).

- Species ids: `bluebird`, `lion`, `dragon`, `dog`, `cat`
  (must match `src/lib/game/species.ts`)
- States: `idle`, `happy`, `hungry`

Examples: `bluebird_idle.png`, `dog_happy.png`, `cat_hungry.png`

The `PetSprite` component falls back automatically:
requested state → `{species}_idle` → `placeholder.svg`,
so the app runs cleanly before real art exists.

Art direction: cute, rounded, big-eyed creatures (Neopets-style appealing
proportions, not realistic anatomy). Final art is AI-generated externally
and dropped in here as static files — no runtime generation.

Production note: sprites can also live in the Supabase Storage `sprites`
bucket (public read) so art can be swapped without a redeploy; `pets.sprite_url`
overrides the local convention when set.
