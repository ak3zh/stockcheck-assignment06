export default {
	// Same fictional catalogue, rules and messages as the code-based version (Assignment 06).
	catalogue: [
		{ sku: "A100", name: "A4 paper pack", stock: 40, reorderLevel: 10, active: true },
		{ sku: "B200", name: "Blue pens, box of 10", stock: 6, reorderLevel: 8, active: true },
		{ sku: "C300", name: "Stapler", stock: 12, reorderLevel: 3, active: true },
		{ sku: "D400", name: "Toner cartridge", stock: 0, reorderLevel: 2, active: true },
		{ sku: "E500", name: "Ring binder (old model)", stock: 25, reorderLevel: 5, active: false }
	],
	MAX_QUANTITY: 50,
	messages: {
		EMPTY_SKU: "Enter an item code.",
		INVALID_SKU_FORMAT: "Item code must be one letter and three digits, for example A100.",
		EMPTY_QUANTITY: "Enter a quantity.",
		INVALID_QUANTITY: "Quantity must be a whole number from 1 to 50.",
		UNKNOWN_SKU: "No item with this code in the catalogue.",
		DISCONTINUED: "This item is discontinued and cannot be picked.",
		INSUFFICIENT_STOCK: "Not enough stock for this request."
	},
	// Input validation
	validate (rawSku, rawQty) {
		const errors = {};
		const sku = String(rawSku || "").trim().toUpperCase();
		const qtyText = String(rawQty || "").trim();
		if (sku === "") { errors.sku = "EMPTY_SKU"; }
		else if (!/^[A-Z][0-9]{3}$/.test(sku)) { errors.sku = "INVALID_SKU_FORMAT"; }
		let quantity = null;
		if (qtyText === "") { errors.quantity = "EMPTY_QUANTITY"; }
		else if (!/^[0-9]+$/.test(qtyText)) { errors.quantity = "INVALID_QUANTITY"; }
		else {
			quantity = Number(qtyText);
			if (quantity < 1 || quantity > this.MAX_QUANTITY) { errors.quantity = "INVALID_QUANTITY"; quantity = null; }
		}
		return Object.keys(errors).length ? { ok: false, errors } : { ok: true, sku, quantity };
	},
	// Core rule: never changes the catalogue
	checkPick (sku, quantity) {
		const item = this.catalogue.find(i => i.sku === sku);
		if (!item) { return { decision: "REJECTED", reason: "UNKNOWN_SKU" }; }
		if (!item.active) { return { decision: "REJECTED", reason: "DISCONTINUED" }; }
		if (quantity > item.stock) { return { decision: "REJECTED", reason: "INSUFFICIENT_STOCK", stock: item.stock }; }
		const remaining = item.stock - quantity;
		return { decision: "APPROVED", reason: remaining <= item.reorderLevel ? "LOW_STOCK" : "OK", name: item.name, stock: item.stock, remaining, reorderLevel: item.reorderLevel };
	},
	// Output for the Text widget
	run () {
		const v = this.validate(InputSku.text, InputQty.text);
		let title, lines;
		if (!v.ok) {
			title = "Check the input";
			lines = Object.values(v.errors).map(c => c + ": " + this.messages[c]);
		} else {
			const r = this.checkPick(v.sku, v.quantity);
			if (r.decision === "REJECTED") {
				title = "REJECTED";
				lines = [r.reason + ": " + this.messages[r.reason]];
				if (r.reason === "INSUFFICIENT_STOCK") { lines.push("Requested " + v.quantity + ", in stock " + r.stock + "."); }
			} else {
				title = "APPROVED";
				lines = [v.sku + " " + r.name + ": " + v.quantity + " of " + r.stock + " can be picked.", "Remaining after pick: " + r.remaining + "."];
				if (r.reason === "LOW_STOCK") { lines.push("LOW_STOCK: remaining " + r.remaining + " is at or below the reorder level " + r.reorderLevel + ". Reorder soon."); }
				lines.push("This is a check only; the stock table is not changed.");
			}
		}
		return storeValue("result", { title: title, text: title + "\n" + lines.map(l => "• " + l).join("\n") }, false);
	}
}
