# Cafe Demo

An ordering app for cafes and bakeries, in the style of a Telegram Mini App. The guest picks dishes and places an order. The manager receives it in Telegram and moves it along with buttons: accepted, cooking, ready, cancelled.

<img src="docs/screen.png" alt="Home screen" width="320">

The interface is in Russian and Uzbek. The cafe, menu and prices are made up.

## Run it

Node.js 20 or newer. There are no dependencies to install.

```
npm start
```

Open http://localhost:3200/app/. Without a Telegram token, orders are printed in the console.

To receive orders in Telegram, copy `.env.example` to `.env` and set `BOT_TOKEN`, `MANAGER_CHAT_ID` and `MANAGER_LANG`. Use a separate bot: the local server removes the bot's webhook.

## How it works

- Prices are always recalculated on the server. Prices sent by the browser are ignored.
- Telegram user data is verified, and orders are rate-limited.
- Only the manager's chat can change an order's status.
- The name, menu, prices and contacts live in one file, `public/data.js`.
- `/app/?startapp=t7` opens the menu for table 7, so it can go on a QR code.

Run the tests with `npm test`.

## Demo limits

Duplicate-order protection is kept in memory and resets on restart. Outside Telegram, the order status in the browser is simulated.

## License

The code is published for viewing. To use it in your own project, [write to us](https://t.me/izzy_admin).

