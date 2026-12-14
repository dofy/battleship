# Battleship artwork

The four original images below were made with Codex’s built-in image generation tool and encoded as WebP for the game. The prompts are recorded here for future art changes.

The portrait layout uses its own composition so that the ship stays visible above the menu. The ship sprites share one transparent atlas. If the atlas layout changes, update the crop rectangles in [ShipArtwork.tsx](../src/components/ShipArtwork.tsx) and check both orientations of all five ships. The [insignia and wordmarks](../src/components/Insignia.tsx) are SVG. The browser synthesizes the [sound effects](../src/lib/sound.ts) after player interaction.

## [Landscape lobby](../public/art/dusk.webp)

```text
Use case: stylized-concept
Asset type: Full bleed panoramic 16:9 original video game main menu background painting, 2048x1152 landscape. Only the artwork, absolutely no words or UI.
An awe-inspiring immense fictional vintage steel battleship ploughing through a rough northern ocean at stormy dusk. Low cinematic waterline three-quarter view, her enormous angular bow on the center-right (x=60%, y=54%) jutting towards the viewer and to the LEFT, stern receding out towards the right edge. The ship dominates the RIGHT 56% of the entire image. Intricate tiered bridge and mast around x=74%, top of mast y=12%. A few warm portholes. Brilliant breaking spray and sheets of turquoise-white foam peel off the bow. Choppy deep petrol-blue dark foreground waves, flecks of luminous spindrift and a few streaks of orange embers blowing low over the water. A narrow burst of warm copper sunset breaks through billowing blue-gray storm clouds behind the bow, side-lighting the steel, long dramatic diagonal rays of light. Heavy smoke trailing to top right. A tiny distant escort silhouette and orange glimmer on far right horizon. A pair of tiny dark prop-plane silhouettes high in the bright sky to the left of the mast for scale.
Style: exquisite AAA naval strategy game key art, cinematic realistic maritime digital painting, crisp intricate brushwork, striking depth and contrast, silver steel-blue atmospheric haze against inky Prussian blue shadows with selective warm amber-orange light. Epic, dramatic, beautiful and legible, not flat, not a photograph.
CRITICAL COMPOSITION: Leave entire left 39% as dark quiet negative space of deep navy shadowed thunderhead, mist, rain and dark water, continuous with rest of image, no objects or highlights there. All bright light, ships, sky drama from center to right. Natural vignette with shadowed top and bottom. No type, no logos, no symbols, no badges, no borders, no modern elements, no people, no recognizable national flags.
```

## [Portrait lobby](../public/art/dusk-portrait.webp)

```text
Use case: precise-object-edit
Asset: portrait mobile 9:19.5 wallpaper for a game menu, only artwork. Recompose the reference painting for a very tall phone. Preserve the exact ship, lighting, sky, sea style, warm amber and stormy Prussian blue colors. Make the ship a little more distant and entirely in the TOP HALF with the bow coming from the right toward the center-left of the frame. Mast top at 8% from top. The bottom of the ship where it meets the sea must be at 38% from top, with white bow spray ending at 44% from top. Keep the bright sky behind it. Extend the foreground down into very dark and quiet navy water all the way to the bottom, so the bottom 55% is shadowy water with only a very subtle wave pattern in it. A couple of embers. Strong cinematic vignette. No type or UI or borders of any kind.
```

## [Ocean surface](../public/art/sea.webp)

```text
Use case: stylized-concept
Asset type: square full-bleed texture of dark blue ocean water, used behind a game grid. An uninterrupted directly overhead aerial view straight down at the surface of a vast very dark Prussian blue sea from high up, looking down at a kilometer of water. Subdued slate blue color with slight petrol teal nuances, subtle repeating rolling swells and rippled dark water texture, occasional broken tiny silver foam crests. Cinematic realistic digital painting. Nighttime, low contrast, almost uniformly dark yet with just enough faint moonlight on wavelets to reveal the beautiful detail. All edges of image filled with same water, even lighting. Strictly no horizon, land, ships, boats, people, sky, reflections of sun, symbols, lettering, grids or UI.
```

## [Fleet sprite sheet](../public/art/fleet.webp)

```text
Use case: stylized-concept
Asset: transparent sprite sheet for a naval board game. Wide 3:2 landscape canvas. EXACTLY FIVE separate game pieces, each a different fictional stylized vintage naval miniature, seen in true orthographic top-down plan view looking straight down from directly above. All have the bow pointing to the RIGHT and perfectly horizontal centerlines. They are aligned in five equally spaced rows like ruled paper. All centered on the same vertical axis.
Row 1, at 10% image height, spanning 90% width: a large flat-top carrier, painted slate-blue with a long cream dashed runway and ochre safety stripes, tiny parked silver propeller planes near left end, a little bridge on one edge.
Row 2, at 30% height spanning 73% width: a broad majestic heavy battleship, warm teak deck and silver-gray raised circular structures.
Row 3, at 50% height spanning 57% width: a sleeker dark blue cruiser with two ochre funnels and a long light blue deck.
Row 4, at 70% height spanning 56% width: slim silver-gray angular destroyer with bold white recognition chevrons and a brick red stripe on the aft deck.
Row 5, at 90% height spanning 36% width: a short streamlined dark charcoal steel submarine, rounded ends, stubby fins and small conning tower with yellow safety band.
Style: premium hand painted high-contrast strategy game inventory sprites, tangible dimensional miniatures, exquisite detailing with clean beveled contours, strong pale silver highlights along hull rims for visibility over dark water, subtly weathered naval steel, warm sunlight from top left, subtle ambient occlusion, readable at small sizes. No perspective whatsoever. Every deck shape must be visible symmetrically from above. Each row's ship is no more than 14% of canvas height, clear transparent gaps between rows. Keep every ship completely inside the canvas with margin on all four sides.
Background must be fully transparent, isolated cutouts for game development. Absolutely no water, ocean, wakes, ground shadows, frame, rules, grid, text, numbers, labels, country insignia or other graphics.
```
