# LarpMRR

Print revenue screenshots you never earned.

LarpMRR makes iPhone payment-notification screenshots that look like the real thing: a lock screen full of Stripe, Shopify or Gumroad notifications, down to the glass, the spacing and the "2m ago". It is satire. It exists to make fun of the revenue screenshots people post on X, and to let you post one of your own as a joke.

**Try it: [larpmrr.com](https://larpmrr.com)**

![The LarpMRR editor with the payment app picker and a live screenshot preview](og.jpg)

## Make a screenshot

1. In **Generate**, choose a payment app, set the prices and hit **Print money**. **Undo** restores the last batch, including its caption.
2. Open **Notifications** to change a payment, reorder the list or hide names. Use **Appearance** to set the wallpaper, phone and clock.
3. Choose **Full screen** for the whole phone or **Alerts only** for a tight crop. Click the preview to enlarge it. On a phone, tap the thumbnail in the bottom bar while editing.
4. Download the PNG or copy the image. Use the shuffle and copy buttons beside the caption to pick a line for your post.

## What it does

- **Ten payment apps, or your own.** Dodo Payments, Lemon Squeezy, RevenueCat, Stripe, Gumroad, Shopify, PayPal, Polar, Whop and Cal.com, each with its own notification wording. Or your own app, with your own name and icon.
- **Print a batch.** Choose how many notifications, the price points, the currency, and whether they arrived in the last hour, today or this week. Then hit Print money.
- **Edit every notification.** Change any name, amount, message or time by hand.
- **Hide the customer names.** Scribble, blur, pixelate or bar them, the way people do when they have customers.
- **Pick the phone.** Lock screen, Notification Centre or an expanded app stack, in dark or light, at six iPhone sizes, with your clock, date and battery.
- **Set the carrier.** Choose **Appearance → Lock screen** and edit **Carrier name** under **Phone details**. Clear it to hide the name. Long names are shortened in the image to leave room for the padlock.
- **Check the screen edges.** In **Appearance → Phone details**, the two close-ups show the actual top and bottom of the phone. Change a switch or move the battery slider to return to Full screen. Changing the battery also turns on the status bar. Personal Focus shows a label between the shortcuts and a small icon beside the status clock on Expanded app and Notification Centre. The flashlight, camera and home bar are independent visual settings for the screenshot.
- **Pick the wallpaper.** Use a built-in one or your own photo: upload it, drop it on the page or paste it. iPhone HEIC photos work too.
- **Do the maths.** The ledger totals the batch in US dollars and projects the hourly average over a year.
- **Write the caption.** It suggests the humble line to post with the screenshot.
- **Save it.** Download a PNG, copy the image or copy the caption. On a phone it saves through the share sheet.

## It runs in your browser

There is no build step, no server and no account. Every screenshot is drawn on a canvas on your device, and nothing you type or upload leaves it. Your settings are kept in your browser's local storage. Fonts load from Google Fonts. If the browser cannot open an HEIC image, the editor loads a converter from jsDelivr and processes the photo locally.

## Run it yourself

```bash
git clone https://github.com/ekimakes/larpmrr.git
cd larpmrr
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` straight from the folder works too.

## Publishing changes

After editing the stylesheet, scripts or site icon, run `node scripts/version-assets.mjs` and commit the updated `index.html` with the changed files. The version in each URL comes from the file contents, so returning visitors get the matching styles and scripts. Run `node scripts/version-assets.mjs --check` to verify the links without editing the page.

With the local server running, `node scripts/test-phone.cjs` checks the phone controls across all six sizes and three layouts, both crops, PNG export and reloads. This optional test uses Chrome and the Playwright Node package.

## What is where

| File | What it holds |
|---|---|
| `index.html`, `styles.css` | The page |
| `js/data.js` | The payment apps, their notification templates, the names and the captions |
| `js/render.js` | The iOS notification renderer, drawn on a canvas |
| `js/app.js` | The controls and saving |
| `js/icons.js`, `js/icon-data.js` | The app icons |
| `js/wallpapers.js`, `js/wallpaper-thumbs.js`, `wallpapers/` | The wallpapers |

## Please don't

This is a parody tool. Never present a generated image as proof of revenue or use one to mislead an investor, buyer, lender, customer, platform or tax office.

## License

The code is under the [MIT license](LICENSE).

The app names, the app icons in `js/icon-data.js` and the wallpapers belong to their owners. They are here only so the parody looks right, and the MIT license does not cover them. LarpMRR is not affiliated with or endorsed by any of those companies. If one of them is yours and you want it removed, open an issue.
