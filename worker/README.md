# kvl-watch

Checks an event PIN and returns a signed video link that lasts 12 hours. The watch page (`live.html`) calls it.

## Set up, in this order

1. Cloudflare dashboard > Workers & Pages > Create > import the `KVL` repository.
   Name: `kvl-watch`. Root directory: `worker`. Leave the deploy command as `npx wrangler deploy`.
2. In the Worker: Settings > Variables & Secrets. Add two entries of type **Secret**:
   - `VIDEO_ID`: the video's ID from the Stream dashboard
   - `EVENT_PIN`: a new PIN of at least 8 digits
3. Put the Worker's `workers.dev` address in `data-api` on the form in `live.html`, publish, and check the video plays.
4. Only then, turn on **Require signed URLs** for the video in Stream. Until this is on, the old public link still works.

## New event

Change both secrets, then the names, date and `data-start` in `live.html`.
Every new video needs **Require signed URLs** too, or its plain link will be public.

Test with `node --test`.
