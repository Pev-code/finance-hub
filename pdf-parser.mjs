// WIO Bank PDF statement parser
// Extracts transactions from WIO's PDF format into the same row format as the CSV import.
// Each row: { Date, Amount, "Ref. number", Description, "Transaction type", "Account type" }

export async function parsePDF(arrayBuffer) {
  var pdfjsLib = await import("./lib/pdf.min.mjs");
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("./lib/pdf.worker.min.mjs", import.meta.url).href;

  var doc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  var rows = [];
  var currentAcctType = "";
  var currentCurrency = "";
  var dateRe = /^(\d{2})\/(\d{2})\/(\d{4})$/;

  for (var p = 1; p <= doc.numPages; p++) {
    var page = await doc.getPage(p);
    var content = await page.getTextContent();
    var items = content.items.filter(function (it) { return it.str && it.str.trim(); });

    // Build lines by grouping text items at the same Y position (within 3px)
    var lines = buildLines(items);

    // Check every line for account type headers
    for (var li = 0; li < lines.length; li++) {
      var lt = lines[li].text;
      if (lt.indexOf("JOINT CURRENT ACCOUNT") >= 0) currentAcctType = "Joint Current";
      else if (lt.indexOf("CURRENT ACCOUNT") >= 0 && lt.indexOf("JOINT") < 0) currentAcctType = "Current";
      else if (lt.indexOf("REGULAR SAVINGS") >= 0) currentAcctType = "Savings";
      else if (lt.indexOf("FIXED DEPOSIT") >= 0) currentAcctType = "Fixed Deposit";

      // Currency from the header line (e.g. "Pedro Eguidazu Vinado AED 3%")
      if (lt.indexOf("ACCOUNT HOLDER") >= 0 || (li < 10 && /\b(AED|USD|EUR)\b/.test(lt))) {
        var cm = lt.match(/\b(AED|USD|EUR)\b/);
        if (cm) currentCurrency = cm[1];
      }
    }

    // Only import Current and Joint Current AED accounts
    if (currentCurrency !== "AED") continue;
    if (currentAcctType !== "Current" && currentAcctType !== "Joint Current") continue;

    // Find transaction rows: lines where the first item matches DD/MM/YYYY
    for (var j = 0; j < lines.length; j++) {
      var ln = lines[j];
      if (ln.items.length < 4) continue; // date + ref + desc + amount minimum (balance makes 5)

      var dateStr = ln.items[0].str.trim();
      var m = dateStr.match(dateRe);
      if (!m) continue;

      var date = m[3] + "-" + m[2] + "-" + m[1]; // YYYY-MM-DD

      // Columns are always: Date | Ref. Number | Description | Amount (Incl. VAT) | Balance
      // Items are sorted left-to-right. The last two numeric items are amount and balance.
      var rest = ln.items.slice(1);

      // Find the two rightmost numeric values
      var nums = [];
      for (var k = rest.length - 1; k >= 0; k--) {
        var val = rest[k].str.trim().replace(/,/g, "");
        if (/^-?[\d]+\.?\d*$/.test(val)) {
          nums.unshift({ idx: k, val: val });
          if (nums.length >= 2) break;
        }
      }
      if (nums.length < 2) continue; // need amount + balance

      // amount = first of the two (leftmost), balance = second (rightmost)
      var amount = nums[0].val;

      // Everything between date and the numbers is ref + description
      var textParts = [];
      for (var k2 = 0; k2 < rest.length; k2++) {
        if (k2 === nums[0].idx || k2 === nums[1].idx) continue;
        textParts.push(rest[k2].str.trim());
      }

      var ref = "";
      var desc = "";
      if (textParts.length >= 1 && /^[A-Z]\d{5,}/.test(textParts[0])) {
        ref = textParts[0];
        desc = textParts.slice(1).join(" ");
      } else {
        desc = textParts.join(" ");
      }

      // Transaction type heuristic
      var txType = "";
      var dl = desc.toLowerCase();
      if (dl.indexOf("salary") >= 0) txType = "Salary Credit";
      else if (dl.indexOf("interest") >= 0) txType = "Interest";
      else if (dl.indexOf("cashback") >= 0) txType = "Cashback";
      else if (dl.indexOf("fee") >= 0) txType = "Fees";
      else if (parseFloat(amount) > 0) txType = "Credit";
      else txType = "Debit";

      rows.push({
        "Date": date,
        "Amount": amount,
        "Ref. number": ref,
        "Description": desc,
        "Transaction type": txType,
        "Account type": currentAcctType
      });
    }
  }

  return rows;
}

function buildLines(items) {
  // Group items by Y position (within 3px tolerance)
  var buckets = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var y = Math.round(it.transform[5]);
    var x = Math.round(it.transform[4]);
    var placed = false;
    for (var b = 0; b < buckets.length; b++) {
      if (Math.abs(y - buckets[b].y) < 4) {
        buckets[b].items.push({ x: x, str: it.str });
        placed = true;
        break;
      }
    }
    if (!placed) {
      buckets.push({ y: y, items: [{ x: x, str: it.str }] });
    }
  }
  // Sort each bucket left-to-right, then sort buckets top-to-bottom
  buckets.forEach(function (b) { b.items.sort(function (a, c) { return a.x - c.x; }); });
  buckets.sort(function (a, b) { return b.y - a.y; }); // higher Y = higher on page
  return buckets.map(function (b) {
    return {
      items: b.items,
      text: b.items.map(function (it) { return it.str.trim(); }).join(" ")
    };
  });
}
