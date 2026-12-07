export const POOL_DRAFT_STORAGE_KEY = "touchgift_pool_wizard_draft";

export interface PoolSelectedItem {
  id?: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
}

export interface PoolVoteOption {
  name: string;
  price: number;
  imageUrl: string;
  description: string;
}

export interface PoolDraftState {
  step: number;
  recipientName: string;
  recipientPhoto: string;
  occasion: string;
  customOccasion: string;
  surpriseMode: boolean;
  isPollMode: boolean;
  selectedItems: PoolSelectedItem[];
  giftName: string;
  giftPrice: number;
  giftImageUrl: string;
  giftProductId: string;
  aiQuery: string;
  pollOptions: PoolVoteOption[];
  title: string;
  description: string;
  targetAmount: number;
  minContribution: number;
  deadline: string;
  overTargetBehaviour: "wallet_credit" | "gift_upgrade";
  privacyMode: "named" | "anonymous";
  ghostModeAllowed: boolean;
  voiceMessageUrl: string;
}

export function createDefaultPoolDraft(): PoolDraftState {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return {
    step: 1,
    recipientName: "",
    recipientPhoto: "",
    occasion: "",
    customOccasion: "",
    surpriseMode: true,
    isPollMode: false,
    selectedItems: [],
    giftName: "",
    giftPrice: 0,
    giftImageUrl: "",
    giftProductId: "",
    aiQuery: "",
    pollOptions: [
      { name: "", price: 0, imageUrl: "", description: "" },
      { name: "", price: 0, imageUrl: "", description: "" },
    ],
    title: "",
    description: "",
    targetAmount: 0,
    minContribution: 200,
    deadline: d.toISOString().split("T")[0],
    overTargetBehaviour: "wallet_credit",
    privacyMode: "named",
    ghostModeAllowed: true,
    voiceMessageUrl: "",
  };
}

export function loadPoolDraft(): PoolDraftState {
  if (typeof window === "undefined") return createDefaultPoolDraft();
  try {
    const raw = sessionStorage.getItem(POOL_DRAFT_STORAGE_KEY);
    if (!raw) return createDefaultPoolDraft();
    const parsed = JSON.parse(raw) as Partial<PoolDraftState>;
    return {
      ...createDefaultPoolDraft(),
      ...parsed,
      selectedItems: Array.isArray(parsed.selectedItems) ? parsed.selectedItems : [],
      pollOptions:
        Array.isArray(parsed.pollOptions) && parsed.pollOptions.length >= 2
          ? parsed.pollOptions
          : createDefaultPoolDraft().pollOptions,
    };
  } catch {
    return createDefaultPoolDraft();
  }
}

export function savePoolDraft(draft: PoolDraftState): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(POOL_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {}
}

export function clearPoolDraft(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(POOL_DRAFT_STORAGE_KEY);
  } catch {}
}

export function deriveGiftSummary(items: PoolSelectedItem[]): {
  giftName: string;
  giftPrice: number;
  giftImageUrl: string;
  giftProductId: string;
} {
  if (!items.length) {
    return { giftName: "", giftPrice: 0, giftImageUrl: "", giftProductId: "" };
  }
  const total = items.reduce((s, i) => s + Number(i.price) * Number(i.quantity || 1), 0);
  const first = items[0];
  const label =
    items.length === 1
      ? `${first.quantity > 1 ? `${first.quantity}× ` : ""}${first.name}`
      : `${first.name} + ${items.length - 1} more item${items.length - 1 > 1 ? "s" : ""}`;
  return {
    giftName: label,
    giftPrice: total,
    giftImageUrl: items.find((i) => i.imageUrl)?.imageUrl || "",
    giftProductId: first.id || "",
  };
}

/**
 * Adds or updates a shop product inside the in-progress Pool Draft (either bundle list or poll option N).
 */
export function addProductToPoolDraft(
  target: string,
  product: { id?: string; name: string; price: number; imageUrl: string; description?: string }
): PoolDraftState {
  const draft = loadPoolDraft();

  if (target.startsWith("poll-")) {
    const idx = Number(target.replace("poll-", ""));
    if (!Number.isNaN(idx) && idx >= 0 && idx < 4) {
      const nextOpts = [...draft.pollOptions];
      while (nextOpts.length <= idx) {
        nextOpts.push({ name: "", price: 0, imageUrl: "", description: "" });
      }
      nextOpts[idx] = {
        name: product.name,
        price: Number(product.price),
        imageUrl: product.imageUrl || "",
        description: product.description || "",
      };
      const maxPrice = Math.max(...nextOpts.map((o) => Number(o.price) || 0));
      const next: PoolDraftState = {
        ...draft,
        step: 2,
        isPollMode: true,
        pollOptions: nextOpts,
        targetAmount: maxPrice > 0 ? maxPrice : draft.targetAmount,
      };
      savePoolDraft(next);
      return next;
    }
  }

  // Bundle / single-gift mode
  const existingIdx = draft.selectedItems.findIndex(
    (item) => (product.id && item.id === product.id) || item.name === product.name
  );
  const nextItems =
    existingIdx >= 0
      ? draft.selectedItems.map((item, i) =>
          i === existingIdx ? { ...item, quantity: item.quantity + 1 } : item
        )
      : [
          ...draft.selectedItems,
          {
            id: product.id,
            name: product.name,
            price: Number(product.price),
            quantity: 1,
            imageUrl: product.imageUrl || "",
          },
        ];

  const summary = deriveGiftSummary(nextItems);
  const next: PoolDraftState = {
    ...draft,
    step: 2,
    isPollMode: false,
    selectedItems: nextItems,
    ...summary,
    targetAmount: summary.giftPrice,
  };
  savePoolDraft(next);
  return next;
}
