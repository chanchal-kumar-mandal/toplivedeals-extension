# TopLiveDeals Chrome Extension

Add and update Amazon India (`amazon.in`) products in the TopLiveDeals admin panel.

## Setup (one time)

1. Get this repository: click **Code → Download ZIP** and unzip it (or use `git clone`).
2. Open `chrome://extensions` in Chrome and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder that contains `manifest.json`.
4. Pin the extension to the toolbar.
5. Sign in to the TopLiveDeals admin panel and EarnKaro.

## Add a product

Close any open **Edit Product** form first.

1. Open the product page on `amazon.in`.
2. Click the extension icon. EarnKaro opens and the product link is copied.
3. Paste the link into EarnKaro, create the affiliate link and copy it.
4. In the admin panel, click **Add New Product**.
5. Click the extension icon and paste the affiliate link when asked.
6. Check all fields, then click **Save New Product**.

## Edit a product

1. In the admin panel, open **Edit Product** and keep it open.
2. Click **Verify here** to open the product on Amazon.
3. Click the extension icon. The badge shows `SAVE`.
4. Go back to the Edit Product form.
5. Click the extension icon again. The badge shows `DONE`.
6. Check the values, then click **Save Updated Product**.

If you are asked to confirm the product, compare the titles before clicking **OK**.

## If something goes wrong

| Badge | What to do |
|---|---|
| `ERR` | Check the product is available, refresh the page and try again |
| `CHK` | Read the message and check the form before saving |
| `NONE` | Capture the product from Amazon again |
| `NO` | Open an Amazon product page or the admin panel |