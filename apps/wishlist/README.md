# LEGO Wishlist

Open [Wishlist in Collector](https://cmcollector.com/wishlist/) or use the hard-hat icon in Collector. Wishlist shares Collector’s sign-in and loads the **Wishlist Minifigs** and **Wishlist Sets** tabs automatically. Changes you make offline sync when you go back online. The former GitHub Pages address forwards to Collector and offers to move browser-only edits if it finds any.

Use the **Catalogue** checkboxes to filter by item type or priority. With neither type selected, Wishlist shows both types. The Add button offers a choice of item type when both are visible.

Run `npm run wishlist` from the Collector repository (Node.js 22 or newer) and open the [local app](http://127.0.0.1:4177/) for catalogue lookups. Run `npm run test:wishlist` to test the local server and spreadsheet sync.

Minifigs uses BrickLink IDs. Sets uses LEGO set numbers, including an optional variant suffix. Enter an ID and press Enter or select **Get details**, then review the fields and save. You can also enter details manually. Use the filters to find wanted, priority, acquired, scrapped, or too-expensive entries.

The local server reads `.env.bricklink` and `.env.brickset` from the Wishlist folder and the Collector repository root. Set lookup matches the number and variant against the local `brickset-catalog.jsonl` snapshot, following the 0937 Inventory workflow. It tries the Brickset API for numbers absent from the snapshot.

The local Minifigs editor uses the BrickLink average sold price for the last six months in EUR. It prefers new sales and checks used sales when there are no new sales. To carry refreshed prices to Collector, save the local entries, export your wishlist, and import that export on the hosted app. Import merges newer BrickLink prices into entries with the same ID.

**Import from BrickLink** opens the code pill in Add Minifig. The hosted app uses the existing signed-in CMCollector importer, which accepts Star Wars BrickLink IDs. Sign into CMCollector in the same browser and allow the lookup popup. The local app handles BrickLink IDs across themes with the existing server configuration.

Minifig lookups use BrickLink's primary catalogue category as the theme. Use **Get BrickLink theme** when editing an existing minifig locally. Export and import merges newer BrickLink themes into matching hosted entries. The sidebar lists the distinct themes in the current section, and selecting multiple tags shows items in any selected theme.

The optional, git-ignored `wishlist-seed.json` contains the original import from the visible Minifigs and Sets tabs and can still seed the local server. The hosted app keeps one row per item in the two Wishlist tabs. Edits update the existing row and removals delete it. When Wishlist opens an older tab with a Change column, it converts the saved history into current item rows.
## Refresh the BrickLink catalogue from Edge

1. Open `edge://extensions` in the Edge profile you use for BrickLink and enable **Developer mode**.
2. Select **Load unpacked** and choose the [edge-extension](edge-extension/) directory in this checkout.
3. Sign in to [BrickLink](https://www.bricklink.com/) in that profile and reload [Wishlist](https://cmcollector.com/wishlist/).
4. Open **Add minifig → All → Update**. The extension requests the tab-delimited export using your existing BrickLink session. Collector imports its ID, name and theme fields into Firebase.
