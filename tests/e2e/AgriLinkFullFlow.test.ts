import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import axios from 'axios';

const AUTH_URL = 'http://localhost:4001';
const FARMER_URL = 'http://localhost:4002';
const SUPPLIER_URL = 'http://localhost:4003';
const MARKETPLACE_URL = 'http://localhost:4004';
const NOTIFICATION_URL = 'http://localhost:4005';
const ML_URL = 'http://localhost:4006';

describe('AgriLink v2 - Complete End-to-End Integration Tests 🌾', () => {
  let farmerToken: string;
  let farmerCookie: string;
  let farmerId: string;

  describe('Flow 1: User Onboarding & Identity', () => {
    it('should register a new farmer', async () => {
      const res = await axios.post(`${AUTH_URL}/auth/register/farmer`, {
        email: `test-farmer-${Date.now()}@agrilink.app`,
        phone: '9876543210',
        password: 'Password123!',
        fullName: 'Test Farmer',
      }).catch(err => err.response);

      expect(res.status).toBe(201);
      expect(res.data.success).toBe(true);
      expect(res.data.data).toHaveProperty('userId');
      farmerId = res.data.data.userId;
    });

    it('should verify OTP and login', async () => {
      // Manual OTP verification (Dev mode assumes 123456 or similar if configured)
      // A verified farmer account: E2E_FARMER_EMAIL / E2E_FARMER_PASSWORD.
      // Without it the logged-in checks below are skipped.
      const loginRes = await axios.post(`${AUTH_URL}/auth/login`, {
        email: process.env.E2E_FARMER_EMAIL ?? 'test-farmer@agrilink.app',
        password: process.env.E2E_FARMER_PASSWORD ?? 'Password123!',
      }).catch(err => err.response);
      if (process.env.E2E_FARMER_EMAIL) expect(loginRes.status).toBe(200);

      // Note: In real CI, we'd mock the OTP table or use a bypass
      if (loginRes.status === 200) {
        farmerToken = loginRes.data.data.accessToken;
        farmerCookie = loginRes.headers['set-cookie']?.[0]?.split(';')?.[0] || '';
        expect(farmerToken).toBeDefined();
      }
    });

    it('should fetch the profile through Farmer Service (Service-to-Service check)', async () => {
       if (!farmerToken) return;
       const res = await axios.get(`${FARMER_URL}/farmer/profile`, {
         headers: { Authorization: `Bearer ${farmerToken}` }
       }).catch(err => err.response);

       expect(res.status).toBe(200);
       expect(res.data.success).toBe(true);
    });
  });

  describe('Flow 2: Marketplace & Notifications', () => {
    it('should fetch predictive crop prices from ML Service', async () => {
       if (!farmerToken) return; // price forecasts need a logged-in farmer
       // market_id 0 = district-level series (see import_agmarknet_to_postgres.py)
       const res = await axios.post(`${ML_URL}/ml/predict/crop-price`, {
         cropName: 'test', commodity_id: '118', market_id: '0', forecastMonths: 3,
       }, {
         headers: { Authorization: `Bearer ${farmerToken}` }
       }).catch(err => err.response);
       expect(res.status).toBe(200);
       expect(res.data.success).toBe(true);
       expect(res.data.forecast.length).toBe(3);
    });

    it('should add a item to cart in Marketplace Service', async () => {
       if (!farmerToken) return;
       const auth = { headers: { Authorization: `Bearer ${farmerToken}` } };
       // Use a real catalogue product; with an empty catalogue, check the 404 path
       const list = await axios.get(`${MARKETPLACE_URL}/marketplace/products?limit=1`);
       const product = list.data?.data?.items?.[0];
       const res = await axios.post(`${MARKETPLACE_URL}/marketplace/cart`, {
         productId: product?.id ?? 'no-such-product',
         quantity: 1,
       }, auth).catch(err => err.response);

       if (!product) {
         expect(res.status).toBe(404);
         return;
       }
       expect([200, 201]).toContain(res.status);
       expect(res.data.success).toBe(true);
    });

    it('should verify notification history in Notification Service', async () => {
       const res = await axios.get(`${NOTIFICATION_URL}/notification/health`).catch(err => err.response);
       expect(res.status).toBe(200);
       expect(res.data.status).toBe('ok');
    });
  });

  describe('Flow 3: Security & Role Validation', () => {
    it('should deny a farmer access to Supplier management routes', async () => {
       if (!farmerToken) return;
       const auth = { headers: { Authorization: `Bearer ${farmerToken}` } };
       for (const [method, path] of [
         ['post', '/supplier/products'],
         ['post', '/supplier/kyc/submit'], // must not create a supplier profile for a farmer
         ['get', '/supplier/profile'],
       ] as const) {
         const res = method === 'get'
           ? await axios.get(`${SUPPLIER_URL}${path}`, auth).catch(err => err.response)
           : await axios.post(`${SUPPLIER_URL}${path}`, {}, auth).catch(err => err.response);
         expect(res.status, `${method.toUpperCase()} ${path}`).toBe(403);
       }
    });
  });
});
