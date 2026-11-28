import type { Response } from 'express';
import { Sale } from '../models/Sale.ts';
import { Purchase } from '../models/Purchase.ts';
import { Product } from '../models/Product.ts';
import { Customer } from '../models/Customer.ts';
import { Category } from '../models/Category.ts';
import { Supplier } from '../models/Supplier.ts';
import { Invoice } from '../models/Invoice.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler } from '../middleware/errorHandler.ts';

export const getDashboardSummary = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Authentication required.', 401);

    const role = req.user.role;

    if (role === 'customer') {
      const customerDoc = await Customer.findOne({ userId: req.user._id }).lean();
      if (!customerDoc) {
        res.json({
          success: true,
          role,
          metrics: { totalOrders: 0, totalSpent: 0, totalInvoices: 0 },
          recentInvoices: [],
        });
        return;
      }

      const [invoices, agg] = await Promise.all([
        Invoice.find({ customer: customerDoc._id })
          .sort({ issuedAt: -1 })
          .limit(6)
          .lean(),
        Sale.aggregate([
          { $match: { customer: customerDoc._id, status: 'completed' } },
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              totalSpent: { $sum: '$totalAmount' },
            },
          },
        ]),
      ]);

      res.json({
        success: true,
        role,
        metrics: {
          totalOrders: agg[0]?.totalOrders || 0,
          totalSpent: Math.round((agg[0]?.totalSpent || 0) * 100) / 100,
          totalInvoices: invoices.length,
        },
        recentInvoices: invoices,
      });
      return;
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const saleFilter: Record<string, unknown> =
      role === 'staff'
        ? { soldBy: req.user._id, status: 'completed' }
        : { status: 'completed' };

    const todayFilter: Record<string, unknown> = {
      ...saleFilter,
      saleDate: { $gte: startOfToday },
    };

    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
    fourteenDaysAgo.setHours(0, 0, 0, 0);

    const [
      todayAgg,
      allTimeSalesAgg,
      purchaseAgg,
      productCount,
      lowStockProducts,
      recentSales,
      dailyTrend,
      categoryBreakdown,
    ] = await Promise.all([
      Sale.aggregate([
        { $match: todayFilter },
        {
          $group: {
            _id: null,
            revenue: { $sum: '$totalAmount' },
            count: { $sum: 1 },
          },
        },
      ]),
      Sale.aggregate([
        { $match: saleFilter },
        {
          $group: {
            _id: null,
            revenue: { $sum: '$totalAmount' },
            gstCollected: { $sum: '$gstTotal' },
            count: { $sum: 1 },
          },
        },
      ]),
      role === 'staff'
        ? Promise.resolve([])
        : Purchase.aggregate([
            { $match: { status: 'received' } },
            {
              $group: {
                _id: null,
                totalPurchases: { $sum: '$totalAmount' },
                count: { $sum: 1 },
              },
            },
          ]),
      Product.countDocuments({ isActive: true }),
      Product.find({ $expr: { $lte: ['$quantity', '$minStockLevel'] } })
        .populate('category', 'name')
        .sort({ quantity: 1 })
        .limit(8)
        .lean(),
      Sale.find(saleFilter)
        .populate('soldBy', 'name')
        .sort({ saleDate: -1 })
        .limit(6)
        .lean(),
      Sale.aggregate([
        { $match: { ...saleFilter, saleDate: { $gte: fourteenDaysAgo } } },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$saleDate' },
            },
            revenue: { $sum: '$totalAmount' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Product.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: '$category',
            stockValue: { $sum: { $multiply: ['$quantity', '$sellingPrice'] } },
            units: { $sum: '$quantity' },
          },
        },
      ]),
    ]);

    const categories = await Category.find().lean();
    const catMap = new Map(categories.map((c) => [String(c._id), c.name]));

    const categoryStats = categoryBreakdown.map((item) => ({
      name: catMap.get(String(item._id)) || 'Uncategorized',
      stockValue: Math.round(item.stockValue * 100) / 100,
      units: item.units,
    }));

    const [customerCount, supplierCount] = await Promise.all([
      Customer.countDocuments(),
      role === 'staff' ? Promise.resolve(0) : Supplier.countDocuments(),
    ]);

    res.json({
      success: true,
      role,
      metrics: {
        todayRevenue: Math.round((todayAgg[0]?.revenue || 0) * 100) / 100,
        todayOrders: todayAgg[0]?.count || 0,
        totalRevenue: Math.round((allTimeSalesAgg[0]?.revenue || 0) * 100) / 100,
        totalOrders: allTimeSalesAgg[0]?.count || 0,
        totalPurchases: Math.round((purchaseAgg[0]?.totalPurchases || 0) * 100) / 100,
        totalProducts: productCount,
        lowStockCount: lowStockProducts.length,
        customerCount,
        supplierCount,
      },
      lowStockProducts,
      recentSales,
      dailyTrend,
      categoryStats,
    });
  }
);

export const getAnalyticsReports = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const startOfMonth = new Date(
      startOfToday.getFullYear(),
      startOfToday.getMonth(),
      1
    );

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const [
      dailySalesSummary,
      monthlySalesSummary,
      overallSales,
      overallPurchases,
      dailySeries,
      monthlySeries,
      monthlyPurchaseSeries,
      bestSellingProducts,
      lowStockProducts,
      paymentSplit,
    ] = await Promise.all([
      Sale.aggregate([
        { $match: { status: 'completed', saleDate: { $gte: startOfToday } } },
        {
          $group: {
            _id: null,
            revenue: { $sum: '$totalAmount' },
            subtotal: { $sum: '$subtotal' },
            gst: { $sum: '$gstTotal' },
            orders: { $sum: 1 },
          },
        },
      ]),
      Sale.aggregate([
        { $match: { status: 'completed', saleDate: { $gte: startOfMonth } } },
        {
          $group: {
            _id: null,
            revenue: { $sum: '$totalAmount' },
            subtotal: { $sum: '$subtotal' },
            gst: { $sum: '$gstTotal' },
            orders: { $sum: 1 },
          },
        },
      ]),
      Sale.aggregate([
        { $match: { status: 'completed' } },
        { $unwind: '$items' },
        {
          $group: {
            _id: null,
            grossRevenue: { $sum: '$items.lineTotal' },
            netSubtotal: {
              $sum: { $multiply: ['$items.unitPrice', '$items.quantity'] },
            },
            cogs: {
              $sum: {
                $multiply: ['$items.purchasePriceAtSale', '$items.quantity'],
              },
            },
            gstTotal: { $sum: '$items.gstAmount' },
          },
        },
      ]),
      Purchase.aggregate([
        { $match: { status: 'received' } },
        {
          $group: {
            _id: null,
            totalPurchases: { $sum: '$totalAmount' },
            purchaseOrders: { $sum: 1 },
          },
        },
      ]),
      Sale.aggregate([
        { $match: { status: 'completed', saleDate: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$saleDate' } },
            revenue: { $sum: '$totalAmount' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Sale.aggregate([
        { $match: { status: 'completed', saleDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$saleDate' } },
            revenue: { $sum: '$totalAmount' },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Purchase.aggregate([
        { $match: { status: 'received', purchaseDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$purchaseDate' } },
            purchases: { $sum: '$totalAmount' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Sale.aggregate([
        { $match: { status: 'completed' } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.product',
            productName: { $first: '$items.productName' },
            sku: { $first: '$items.sku' },
            unitsSold: { $sum: '$items.quantity' },
            revenue: { $sum: '$items.lineTotal' },
            cost: {
              $sum: {
                $multiply: ['$items.purchasePriceAtSale', '$items.quantity'],
              },
            },
          },
        },
        { $sort: { unitsSold: -1, revenue: -1 } },
        { $limit: 10 },
      ]),
      Product.find({ $expr: { $lte: ['$quantity', '$minStockLevel'] } })
        .populate('category', 'name')
        .populate('supplier', 'name phone')
        .sort({ quantity: 1 })
        .lean(),
      Sale.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: '$paymentMethod',
            total: { $sum: '$totalAmount' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const totalDiscountsAgg = await Sale.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, discount: { $sum: '$discount' } } },
    ]);

    const totalDiscount = totalDiscountsAgg[0]?.discount || 0;
    const netSalesExclGst = (overallSales[0]?.netSubtotal || 0) - totalDiscount;
    const totalCogs = overallSales[0]?.cogs || 0;
    const estimatedProfit = Math.round((netSalesExclGst - totalCogs) * 100) / 100;
    const totalRevenue =
      Math.round(((overallSales[0]?.grossRevenue || 0) - totalDiscount) * 100) / 100;

    res.json({
      success: true,
      summary: {
        dailySales: Math.round((dailySalesSummary[0]?.revenue || 0) * 100) / 100,
        dailyOrders: dailySalesSummary[0]?.orders || 0,
        monthlySales: Math.round((monthlySalesSummary[0]?.revenue || 0) * 100) / 100,
        monthlyOrders: monthlySalesSummary[0]?.orders || 0,
        totalRevenue,
        totalGstCollected: Math.round((overallSales[0]?.gstTotal || 0) * 100) / 100,
        totalPurchases: Math.round((overallPurchases[0]?.totalPurchases || 0) * 100) / 100,
        purchaseOrdersCount: overallPurchases[0]?.purchaseOrders || 0,
        estimatedProfit,
        profitMarginPercent:
          netSalesExclGst > 0
            ? Math.round((estimatedProfit / netSalesExclGst) * 1000) / 10
            : 0,
      },
      dailySeries,
      monthlySeries,
      monthlyPurchaseSeries,
      bestSellingProducts: bestSellingProducts.map((p) => ({
        ...p,
        revenue: Math.round(p.revenue * 100) / 100,
        estimatedProfit: Math.round((p.revenue - p.cost) * 100) / 100,
      })),
      lowStockProducts,
      paymentSplit,
    });
  }
);
