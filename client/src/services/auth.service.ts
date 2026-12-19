import api, { unwrap } from '@/lib/axios';
import type { Address, User } from '@/types/api';

interface AuthResult {
  user: User;
}

export async function login(email: string, password: string): Promise<AuthResult> {
  return unwrap<AuthResult>(api.post('/auth/login', { email, password }));
}

export async function register(payload: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<AuthResult> {
  return unwrap<AuthResult>(api.post('/auth/register', payload));
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout');
}

export async function fetchMe(): Promise<User> {
  const { user } = await unwrap<AuthResult>(api.get('/auth/me'));
  return user;
}

export async function updateMe(payload: { name?: string; phone?: string }): Promise<User> {
  const { user } = await unwrap<AuthResult>(api.patch('/auth/me', payload));
  return user;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<User> {
  const { user } = await unwrap<AuthResult>(
    api.post('/auth/change-password', { currentPassword, newPassword }),
  );
  return user;
}

export async function getAddresses(): Promise<Address[]> {
  const { addresses } = await unwrap<{ addresses: Address[] }>(api.get('/auth/me/addresses'));
  return addresses;
}

export async function addAddress(address: Omit<Address, '_id'>): Promise<Address[]> {
  const { addresses } = await unwrap<{ addresses: Address[] }>(
    api.post('/auth/me/addresses', address),
  );
  return addresses;
}

export async function updateAddress(
  addressId: string,
  address: Partial<Address>,
): Promise<Address[]> {
  const { addresses } = await unwrap<{ addresses: Address[] }>(
    api.patch(`/auth/me/addresses/${addressId}`, address),
  );
  return addresses;
}

export async function deleteAddress(addressId: string): Promise<Address[]> {
  const { addresses } = await unwrap<{ addresses: Address[] }>(
    api.delete(`/auth/me/addresses/${addressId}`),
  );
  return addresses;
}

export async function setDefaultAddress(addressId: string): Promise<Address[]> {
  const { addresses } = await unwrap<{ addresses: Address[] }>(
    api.post(`/auth/me/addresses/${addressId}/default`),
  );
  return addresses;
}
