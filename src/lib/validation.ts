// Input validation helpers for API routes

export const EMIRATES = [
  "Dubai",
  "Abu Dhabi",
  "Sharjah",
  "Ras Al Khaimah",
  "Ajman",
  "Fujairah",
  "Umm Al Quwain",
] as const;

export type Emirate = typeof EMIRATES[number];

export function validateEmirate(value: string): value is Emirate {
  return EMIRATES.includes(value as Emirate);
}

export function validatePhone(phone: string): boolean {
  // UAE phone format: +971 5X XXX XXXX or 05X XXX XXXX
  const cleaned = phone.replace(/\s+/g, '');
  const uaeRegex = /^(\+971|0)(5[0-9])[0-9]{7}$/;
  return uaeRegex.test(cleaned);
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 80;
}

export function validateName(name: string): boolean {
  return typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 80;
}

export function validateAddress(address: string): boolean {
  return typeof address === 'string' && address.trim().length > 0 && address.trim().length <= 300;
}

export function validateQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 10;
}

export function validateTotalAed(total: number): boolean {
  return typeof total === 'number' && total > 0 && total <= 1000000; // Max 1M AED
}

export function validateIdempotencyKey(key: string): boolean {
  return typeof key === 'string' && key.length >= 10 && key.length <= 100;
}

export function validatePaymentMethod(method: string): method is 'card' | 'applepay' | 'googlepay' | 'cod' {
  return ['card', 'applepay', 'googlepay', 'cod'].includes(method);
}

export interface ValidationError {
  field: string;
  message: string;
}

export function validateCreatePaymentBody(body: unknown): { valid: boolean; errors: ValidationError[] } {
  const errors: ValidationError[] = [];

  if (!body || typeof body !== 'object') {
    errors.push({ field: 'body', message: 'Request body must be a valid JSON object' });
    return { valid: false, errors };
  }

  const bodyObj = body as Record<string, unknown>;

  // Required fields
  if (!bodyObj.method) {
    errors.push({ field: 'method', message: 'Payment method is required' });
  } else if (!validatePaymentMethod(bodyObj.method as string)) {
    errors.push({ field: 'method', message: 'Invalid payment method' });
  }

  if (!bodyObj.customer || typeof bodyObj.customer !== 'object') {
    errors.push({ field: 'customer', message: 'Customer object is required' });
  } else {
    const customer = bodyObj.customer as Record<string, unknown>;
    if (!validateName(customer.name as string)) {
      errors.push({ field: 'customer.name', message: 'Name is required (max 80 chars)' });
    }
    if (!validatePhone(customer.phone as string)) {
      errors.push({ field: 'customer.phone', message: 'Valid UAE phone number required' });
    }
    if (!validateAddress(customer.address as string)) {
      errors.push({ field: 'customer.address', message: 'Address is required (max 300 chars)' });
    }
    if (!validateEmirate(customer.emirate as string)) {
      errors.push({ field: 'customer.emirate', message: 'Valid UAE emirate required' });
    }
    if (customer.email && !validateEmail(customer.email as string)) {
      errors.push({ field: 'customer.email', message: 'Valid email required' });
    }
  }

  if (!Array.isArray(bodyObj.cart) || (bodyObj.cart as unknown[]).length === 0) {
    errors.push({ field: 'cart', message: 'Cart must be a non-empty array' });
  } else {
    const cart = bodyObj.cart as Array<Record<string, unknown>>;
    cart.forEach((item, index) => {
      if (!item.productId || typeof item.productId !== 'string') {
        errors.push({ field: `cart[${index}].productId`, message: 'Product ID is required' });
      }
      if (!item.size || typeof item.size !== 'string') {
        errors.push({ field: `cart[${index}].size`, message: 'Size is required' });
      }
      if (!validateQuantity(item.quantity as number)) {
        errors.push({ field: `cart[${index}].quantity`, message: 'Quantity must be integer 1-10' });
      }
    });
  }

  if (!validateIdempotencyKey(bodyObj.idempotencyKey as string)) {
    errors.push({ field: 'idempotencyKey', message: 'Valid idempotency key required' });
  }

  if (bodyObj.total_aed !== undefined && !validateTotalAed(bodyObj.total_aed as number)) {
    errors.push({ field: 'total_aed', message: 'Total amount must be positive and reasonable' });
  }

  return { valid: errors.length === 0, errors };
}

export function createValidationErrorResponse(errors: ValidationError[]) {
  return new Response(JSON.stringify({
    ok: false,
    error: 'Validation failed',
    errors
  }), {
    status: 400,
    headers: { 'Content-Type': 'application/json' }
  });
}