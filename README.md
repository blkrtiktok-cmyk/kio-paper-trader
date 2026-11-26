# KIO PAPER TRADER — hosted virtual edition

**No real trading, no deposits, no exchange keys, no wallet access.** This project simulates BTC/USD and ETH/USD transactions using public Kraken OHLC (closed hourly candles only) and current ticker prices. Strategy: EMA12/EMA26 crossover, maximum 20% position, simulated fees 0.30% and slippage 0.10%, stop loss 4% and take profit 8%. Initial balance $1,000 **virtual**.

The GitHub Actions workflow runs about hourly and commits simulated account state to `data/state.json` (public). GitHub may delay scheduled tasks, and running all the time is not guaranteed. Workflow logs show every analysis. 

To view status locally: `node bot.mjs status`. To test calculations without network: `node bot.mjs selftest`. To process one cycle: `node bot.mjs once` (requires public API access).

Full tested Termux ZIP is shared separately in the ChatGPT conversation. This automated script is rules-based, **not generative AI**, and does not generate any real income. Past results do not guarantee future returns. 
