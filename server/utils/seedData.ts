import type { Types } from 'mongoose';
import { Category } from '../models/Category.ts';
import { Supplier } from '../models/Supplier.ts';
import { Customer } from '../models/Customer.ts';
import { Product } from '../models/Product.ts';
import { Purchase } from '../models/Purchase.ts';
import { Sale } from '../models/Sale.ts';
import { Invoice } from '../models/Invoice.ts';
import { StockTransaction } from '../models/StockTransaction.ts';
import { Settings } from '../models/Settings.ts';

export async function seedBusinessData(adminUserId: Types.ObjectId, businessName: string): Promise<void> {
  const existingProducts = await Product.countDocuments();
  if (existingProducts > 0) return;

  const settings = await Settings.findOneAndUpdate(
    { key: 'primary' },
    {
      businessName: businessName || 'SmartStock Retail Enterprise',
      businessAddress: '240 Commerce Park, Bengaluru 560001',
      businessPhone: '+91 80 4120 9900',
      businessGstin: '29AABCS1429B1Z5',
      currencySymbol: '₹',
    },
    { upsert: true, new: true }
  );

  const categories = await Category.insertMany([
    { name: 'Electronics & Peripherals', description: 'Monitors, keyboards, docks, and cables' },
    { name: 'Office Supplies', description: 'Paper reams, stationery, filing, and toners' },
    { name: 'Networking Gear', description: 'Routers, switches, access points, and patch cables' },
    { name: 'Storage & Power', description: 'SSDs, UPS units, surge protectors, and adapters' },
  ]);

  const suppliers = await Supplier.insertMany([
    {
      name: 'Apex Tech Distributors',
      contactPerson: 'Rajesh Kulkarni',
      email: 'orders@apextechdist.in',
      phone: '+91 98450 22110',
      address: '14 SP Road, Bengaluru 560002',
      gstin: '29AADCA8831K1Z2',
      notes: 'Primary hardware and peripherals distributor',
    },
    {
      name: 'Meridian Paper & Office Co.',
      contactPerson: 'Anita Deshmukh',
      email: 'supply@meridianoffice.in',
      phone: '+91 98201 55432',
      address: '88 Nariman Point, Mumbai 400021',
      gstin: '27AABCM4421E1Z9',
      notes: 'Bulk stationery and printer consumables',
    },
    {
      name: 'NetCore Infrastructure Pvt Ltd',
      contactPerson: 'Vikram Nair',
      email: 'sales@netcoreinfra.in',
      phone: '+91 98111 77409',
      address: 'Plot 42 Okhla Phase III, New Delhi 110020',
      gstin: '07AAACN9102R1Z4',
      notes: 'Enterprise switches, routers, and power backup',
    },
  ]);

  const customers = await Customer.insertMany([
    {
      name: 'Crestline Architecture Studio',
      email: 'accounts@crestlinearch.in',
      phone: '+91 99001 44320',
      address: '19 Indiranagar 100ft Rd, Bengaluru 560038',
      gstin: '29AABCC3019H1Z1',
    },
    {
      name: 'Veritas Diagnostics Lab',
      email: 'procurement@veritaslab.in',
      phone: '+91 98802 61904',
      address: '72 MG Road, Pune 411001',
      gstin: '27AAACV7721M1Z8',
    },
    {
      name: 'Rohan Mehta',
      email: 'rohan.mehta@example.com',
      phone: '+91 97400 11223',
      address: '45 Koramangala 4th Block, Bengaluru 560034',
      gstin: '',
    },
  ]);

  const productSeeds = [
    {
      name: 'Dell 24-inch IPS Monitor P2422H',
      sku: 'MON-DEL-2422',
      barcode: '890100100101',
      category: categories[0]._id,
      supplier: suppliers[0]._id,
      purchasePrice: 11200,
      sellingPrice: 14500,
      gstPercentage: 18,
      quantity: 18,
      minStockLevel: 6,
      unit: 'pcs',
    },
    {
      name: 'Logitech MX Keys Wireless Keyboard',
      sku: 'KEY-LOG-MX01',
      barcode: '890100100102',
      category: categories[0]._id,
      supplier: suppliers[0]._id,
      purchasePrice: 6800,
      sellingPrice: 8990,
      gstPercentage: 18,
      quantity: 14,
      minStockLevel: 5,
      unit: 'pcs',
    },
    {
      name: 'Anker 7-in-1 USB-C Hub Adapter',
      sku: 'HUB-ANK-701',
      barcode: '890100100103',
      category: categories[0]._id,
      supplier: suppliers[0]._id,
      purchasePrice: 2100,
      sellingPrice: 2999,
      gstPercentage: 18,
      quantity: 4,
      minStockLevel: 8,
      unit: 'pcs',
    },
    {
      name: 'JK Copier A4 Paper 75 GSM (500 Sheets)',
      sku: 'PAP-JKC-A475',
      barcode: '890100100201',
      category: categories[1]._id,
      supplier: suppliers[1]._id,
      purchasePrice: 215,
      sellingPrice: 295,
      gstPercentage: 12,
      quantity: 85,
      minStockLevel: 25,
      unit: 'ream',
    },
    {
      name: 'HP 88A Black LaserJet Toner Cartridge',
      sku: 'TON-HP-88A',
      barcode: '890100100202',
      category: categories[1]._id,
      supplier: suppliers[1]._id,
      purchasePrice: 2450,
      sellingPrice: 3250,
      gstPercentage: 18,
      quantity: 3,
      minStockLevel: 6,
      unit: 'pcs',
    },
    {
      name: 'TP-Link 8-Port Gigabit Managed Switch',
      sku: 'NET-TPL-SG108',
      barcode: '890100100301',
      category: categories[2]._id,
      supplier: suppliers[2]._id,
      purchasePrice: 2200,
      sellingPrice: 3100,
      gstPercentage: 18,
      quantity: 16,
      minStockLevel: 5,
      unit: 'pcs',
    },
    {
      name: 'Cat6 Shielded Patch Cord 3m (Pack of 5)',
      sku: 'NET-CAT6-3M5',
      barcode: '890100100302',
      category: categories[2]._id,
      supplier: suppliers[2]._id,
      purchasePrice: 620,
      sellingPrice: 950,
      gstPercentage: 18,
      quantity: 5,
      minStockLevel: 10,
      unit: 'pack',
    },
    {
      name: 'Samsung T7 1TB Portable NVMe SSD',
      sku: 'STO-SAM-T71T',
      barcode: '890100100401',
      category: categories[3]._id,
      supplier: suppliers[0]._id,
      purchasePrice: 6400,
      sellingPrice: 8450,
      gstPercentage: 18,
      quantity: 12,
      minStockLevel: 4,
      unit: 'pcs',
    },
    {
      name: 'APC Back-UPS 1100VA Line Interactive',
      sku: 'PWR-APC-1100',
      barcode: '890100100402',
      category: categories[3]._id,
      supplier: suppliers[2]._id,
      purchasePrice: 5400,
      sellingPrice: 7200,
      gstPercentage: 28,
      quantity: 7,
      minStockLevel: 4,
      unit: 'pcs',
    },
  ];

  const products = await Product.insertMany(productSeeds);

  // Create initial stock transactions for every product
  const initialTx = products.map((p) => ({
    product: p._id,
    type: 'initial' as const,
    quantityChange: p.quantity,
    previousStock: 0,
    newStock: p.quantity,
    referenceModel: 'Manual' as const,
    referenceNumber: 'OPENING-BALANCE',
    reason: 'Opening inventory balance',
    performedBy: adminUserId,
  }));
  await StockTransaction.insertMany(initialTx);

  // Create 2 sample historical Purchases
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const p1Items = [
    {
      product: products[0]._id,
      productName: products[0].name,
      sku: products[0].sku,
      quantity: 10,
      unitCost: products[0].purchasePrice,
      gstPercentage: products[0].gstPercentage,
      gstAmount: Math.round(10 * products[0].purchasePrice * (products[0].gstPercentage / 100) * 100) / 100,
      totalCost: Math.round(10 * products[0].purchasePrice * (1 + products[0].gstPercentage / 100) * 100) / 100,
    },
    {
      product: products[7]._id,
      productName: products[7].name,
      sku: products[7].sku,
      quantity: 8,
      unitCost: products[7].purchasePrice,
      gstPercentage: products[7].gstPercentage,
      gstAmount: Math.round(8 * products[7].purchasePrice * (products[7].gstPercentage / 100) * 100) / 100,
      totalCost: Math.round(8 * products[7].purchasePrice * (1 + products[7].gstPercentage / 100) * 100) / 100,
    },
  ];
  const p1Sub = p1Items.reduce((s, i) => s + i.quantity * i.unitCost, 0);
  const p1Gst = p1Items.reduce((s, i) => s + i.gstAmount, 0);

  await Purchase.create({
    purchaseNumber: 'PO-2026-1001',
    supplier: suppliers[0]._id,
    items: p1Items,
    subtotal: p1Sub,
    gstTotal: p1Gst,
    totalAmount: Math.round((p1Sub + p1Gst) * 100) / 100,
    status: 'received',
    notes: 'Monthly hardware replenishment',
    purchasedBy: adminUserId,
    purchaseDate: new Date(now - 9 * dayMs),
  });

  const p2Items = [
    {
      product: products[3]._id,
      productName: products[3].name,
      sku: products[3].sku,
      quantity: 40,
      unitCost: products[3].purchasePrice,
      gstPercentage: products[3].gstPercentage,
      gstAmount: Math.round(40 * products[3].purchasePrice * (products[3].gstPercentage / 100) * 100) / 100,
      totalCost: Math.round(40 * products[3].purchasePrice * (1 + products[3].gstPercentage / 100) * 100) / 100,
    },
  ];
  const p2Sub = p2Items.reduce((s, i) => s + i.quantity * i.unitCost, 0);
  const p2Gst = p2Items.reduce((s, i) => s + i.gstAmount, 0);

  await Purchase.create({
    purchaseNumber: 'PO-2026-1002',
    supplier: suppliers[1]._id,
    items: p2Items,
    subtotal: p2Sub,
    gstTotal: p2Gst,
    totalAmount: Math.round((p2Sub + p2Gst) * 100) / 100,
    status: 'received',
    notes: 'Office paper stock-up',
    purchasedBy: adminUserId,
    purchaseDate: new Date(now - 5 * dayMs),
  });

  // Create 5 realistic Sales & Invoices distributed across recent days
  const sampleOrders = [
    {
      daysAgo: 6,
      invoiceNumber: 'INV-2026-1001',
      customer: customers[0],
      paymentMethod: 'upi' as const,
      paymentReference: 'UPI-4092817362',
      lines: [
        { prod: products[0], qty: 2 },
        { prod: products[1], qty: 2 },
      ],
    },
    {
      daysAgo: 4,
      invoiceNumber: 'INV-2026-1002',
      customer: customers[1],
      paymentMethod: 'upi' as const,
      paymentReference: 'UPI-4093381920',
      lines: [
        { prod: products[4], qty: 3 },
        { prod: products[3], qty: 10 },
      ],
    },
    {
      daysAgo: 3,
      invoiceNumber: 'INV-2026-1003',
      customer: customers[2],
      paymentMethod: 'cash' as const,
      paymentReference: '',
      lines: [
        { prod: products[7], qty: 1 },
        { prod: products[2], qty: 2 },
      ],
    },
    {
      daysAgo: 1,
      invoiceNumber: 'INV-2026-1004',
      customer: customers[0],
      paymentMethod: 'upi' as const,
      paymentReference: 'UPI-4094452108',
      lines: [
        { prod: products[5], qty: 3 },
        { prod: products[8], qty: 2 },
      ],
    },
    {
      daysAgo: 0,
      invoiceNumber: 'INV-2026-1005',
      customer: customers[1],
      paymentMethod: 'cash' as const,
      paymentReference: '',
      lines: [
        { prod: products[3], qty: 6 },
        { prod: products[6], qty: 3 },
      ],
    },
  ];

  for (const ord of sampleOrders) {
    const items = ord.lines.map((l) => {
      const lineSub = l.prod.sellingPrice * l.qty;
      const gstAmt = Math.round(lineSub * (l.prod.gstPercentage / 100) * 100) / 100;
      return {
        product: l.prod._id,
        productName: l.prod.name,
        sku: l.prod.sku,
        quantity: l.qty,
        unitPrice: l.prod.sellingPrice,
        purchasePriceAtSale: l.prod.purchasePrice,
        gstPercentage: l.prod.gstPercentage,
        gstAmount: gstAmt,
        lineTotal: Math.round((lineSub + gstAmt) * 100) / 100,
      };
    });

    const subtotal = Math.round(items.reduce((s, i) => s + i.unitPrice * i.quantity, 0) * 100) / 100;
    const gstTotal = Math.round(items.reduce((s, i) => s + i.gstAmount, 0) * 100) / 100;
    const totalAmount = Math.round((subtotal + gstTotal) * 100) / 100;
    const saleDate = new Date(now - ord.daysAgo * dayMs);

    const sale = await Sale.create({
      invoiceNumber: ord.invoiceNumber,
      customer: ord.customer._id,
      customerName: ord.customer.name,
      customerPhone: ord.customer.phone,
      items,
      subtotal,
      gstTotal,
      discount: 0,
      totalAmount,
      paymentMethod: ord.paymentMethod,
      paymentReference: ord.paymentReference,
      status: 'completed',
      soldBy: adminUserId,
      saleDate,
    });

    await Invoice.create({
      invoiceNumber: ord.invoiceNumber,
      sale: sale._id,
      customer: ord.customer._id,
      customerSnapshot: {
        name: ord.customer.name,
        email: ord.customer.email,
        phone: ord.customer.phone,
        address: ord.customer.address,
        gstin: ord.customer.gstin,
      },
      businessSnapshot: {
        name: settings.businessName,
        address: settings.businessAddress,
        phone: settings.businessPhone,
        gstin: settings.businessGstin,
      },
      items,
      subtotal,
      gstTotal,
      discount: 0,
      totalAmount,
      paymentMethod: ord.paymentMethod,
      paymentReference: ord.paymentReference,
      paymentStatus: 'paid',
      issuedBy: adminUserId,
      issuedAt: saleDate,
    });
  }
}
