import type {
  PricingBreakdownItem,
  PricingEstimateResult,
  QuotationPricingRule,
} from '@/types/database';

export function calculatePricingEstimate(
  rule: QuotationPricingRule | null | undefined,
  answers: Record<string, unknown>
): PricingEstimateResult | null {
  if (!rule || !rule.is_enabled) return null;

  const basePrice = Number(rule.base_price) || 0;
  const minimumCharge = Number(rule.minimum_charge) || 0;
  const unitPrice = Number(rule.unit_price) || 0;

  if (basePrice <= 0 && unitPrice <= 0 && minimumCharge <= 0) {
    return null;
  }

  const breakdown: PricingBreakdownItem[] = [];
  let subtotal = 0;

  if (basePrice > 0) {
    subtotal += basePrice;
    breakdown.push({ label: 'Base service & setup', amount: basePrice });
  }

  // Quantity component
  let quantity = 1;
  if (rule.quantity_field_key) {
    const rawQty = Number(answers[rule.quantity_field_key]);
    quantity = Number.isFinite(rawQty) && rawQty > 0 ? Math.min(100000, Math.floor(rawQty)) : 1;
    if (unitPrice > 0) {
      const qtyCost = unitPrice * quantity;
      subtotal += qtyCost;
      breakdown.push({
        label: `Unit estimate (${quantity} × ₦${unitPrice.toLocaleString('en-NG')})`,
        amount: qtyCost,
      });
    }
  }

  // Option modifiers
  const modifiers = rule.option_modifiers || {};
  const isPerUnitService = Boolean(
    rule.quantity_field_key &&
      rule.quantity_field_key === 'quantity' &&
      unitPrice > 0
  );

  for (const [fieldKey, valueMap] of Object.entries(modifiers)) {
    const answer = answers[fieldKey];
    if (answer === undefined || answer === null || answer === '') continue;

    const selectedValues = Array.isArray(answer)
      ? answer.map((v) => String(v))
      : [String(answer)];

    for (const val of selectedValues) {
      const delta = Number(valueMap?.[val]);
      if (!Number.isFinite(delta) || delta === 0) continue;

      // For garment/print unit runs where modifier is small (<= 15000) and not a flat setup fee, scale by quantity
      const isFlatSetup = fieldKey === 'artwork_ready' || fieldKey === 'turnaround';
      const lineAmount =
        isPerUnitService && !isFlatSetup ? delta * quantity : delta;

      subtotal += lineAmount;
      breakdown.push({
        label: `${fieldKey.replace(/_/g, ' ')}: ${val.replace(/_/g, ' ')}`,
        amount: lineAmount,
      });
    }
  }

  // Ensure subtotal isn't negative before discount
  subtotal = Math.max(0, subtotal);

  // Quantity discount tier (highest qualifying min_qty wins)
  let discountPercent = 0;
  if (rule.quantity_field_key && Array.isArray(rule.quantity_discounts)) {
    const sortedTiers = [...rule.quantity_discounts].sort(
      (a, b) => b.min_qty - a.min_qty
    );
    const matchedTier = sortedTiers.find(
      (tier) => quantity >= Number(tier.min_qty) && Number(tier.discount_percent) > 0
    );
    if (matchedTier) {
      discountPercent = Math.min(60, Number(matchedTier.discount_percent));
    }
  }

  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  if (discountAmount > 0) {
    breakdown.push({
      label: `Volume discount (${discountPercent}%)`,
      amount: -discountAmount,
    });
  }

  let estimatedTotal = Math.max(0, subtotal - discountAmount);
  if (minimumCharge > 0 && estimatedTotal < minimumCharge) {
    estimatedTotal = minimumCharge;
    breakdown.push({
      label: 'Minimum service charge applied',
      amount: minimumCharge,
    });
  }

  const minEstimate = Math.round(estimatedTotal * 0.9);
  const maxEstimate = Math.round(estimatedTotal * 1.12);

  return {
    currency: rule.currency || 'NGN',
    subtotal,
    discountPercent,
    discountAmount,
    estimatedTotal: Math.round(estimatedTotal),
    minEstimate,
    maxEstimate,
    breakdown,
    notes: rule.formula_notes,
  };
}
