# Metric Drift

[Open the decision lab](https://geodelab.github.io/metric-drift/)

Would you release a marketing campaign at $1,500 in sales? Five payment events add up to $1,950, but only $1,000 counts as settled net revenue. A refund changes sign ($400 difference), a pending payment adds $150, and a duplicate contributes $400.

## Try it in a minute

1. Run the simulation. Compare the raw sum with the net sales policy.
2. Select **Test first flip** and **Test just above** to explore where decisions diverge.
3. Click **Run live AI**. The browser asks a small language model the same threshold question twice. Compare its answers with exact integer arithmetic. A model can get either comparison wrong even with clean data. No payments or other business actions execute.
4. Show exceptions, switch to a clean feed, or export the audit as JSON. The export includes event IDs and any completed model answers.

## Data contract

Simple unquoted CSV with id,status,cents header. IDs use letters, digits, underscores or hyphens. Values are nonnegative integer USD cents. Each refund is a separate positive event that gets subtracted. Pending rows are excluded. Identical repeats count once. Conflicting IDs stop processing. This demonstrates a specific contract, not bank reconciliation.

## Inference and privacy

The optional model uses [FLAN-T5 Small](https://huggingface.co/Xenova/flan-t5-small) q8 through Transformers.js 3.8.1 and WebAssembly. The first run needs roughly 120 MB from jsDelivr and Hugging Face. Downloads reveal normal network metadata to those hosts. Only the two totals and target enter the model prompts, locally. Use synthetic data. Static hosting requires no API keys, paid inference or backend. The rule replay works without the model.

## Run and test

Serve docs/ with any static HTTP server. Run node test.cjs. For the browser test install Playwright locally, have Chrome available, and run node browser-test.mjs. The test verifies GET-only traffic, two outputs, stale result clearing, and offline inference after loading. Deploy the contents of docs/ at the site root for AWS Amplify or serve main /docs on GitHub Pages.
