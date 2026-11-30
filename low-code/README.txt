Appsmith cloud (free plan), application "StockCheck low-code" in the author's workspace (private, sign-in required).
Widgets: InputSku (label Item code), InputQty (label Quantity), ButtonCheck (onClick {{StockLogic.run()}}),
TextResult (text {{appsmith.store.result ? appsmith.store.result.text : "..."}}), TableStock (data {{StockLogic.catalogue}}).
StockLogic.js is a copy of the JS Object as deployed.
