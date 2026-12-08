import type { DeliveryMethod } from "../types";

/** Same defaults as the backend, for APIs that don't send checkout options yet. */
export const DEFAULT_DELIVERY: DeliveryMethod[] = [
  { id: "delivery", label: "Delivery", price: 0, requiresAddress: true },
  { id: "pickup", label: "Collect in store", price: 0, requiresAddress: false },
];
