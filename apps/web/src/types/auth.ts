export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isSuperAdmin: boolean;
}

export interface Property {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  propertyType: string;
  city?: string | null;
  currency: string;
}
