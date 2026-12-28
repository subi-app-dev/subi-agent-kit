export const API_VERSION = 'v1.0';
export const DEFAULT_BASE_URL = `https://api.subi.co/public/${API_VERSION}/`;
export const DOCUMENTATION_URL = `https://api.subi.co/public/${API_VERSION}/redoc/`;
export const SCHEMA_URL = `https://api.subi.co/public/${API_VERSION}/schema/?format=json`;

const SUBSCRIBER_FILTERS = {
  email: 'Email contains this text, case-insensitive.',
  first_name: 'First name contains this text, case-insensitive.',
  last_name: 'Last name contains this text, case-insensitive.',
  state: 'Customer account state, exact match.',
};

const CONTRACT_FILTERS = {
  status: 'ACTIVE, PAUSED, CANCELLED, EXPIRED, FAILED or DEACTIVATED (any case).',
  status__in: 'Several statuses, comma-separated.',
  last_payment_status: 'Outcome of the last charge: SUCCEEDED or FAILED.',
  last_payment_status__in: 'Several last payment statuses, comma-separated.',
  currency_code: 'Three-letter currency code, for example USD.',
  currency_code__in: 'Several currency codes, comma-separated.',
  next_billing_date__gte: 'Next billing date on or after this date (YYYY-MM-DD or ISO 8601).',
  next_billing_date__lte: 'Next billing date on or before this date.',
  created_at__gte: 'Created on or after this date.',
  created_at__lte: 'Created on or before this date.',
  updated_at__gte: 'Updated on or after this date.',
  updated_at__lte: 'Updated on or before this date.',
  billing_policy_interval: 'Billing interval: DAY, WEEK, MONTH or YEAR.',
  billing_policy_interval__in: 'Several billing intervals, comma-separated.',
  delivery_policy_interval: 'Delivery interval: DAY, WEEK, MONTH or YEAR.',
  delivery_policy_interval__in: 'Several delivery intervals, comma-separated.',
  customer_id: "The subscriber's numeric id (the id `subi subscribers list` returns).",
  order_id: 'A Shopify order id: contracts that order created or renewed.',
  email: "Customer's email, exact match, case-insensitive.",
  customer_email: 'Alias of --email.',
};

export const RESOURCES = {
  subscribers: { path: 'subscribers/', filters: SUBSCRIBER_FILTERS },
  'subscription-contracts': { path: 'subscription-contracts/', filters: CONTRACT_FILTERS },
};

export const PAGE_SIZE = { default: 15, max: 100 };

export function flagFor(param) {
  return param.replace(/_+/g, '-');
}

export function filterFlags(resourceName) {
  const { filters } = RESOURCES[resourceName];
  return Object.fromEntries(Object.keys(filters).map((param) => [flagFor(param), param]));
}
