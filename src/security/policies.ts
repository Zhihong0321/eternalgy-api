import { ClientPolicy, TablePolicy } from './types.js';

/**
 * System-critical tables that are blocked by default for non-admin API consumers
 */
export const GLOBALLY_BLOCKED_TABLES = new Set([
  'otps',
  'user',
  'user_debug',
  'system_logs',
  'system_setting',
  'system_parameter',
  'schema_migrations',
  'pending_schema_patches',
  'legacy_data_01',
  'legacy_ini_to_be_remove_later',
  'linked_agent_resync_backup_20260728',
  'referral_agent_identity_backup_20260720',
  'seda_agent_identity_backup_20260428',
]);

/**
 * Default sensitive column names to always strip if forbiddenColumns is not specified
 */
export const DEFAULT_SENSITIVE_COLUMNS = new Set([
  'password',
  'password_hash',
  'secret',
  'token',
  'otp',
  'private_key',
  'api_key',
  'card_number',
  'cvv',
]);

/**
 * Public catalog columns (must match the real `product` / `package` tables).
 * Internal fields (cost_price, inventory, nett_price, max_discount, need_approval) are left out.
 */
export const CATALOG_PRODUCT_COLUMNS = [
  'id', 'bubble_id', 'name', 'label', 'description', 'linked_brand', 'linked_category',
  'image', 'pdf_product', 'selling_price', 'solar_output_rating', 'inverter_rating',
  'warranty_name', 'product_warranty_desc', 'power_warranty', 'warranty_link', 'active', 'created_at',
];

export const CATALOG_PACKAGE_COLUMNS = [
  'id', 'bubble_id', 'package_name', 'type', 'price', 'invoice_desc', 'panel', 'panel_qty',
  'inverter_1', 'inverter_2', 'inverter_3', 'inverter_4', 'linked_package_item', 'special', 'active',
];

/**
 * Table grants added after keys were first seeded. Stored keys keep their own copy of
 * permissions, so these are merged into existing keys of the listed roles on startup
 * (only when the key has no entry for that table yet).
 */
export const ADDED_ROLE_GRANTS: { roles: string[]; table: string; policy: { actions: string[] } }[] = [
  { roles: ['catalog_viewer', 'product_manager', 'video_maker'], table: 'afa_rates', policy: { actions: ['read'] } },
  { roles: ['ceo'], table: 'ee_attachment', policy: { actions: ['read', 'create', 'update'] } },
  { roles: ['ceo'], table: 'sld_studio_usage', policy: { actions: ['read', 'create'] } },
];

/**
 * Built-in Role Definitions
 */
export const ROLE_TEMPLATES: Record<string, Record<string, TablePolicy>> = {
  // Read-only catalog consumer (e.g. public website, solar calculator)
  catalog_viewer: {
    product: {
      actions: ['read'],
      allowedColumns: CATALOG_PRODUCT_COLUMNS,
    },
    package: {
      actions: ['read'],
      allowedColumns: CATALOG_PACKAGE_COLUMNS,
    },
    tnb_tariff_2025: {
      actions: ['read'],
    },
    tariff_b_d_database: {
      actions: ['read'],
    },
    afa_rates: {
      actions: ['read'],
    },
  },

  // Customer Mobile Application
  customer_portal: {
    product: {
      actions: ['read'],
    },
    package: {
      actions: ['read'],
    },
    invoice: {
      actions: ['read'],
      allowedColumns: ['id', 'invoice_no', 'customer_id', 'total_amount', 'status', 'created_at'],
      rowScope: { column: 'customer_id', authField: 'userId' },
    },
    support_ticket: {
      actions: ['read', 'create'],
      writableColumns: ['title', 'description', 'category', 'priority'],
      rowScope: { column: 'customer_id', authField: 'userId' },
    },
    voucher: {
      actions: ['read'],
      allowedColumns: ['id', 'code', 'title', 'discount_amount', 'valid_until'],
    },
  },

  // Referral Partner App
  referral_partner: {
    referral: {
      actions: ['read', 'create'],
      writableColumns: ['referee_name', 'referee_phone', 'notes', 'package_interest'],
      rowScope: { column: 'agent_id', authField: 'userId' },
    },
    product: {
      actions: ['read'],
    },
    package: {
      actions: ['read'],
    },
  },

  // Product & Package Manager (Full CRUD on product + package)
  product_manager: {
    product: {
      actions: ['read', 'create', 'update', 'delete'],
    },
    package: {
      actions: ['read', 'create', 'update', 'delete'],
    },
    afa_rates: {
      actions: ['read'],
    },
  },

  // CEO / Executive Management (Read-only access across Invoice, User, Payment, Submitted Payment)
  ceo: {
    invoice: {
      actions: ['read'],
    },
    user: {
      actions: ['read'],
    },
    payment: {
      actions: ['read'],
    },
    submited_payment: {
      actions: ['read'],
    },
    submitted_payment: {
      actions: ['read'],
    },
    ee_attachment: {
      actions: ['read', 'create', 'update'],
    },
    sld_studio_usage: {
      actions: ['read', 'create'],
    },
  },
};

/**
 * Built-in Role Proxy Permissions
 */
export const ROLE_PROXY_TEMPLATES: Record<string, Record<string, { methods?: string[]; allowedPaths?: string[] }>> = {
  catalog_viewer: {
    calculator: {}, // Unrestricted access to ATAP Solar Calculator
  },
  customer_portal: {
    calculator: {},
  },
  product_manager: {
    calculator: {},
  },
  ceo: {
    calculator: {},
  },
};

/**
 * In-memory client key repository.
 * In production, you can load these from a config file, Redis, or database table.
 */
class PolicyStore {
  private policies: Map<string, ClientPolicy> = new Map();

  constructor() {
    this.seedDefaultKeys();
  }

  private seedDefaultKeys() {
    // Demo / Default keys
    this.registerPolicy({
      id: 'key_viewer_demo',
      name: 'Public Website / Calculator',
      apiKey: 'eter_demo_catalog_key_2026',
      isActive: true,
      role: 'catalog_viewer',
      rateLimitRpm: 60,
      tables: ROLE_TEMPLATES.catalog_viewer,
    });

    this.registerPolicy({
      id: 'key_mobile_demo',
      name: 'Mobile Customer App',
      apiKey: 'eter_demo_mobile_key_2026',
      isActive: true,
      role: 'customer_portal',
      rateLimitRpm: 120,
      tables: ROLE_TEMPLATES.customer_portal,
    });

    this.registerPolicy({
      id: 'key_partner_demo',
      name: 'Referral Partner App',
      apiKey: 'eter_demo_partner_key_2026',
      isActive: true,
      role: 'referral_partner',
      rateLimitRpm: 120,
      tables: ROLE_TEMPLATES.referral_partner,
    });

    this.registerPolicy({
      id: 'key_leon',
      name: 'Leon - Marketing & Operations',
      apiKey: 'leon2026',
      isActive: true,
      role: 'product_manager',
      rateLimitRpm: 120,
      tables: ROLE_TEMPLATES.product_manager,
    });

    this.registerPolicy({
      id: 'key_ceo2026',
      name: 'CEO - Executive Read Only',
      apiKey: 'ceo2026',
      isActive: true,
      role: 'ceo',
      rateLimitRpm: 120,
      tables: ROLE_TEMPLATES.ceo,
    });

    this.registerPolicy({
      id: 'key_ceo2026_hyphen',
      name: 'CEO - Executive Read Only (Hyphen Alias)',
      apiKey: '-ceo2026',
      isActive: true,
      role: 'ceo',
      rateLimitRpm: 120,
      tables: ROLE_TEMPLATES.ceo,
    });
  }

  public registerPolicy(policy: ClientPolicy) {
    this.policies.set(policy.apiKey, policy);
  }

  public getPolicyByApiKey(apiKey: string): ClientPolicy | undefined {
    return this.policies.get(apiKey);
  }

  public getAllPolicies(): ClientPolicy[] {
    return Array.from(this.policies.values());
  }

  public revokeKey(apiKey: string): boolean {
    return this.policies.delete(apiKey);
  }
}

export const policyStore = new PolicyStore();
