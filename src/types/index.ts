export type UserRole = 'admin' | 'manager' | 'staff' | 'customer';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  address: string;
  isActive: boolean;
  createdAt: string;
}

export interface Category {
  _id: string;
  name: string;
  description: string;
  isActive: boolean;
  productCount?: number;
  createdAt: string;
}

export interface Supplier {
  _id: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
  notes: string;
  createdAt: string;
}

export interface Customer {
  _id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
  orderCount?: number;
  totalSpent?: number;
  createdAt: string;
}

export interface Product {
  _id: string;
  name: string;
  sku: string;
  barcode: string;
  category: { _id: string; name: string } | string;
  supplier: { _id: string; name: string; phone?: string } | string;
  purchasePrice: number;
  sellingPrice: number;
  gstPercentage: number;
  quantity: number;
  minStockLevel: number;
  unit: string;
  isActive: boolean;
  createdAt: string;
}

export interface PurchaseItem {
  product: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  gstPercentage: number;
  gstAmount: number;
  totalCost: number;
}

export interface Purchase {
  _id: string;
  purchaseNumber: string;
  supplier: { _id: string; name: string; phone?: string; gstin?: string } | string;
  items: PurchaseItem[];
  subtotal: number;
  gstTotal: number;
  totalAmount: number;
  status: 'received' | 'cancelled';
  notes: string;
  purchasedBy: { _id: string; name: string; role: string } | string;
  purchaseDate: string;
}

export interface SaleItem {
  product: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  gstPercentage: number;
  gstAmount: number;
  lineTotal: number;
}

export interface Sale {
  _id: string;
  invoiceNumber: string;
  customer?: { _id: string; name: string; phone?: string } | string | null;
  customerName: string;
  customerPhone: string;
  items: SaleItem[];
  subtotal: number;
  gstTotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: 'cash' | 'upi';
  paymentReference: string;
  status: 'completed' | 'cancelled';
  soldBy: { _id: string; name: string; role?: string } | string;
  saleDate: string;
}

export interface Invoice {
  _id: string;
  invoiceNumber: string;
  sale: string;
  customerSnapshot: {
    name: string;
    email: string;
    phone: string;
    address: string;
    gstin: string;
  };
  businessSnapshot: {
    name: string;
    address: string;
    phone: string;
    gstin: string;
  };
  items: SaleItem[];
  subtotal: number;
  gstTotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: 'cash' | 'upi';
  paymentReference: string;
  paymentStatus: 'paid' | 'refunded';
  issuedBy: { _id: string; name: string; role?: string } | string;
  issuedAt: string;
}

export interface StockTransaction {
  _id: string;
  product: { _id: string; name: string; sku: string; unit: string } | string;
  type: 'purchase' | 'sale' | 'adjustment_in' | 'adjustment_out' | 'initial';
  quantityChange: number;
  previousStock: number;
  newStock: number;
  referenceModel: 'Purchase' | 'Sale' | 'Manual';
  referenceNumber: string;
  reason: string;
  performedBy: { _id: string; name: string; role: string } | string;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}
