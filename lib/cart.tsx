"use client";

import { useState, useEffect, useCallback, createContext, useContext } from "react";
import type { Product } from "@/lib/types";
import { trackEvent } from "@/lib/analytics";

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  image_url: string | null;
  quantity: number;
  giftNote?: string;
  personalization?: string;
  customizationImageUrl?: string;
  fulfillmentPayload?: Record<string, unknown>;
  giftWrapping?: boolean;
  giftWrappingStyle?: "classic" | "premium" | "luxury";
  selectedColor?: string;
  selectedSize?: string;
}

interface CartContextType {
  items: CartItem[];
  addItem: (product: Product, quantity?: number, options?: Partial<Pick<CartItem, "giftNote" | "personalization" | "customizationImageUrl" | "fulfillmentPayload" | "giftWrapping" | "giftWrappingStyle" | "selectedColor" | "selectedSize">>) => void;
  removeItem: (productId: string, selectedColor?: string, selectedSize?: string) => void;
  updateQuantity: (productId: string, quantity: number, selectedColor?: string, selectedSize?: string) => void;
  clearCart: () => void;
  subtotal: number;
  itemCount: number;
}

const CartContext = createContext<CartContextType | null>(null);

const CART_KEY = "touchgift_cart";

function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCart(items: CartItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CART_KEY, JSON.stringify(items));
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setItems(loadCart());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) saveCart(items);
  }, [items, mounted]);

  const addItem = useCallback(
    (product: Product, quantity = 1, options?: Partial<Pick<CartItem, "giftNote" | "personalization" | "customizationImageUrl" | "fulfillmentPayload" | "giftWrapping" | "giftWrappingStyle" | "selectedColor" | "selectedSize">>) => {
      // Calculate effective price: size variant override > color variant override > sale price > regular price
      let effectivePrice = product.sale_price ?? product.price;
      if (options?.selectedSize && product.size_variants?.length) {
        const sizeVariant = product.size_variants.find(v => v.name === options.selectedSize);
        if (sizeVariant?.priceOverride != null) {
          effectivePrice = sizeVariant.priceOverride;
        }
      } else if (options?.selectedColor && product.color_variants?.length) {
        const colorVariant = product.color_variants.find(v => v.name === options.selectedColor);
        if (colorVariant?.priceOverride != null) {
          effectivePrice = colorVariant.priceOverride;
        }
      }

      trackEvent({
        event_type: "cart_add",
        target_type: "product",
        target_id: product.id,
        label: product.name,
        metadata: { quantity, price: effectivePrice },
      });

      setItems((prev) => {
        const existing = prev.find((i) => i.productId === product.id && i.selectedColor === options?.selectedColor && i.selectedSize === options?.selectedSize);
        if (existing) {
          return prev.map((i) =>
            i.productId === product.id && i.selectedColor === options?.selectedColor && i.selectedSize === options?.selectedSize
              ? { ...i, quantity: i.quantity + quantity }
              : i
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            price: effectivePrice,
            image_url: product.image_url,
            quantity,
            giftNote: options?.giftNote,
            personalization: options?.personalization,
            customizationImageUrl: options?.customizationImageUrl,
            fulfillmentPayload: options?.fulfillmentPayload,
            giftWrapping: options?.giftWrapping,
            giftWrappingStyle: options?.giftWrappingStyle,
            selectedColor: options?.selectedColor,
            selectedSize: options?.selectedSize,
          },
        ];
      });
    },
    []
  );

  const matchesVariant = (
    item: CartItem,
    productId: string,
    selectedColor?: string,
    selectedSize?: string
  ) =>
    item.productId === productId &&
    (selectedColor === undefined ? true : item.selectedColor === selectedColor) &&
    (selectedSize === undefined ? true : item.selectedSize === selectedSize);

  const removeItem = useCallback(
    (productId: string, selectedColor?: string, selectedSize?: string) => {
      setItems((prev) =>
        prev.filter((i) => !matchesVariant(i, productId, selectedColor, selectedSize))
      );
    },
    []
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number, selectedColor?: string, selectedSize?: string) => {
      if (quantity < 1) return;
      setItems((prev) =>
        prev.map((i) =>
          matchesVariant(i, productId, selectedColor, selectedSize) ? { ...i, quantity } : i
        )
      );
    },
    []
  );

  const clearCart = useCallback(() => setItems([]), []);

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, subtotal, itemCount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
