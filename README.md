# Racing PPs demo

Import this repository into Vercel with the repository root as the project root. The `vercel.json` file selects the Flask preset and Vercel uses `app.py`. Leave the build command and output directory at their defaults. A static deployment will serve the page but return 404 at `/api/racing` and skip the sign-in gate.

Under **Settings → Environment Variables**, add these variables to the environment you’ll deploy. Use Vercel’s **Secret** type for the password and API key.

| Variable | Value |
| --- | --- |
| `DEMO_USERNAME` | The username to share with demo viewers |
| `DEMO_PASSWORD` | The shared demo password |
| `PUNTERSEDGE_API_KEY` | The PuntersEdge key for the live racing board |

Deploy or redeploy after saving the environment variables. Open the HTTPS deployment URL in a private browser window and sign in. Confirm that the page shows **Today’s Racing**. If the feed is unavailable, the app labels and displays sample race cards.

Once the URL is stable, append `?venue=lava-lanes` to the home page URL before generating the QR. On a Mac, use:

```sh
swift scripts/venue-qr.swift 'https://YOUR-DEMO-HOST/?venue=lava-lanes' /tmp/lava-lanes.png
```

Test with Wi-Fi off on the phone. The link should prompt for sign-in and open the home page with Lava Lanes selected for confirmation. Payment and printing are simulated. Order status is stored in the browser that placed the order.

For text messages, share [racingpps.com/share](https://www.racingpps.com/share). That public page and its preview image load without sign-in. The **View demo** link leads to the password-protected app.
