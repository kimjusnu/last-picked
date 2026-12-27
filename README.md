# Last Picked

A digital fundraising system for PetFinder.my. A pet brand pays when the family of an adopted pet uses its voucher, and rescuers share the money. The harder a pet was to place, the bigger its rescuer's share. This is an entry for the Kaggle hackathon "PetFinder.my - AI Fur Good".

Try it at https://last-picked.pages.dev

## Run it

You need Node.js 24 or newer.

```bash
npm install
npm run build
npm start        # http://127.0.0.1:8787
npm test         # money rules, and the same answers as the notebook
```

To run it as a Cloudflare Pages site on your own machine:

```bash
npx wrangler d1 execute last-picked --local --file server/schema.sql
npx wrangler pages dev
```

To deploy your own copy, create a D1 database, run `server/schema.sql` in it and put its id in `wrangler.jsonc`.

The demo stays inside a free plan. It starts at most 30 demos a minute and 250 a day for everyone together, and 20 a day for one visitor. It does not keep addresses, only two bytes of a hash. Each demo ends after two years of play.

## Where things are

| Path | What it does |
|---|---|
| `shared/model.json` | The logistic regression and area averages, exported by the notebook (16 KB) |
| `shared/model.ts` | Chance of a home within 90 days, and the share of a pet |
| `shared/promise.ts` | Next month's adoptions, and how many customers a brand can be guaranteed |
| `shared/rules.ts` | Voucher prices, who may use one, and how a pool is split |
| `server/payout.ts` | Closes a month: bills a family's first voucher only after it says yes, then pays once |
| `server/shop.ts` | Vouchers for families and for visitors, and the 30-day question |
| `src/` | The four pages, in React and MUI |
| `notebook/` | How the model and the forecast were built and tested. It needs the competition data, so run it [on Kaggle](https://www.kaggle.com/code/junsukim4621/last-picked-a-fairer-share-for-rescuers) |

## What is simulated

All pets, families and rescuers, the shop's sign-in, the voucher at the till, messages and bank transfers. No brand has signed up and no money moves. The model, the forecast, the pool, the payout rules and the database are real.

The model was trained on PetFinder.my's Adoption Prediction data, published on Kaggle. Credit: PetFinder.my. The app contains none of those listings, only the fitted model.

## License

Code: MIT. Text: CC BY 4.0.
