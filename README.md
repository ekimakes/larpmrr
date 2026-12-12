# LarpMRR

Print revenue screenshots you never earned.

LarpMRR makes iPhone payment-notification screenshots that look like the real thing: a lock screen full of Stripe, Shopify or Gumroad notifications, down to the glass, the spacing and the "2m ago". It is satire. It exists to make fun of the revenue screenshots people post on X, and to let you post one of your own as a joke.

**Try it: [larpmrr.com](https://larpmrr.com)**

![LarpMRR: the payment-app picker on the left, a phone full of payment notifications on the right](og.jpg)

## What it does

- **Ten payment apps, or your own.** Dodo Payments, Lemon Squeezy, RevenueCat, Stripe, Gumroad, Shopify, PayPal, Polar, Whop and Cal.com, each with its own notification wording. Or your own app, with your own name and icon.
- **Print a batch.** Choose how many notifications, the price points, the currency, and whether they arrived in the last hour, today or this week. Then hit Print money.
- **Edit every notification.** Change any name, amount, message or time by hand.
- **Hide the customer names.** Scribble, blur, pixelate or bar them, the way people do when they have customers.
- **Pick the phone.** Lock screen, Notification Centre or an expanded app stack, in dark or light, at six iPhone sizes, with your clock, date and battery.
- **Pick the wallpaper.** Use a built-in one or your own photo: upload it, drop it on the page or paste it. iPhone HEIC photos work too.
- **Do the maths.** A ledger adds up what is on screen and turns your best hour into a yearly number.
- **Write the caption.** It suggests the humble line to post with the screenshot.
- **Save it.** Download a PNG, copy the image or copy the caption. On a phone it saves through the share sheet.

## It runs in your browser

There is no build step, no server and no account. Every screenshot is drawn on a canvas on your device, and nothing you type or upload leaves it. Your settings are kept in your browser's local storage. The only outside request is for the fonts, which load from Google Fonts.

## Run it yourself

```bash
git clone https://github.com/ekimakes/larpmrr.git
cd larpmrr
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` straight from the folder works too.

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

This is a joke generator. Do not use it to mislead anyone who is making a decision with money on the line: an investor, a buyer, a lender, a customer, a platform or a tax office. That is fraud, not a flex. Every screenshot it makes is, as the header says, not legal tender.

## License

The code is under the [MIT license](LICENSE).

The app names, the app icons in `js/icon-data.js` and the wallpapers belong to their owners. They are here only so the parody looks right, and the MIT license does not cover them. LarpMRR is not affiliated with or endorsed by any of those companies. If one of them is yours and you want it removed, open an issue.
