// ---------- Runs on the Amazon product page ----------
function readProduct() {
  const text = s => document.querySelector(s)?.textContent.trim() ?? "";
  const num = s => Number(text(s).replace(/[^\d.]/g, "")) || null;
  const img = document.querySelector("#landingImage");
  const asin = location.href.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/)?.[1] ?? null;

  // Detect coupon text (e.g. "Apply 5% coupon")
  const couponEl =
    document.querySelector('[id^="couponText"]') ||
    document.querySelector('.promoPriceBlockMessage label[for^="checkbox"]');
  const couponRaw = couponEl?.textContent.replace(/\s+/g, " ").trim() ?? "";
  const couponMatch = couponRaw.match(/Apply\s+[\d₹$%]+\s*(?:off\s*)?coupon/i);
  const coupon = couponMatch ? couponMatch[0] : (couponRaw.includes("coupon") ? couponRaw : null);

  return {
    asin,
    productUrl: asin ? `https://www.amazon.in/dp/${asin}` : null,
    breadcrumbs: [...document.querySelectorAll("#wayfinding-breadcrumbs_feature_div ul li a")]
      .map(a => a.textContent.trim()),
    title: text("#productTitle"),
    priceAfter: num(".priceToPay .a-price-whole"),
    priceBefore: num(".basisPrice .a-offscreen"),
    rating: parseFloat(text("#acrPopover .a-icon-alt")) || null,
    ratingCount: num("#acrCustomerReviewText"),
    image: img?.dataset.oldHires || img?.src || null,
    coupon
  };
}

// ---------- Detect modal mode (self-contained for executeScript) ----------
function detectAdminMode() {
  const modal =
    document.querySelector(".modal.show") ||
    document.querySelector('[role="dialog"].show') ||
    document.querySelector('[role="dialog"]') ||
    document.querySelector(".modal");
  if (!modal) return "none";
  const buttons = [...modal.querySelectorAll("button")];
  if (buttons.some(b => /Save Updated Product/i.test(b.textContent))) return "edit";
  if (buttons.some(b => /Save New Product/i.test(b.textContent))) return "add";
  return "none";
}

// ---------- Runs on your admin page (Add New Product) ----------
async function fillForm(p) {
  const modal =
    document.querySelector(".modal.show") ||
    document.querySelector('[role="dialog"].show') ||
    document.querySelector('[role="dialog"]') ||
    document.querySelector(".modal");
  const isAddModal = Boolean(modal) && [...modal.querySelectorAll("button")]
    .some(b => /Save New Product/i.test(b.textContent));
  if (!isAddModal) {
    alert("Open 'Add New Product' first, then click the extension icon.");
    return ["form not open"];
  }

  const field = name => modal.querySelector(`[name="${name}"]`);
  const link = field("affiliateLink")?.value.trim()
    || prompt(`Paste the EarnKaro link for:\n${p.title}`)?.trim();
  if (!link?.startsWith("https://")) return ["cancelled or invalid link"];

  const missing = [];
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const setValue = (el, value) => {
    const protoSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")?.set
      ?? Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (protoSetter) protoSetter.call(el, String(value));
    else el.value = String(value);
    el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  };
  const set = (name, value) => {
    const el = field(name);
    if (!el || value == null) return missing.push(name);
    setValue(el, value);
  };
  const tick = (name, wanted) => {
    const el = field(name);
    if (!el) return missing.push(name);
    if (el.checked !== wanted) el.click();
  };

  // ----- Category and subcategory -----
  const selectFor = (name, label) => field(name) ??
    [...modal.querySelectorAll("label")]
      .find(l => l.textContent.trim() === label)?.parentElement?.querySelector("select");
  const catSelect = () => selectFor("category", "Category");
  const subSelect = () => selectFor("subcategory", "Subcategory");
  const options = el => [...(el?.options ?? [])].filter(o => o.value && !o.disabled);
  const isOther = o => /^others?$/i.test(o.text.trim());

  async function pickCategory() {
    const catEl = catSelect();
    if (!catEl) return missing.push("category", "subcategory");

    const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const crumb0 = norm(p.breadcrumbs?.[0] ?? "");
    const crumb1 = norm(p.breadcrumbs?.[1] ?? "");

    const catOpts = options(catEl);
    const matchedCat = crumb0
      ? catOpts.find(o => !isOther(o) && (norm(o.text).includes(crumb0) || crumb0.includes(norm(o.text))))
      : null;

    const fallbackCat = catOpts.find(o => /^others$/i.test(o.text.trim())) ?? catOpts.find(isOther);
    const chosenCat = matchedCat ?? fallbackCat;
    if (!chosenCat) return missing.push("category");

    setValue(catEl, chosenCat.value);
    await wait(500);

    const subElNow = subSelect();
    const subOpts = options(subElNow);
    const fallbackSub = subOpts.find(o => /^other$/i.test(o.text.trim())) ?? subOpts.find(isOther);

    let chosenSub = fallbackSub;
    if (matchedCat && crumb1) {
      chosenSub =
        subOpts.find(o => !isOther(o) && (norm(o.text).includes(crumb1) || crumb1.includes(norm(o.text))))
        ?? fallbackSub;
    }

    if (!chosenSub) return missing.push("subcategory");
    setValue(subElNow, chosenSub.value);
    await wait();
    if (subSelect().value !== chosenSub.value) missing.push("subcategory");
  }

  // ----- Fill the form -----
  let slug = p.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (slug.length > 60) slug = slug.slice(0, 61).replace(/-[^-]*$/, "").slice(0, 60);
  const before = p.priceBefore ?? p.priceAfter;
  const discount = Math.round((before - p.priceAfter) / before * 100);

  set("application", "amazon");
  await pickCategory();

  set("affiliateLink", link);
  set("images", p.image);
  set("title", p.title);
  await wait();
  set("slug", slug);
  set("priceBefore", before);
  set("priceAfter", p.priceAfter);
  set("discount", discount);
  set("rating", p.rating ?? 0);
  set("ratingCount", p.ratingCount ?? 0);

  if (p.coupon) {
    const couponInput = field("couponCode")
      ?? [...modal.querySelectorAll("label")]
        .find(l => l.textContent.trim() === "Coupon Code")?.parentElement?.querySelector("input");
    if (couponInput) setValue(couponInput, p.coupon);
    else missing.push("couponCode");
  }

  tick("isActive", true);
  tick("isTopDeal", discount >= 50);

  if (missing.length) alert("Please check these fields: " + missing.join(", "));
  return missing;
}

// ---------- Runs on your admin page (Edit Product) ----------
async function updateForm(p) {
  const modal =
    document.querySelector(".modal.show") ||
    document.querySelector('[role="dialog"].show') ||
    document.querySelector('[role="dialog"]') ||
    document.querySelector(".modal");
  const isEditModal = Boolean(modal) && [...modal.querySelectorAll("button")]
    .some(b => /Save Updated Product/i.test(b.textContent));
  if (!isEditModal) {
    alert("Open 'Edit Product' first, then click the extension icon.");
    return ["form not open"];
  }

  const normLabel = s => s.replace(/\s+/g, " ").trim().toLowerCase();
  const field = name => modal.querySelector(`[name="${name}"]`);
  const inputByLabel = label => {
    const byName = field(label);
    if (byName) return byName;
    const lbl = [...modal.querySelectorAll("label")]
      .find(l => normLabel(l.textContent).includes(normLabel(label)));
    if (!lbl) return null;
    if (lbl.htmlFor) {
      const byId = modal.querySelector(`#${CSS.escape(lbl.htmlFor)}`);
      if (byId) return byId;
    }
    return (
      lbl.parentElement?.querySelector("input, textarea") ||
      lbl.closest(".form-group, .mb-3, .col, div")?.querySelector("input, textarea") ||
      null
    );
  };

  const titleEl = field("title") ?? inputByLabel("Title");
  const affiliateEl = field("affiliateLink") ?? inputByLabel("Affiliate Link");
  const currentTitle = titleEl?.value?.trim() ?? "";
  const currentLink = affiliateEl?.value?.trim() ?? "";

  if (!currentTitle) {
    alert("Title is missing in Edit Product modal.");
    return ["title"];
  }
  if (!currentLink) {
    alert("Affiliate Link is missing in Edit Product modal.");
    return ["affiliateLink"];
  }

  const missing = [];
  const setValue = (el, value) => {
    const protoSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")?.set
      ?? Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (protoSetter) protoSetter.call(el, String(value));
    else el.value = String(value);
    el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  };
  const setOnly = (name, label, value) => {
    const el = field(name) ?? inputByLabel(label);
    if (!el || value == null) return missing.push(name);
    setValue(el, value);
  };
  const tick = (name, label, wanted) => {
    let el = field(name);
    if (!el) {
      const lbl = [...modal.querySelectorAll("label")]
        .find(l => normLabel(l.textContent).includes(normLabel(label)));
      if (lbl?.htmlFor) el = modal.querySelector(`#${CSS.escape(lbl.htmlFor)}`);
      el = el || lbl?.parentElement?.querySelector('input[type="checkbox"]')
        || lbl?.closest(".form-check, .form-group, .mb-3, div")?.querySelector('input[type="checkbox"]');
    }
    if (!el) return missing.push(name);
    if (el.checked !== wanted) el.click();
  };

  const before = p.priceBefore ?? p.priceAfter;
  const discount = Math.round((before - p.priceAfter) / before * 100);

  setOnly("priceBefore", "Price Before", before);
  setOnly("priceAfter", "Price After", p.priceAfter);
  setOnly("discount", "Discount", discount);
  setOnly("rating", "Rating", p.rating ?? 0);
  setOnly("ratingCount", "Rating Count", p.ratingCount ?? 0);

  const couponEl = field("couponCode") ?? inputByLabel("Coupon Code");
  if (couponEl) {
    setValue(couponEl, p.coupon ?? "");
  } else if (p.coupon) {
    missing.push("couponCode");
  }

  tick("isTopDeal", "Top Deal", discount >= 50);
  tick("isActive", "Active", true);

  if (missing.length) alert("Please check these fields: " + missing.join(", "));
  return missing;
}

// ---------- Extension icon click ----------
const badge = (tabId, text) => chrome.action.setBadgeText({ tabId, text });
const run = async (tabId, func, args = []) =>
  (await chrome.scripting.executeScript({ target: { tabId }, func, args }))?.[0]?.result;

chrome.action.onClicked.addListener(async tab => {
  console.log("VERSION 1.5", tab.url);
  try {
    if (tab.url?.startsWith("https://www.amazon.in/")) {
      const product = await run(tab.id, readProduct);
      console.log(product);
      if (!product?.asin || !product?.title || !product?.priceAfter) return badge(tab.id, "ERR");
      const cleanUrl = product.productUrl.trim().replace(/^\[|\]$/g, "");
      product.productUrl = cleanUrl;

      await chrome.storage.local.set({ lastProduct: product });
      await run(tab.id, url => navigator.clipboard.writeText(url), [cleanUrl]);
      badge(tab.id, "OK");

      await chrome.tabs.create({ url: "https://earnkaro.com/create-earn-link" });
    } else if (/^https:\/\/(www\.)?toplivedeals\.in\/admin/.test(tab.url ?? "")) {
      const { lastProduct } = await chrome.storage.local.get("lastProduct");
      if (!lastProduct) return badge(tab.id, "NONE");

      const mode = await run(tab.id, detectAdminMode);
      if (mode === "none") {
        await run(tab.id, () => alert("Open 'Add New Product' or 'Edit Product' first, then click the extension icon."));
        return badge(tab.id, "NO");
      }

      const missing = await run(tab.id, mode === "edit" ? updateForm : fillForm, [lastProduct]);
      const list = Array.isArray(missing) ? missing : ["unexpected result"];
      console.log("Not filled:", list);
      badge(tab.id, list.length ? "CHK" : "DONE");
    } else {
      badge(tab.id, "NO");
    }
  } catch (error) {
    console.error(error);
    badge(tab.id, "ERR");
  }
});