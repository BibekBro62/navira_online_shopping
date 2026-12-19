import adminService from '../services/admin.service.js';
import customerService from '../services/customer.service.js';
import reviewService from '../services/review.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/respond.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const dashboard = await adminService.getDashboard(req.validated.query.range);
  return sendSuccess(res, 200, 'Dashboard fetched successfully', dashboard);
});

export const listCustomers = asyncHandler(async (req, res) => {
  const { customers, pagination } = await customerService.listCustomersAdmin(req.validated.query);
  return sendSuccess(res, 200, 'Customers fetched successfully', { customers, pagination });
});

export const getCustomer = asyncHandler(async (req, res) => {
  const result = await customerService.getCustomerAdmin(req.validated.params.customerId);
  return sendSuccess(res, 200, 'Customer fetched successfully', result);
});

export const setCustomerBlocked = asyncHandler(async (req, res) => {
  const customer = await customerService.setCustomerBlocked(
    req.validated.params.customerId,
    req.validated.body.isBlocked,
  );
  const message = customer.isBlocked
    ? 'Customer blocked successfully'
    : 'Customer unblocked successfully';
  return sendSuccess(res, 200, message, { customer });
});

export const listReviewsAdmin = asyncHandler(async (req, res) => {
  const { reviews, pagination } = await reviewService.listReviewsAdmin(req.validated.query);
  return sendSuccess(res, 200, 'Reviews fetched successfully', { reviews, pagination });
});

export const setReviewVisibility = asyncHandler(async (req, res) => {
  const review = await reviewService.setReviewVisibility(
    req.validated.params.reviewId,
    req.validated.body.isVisible,
  );
  return sendSuccess(res, 200, 'Review visibility updated successfully', { review });
});
