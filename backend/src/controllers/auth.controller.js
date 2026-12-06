import * as authService from '../services/auth.service.js';

export async function login(req, res) {
  const result = await authService.login(req.body);
  res.json({ success: true, data: result });
}

export async function demoLogin(req, res) {
  const result = await authService.demoLogin(req.body);
  res.json({ success: true, data: result });
}

export async function register(req, res) {
  const result = await authService.register(req.body);
  res.status(201).json({ success: true, data: result });
}

export async function me(req, res) {
  const user = await authService.getProfile(req.user.user_id);
  res.json({ success: true, data: user });
}

export async function updateMe(req, res) {
  const result = await authService.updateProfile(req.user.user_id, req.body);
  res.json({ success: true, data: result });
}
